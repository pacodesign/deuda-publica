/**
 * Sistema de Alertas (SHCP): mediciones publicadas y recálculo propio.
 *
 * - "Publicado" = valor tal como aparece en el archivo oficial de SHCP.
 * - "Recálculo propio" = mismas fórmulas del handover (07 §5–6) aplicadas a las
 *   variables que SHCP publica para Campeche. Es una verificación, no un dato oficial.
 * Los datos vienen de docs/fuentes/shcp/ vía `npm run datos:sda`.
 */
import datos from './datos-shcp.json'

export const FUENTE_SDA = datos.fuente
export const PAGINA_FUENTE_SDA = datos.paginaFuente
export const FECHA_DESCARGA_SDA = datos.fechaDescarga
export const ENTIDAD_PROPIA = 'Campeche'

export interface MedicionPublicada {
  entidad: string
  periodo: string
  resultadoCodigo: number
  ind1: number | null
  rango1: number | null
  ind2: number | null
  rango2: number | null
  ind3: number | null
  rango3: number | null
}

export interface FuenteMedicion {
  periodo: string
  titulo: string
  archivo: string
  url: string
  sha256: string
  notas: string
}

/** Periodos publicados disponibles en el prototipo, del más antiguo al más reciente. */
export const PERIODOS_SDA: string[] = datos.resultados.map((r) => r.periodo)

/** Periodos que se pueden consultar: los publicados y el siguiente trimestre aún no publicado. */
export const PERIODOS_SDA_CONSULTA: string[] = [...PERIODOS_SDA, siguienteTrimestre(PERIODOS_SDA[PERIODOS_SDA.length - 1])]

function siguienteTrimestre(p: string): string {
  const [anio, t] = p.split('-')
  const q = Number(t[0])
  return q === 4 ? `${Number(anio) + 1}-1T` : `${anio}-${q + 1}T`
}

export function etiquetaPeriodoSda(p: string): string {
  const [anio, t] = p.split('-')
  return `${t} ${anio}`
}

export function estaPublicado(p: string): boolean {
  return PERIODOS_SDA.includes(p)
}

export function fuenteMedicion(p: string): FuenteMedicion | null {
  const r = datos.resultados.find((x) => x.periodo === p)
  return r ? { periodo: r.periodo, titulo: r.titulo, archivo: r.archivo, url: r.url, sha256: r.sha256, notas: r.notas } : null
}

export function medicionesPublicadas(p: string): MedicionPublicada[] {
  const r = datos.resultados.find((x) => x.periodo === p)
  return r ? r.entidades.map((e) => ({ ...e, periodo: p })) : []
}

export function medicionPublicada(entidad: string, p: string): MedicionPublicada | null {
  return medicionesPublicadas(p).find((e) => e.entidad === entidad) ?? null
}

/** Medición publicada inmediata anterior (para comparar periodos equivalentes). */
export function periodoAnteriorSda(p: string): string | null {
  const i = PERIODOS_SDA.indexOf(p)
  return i > 0 ? PERIODOS_SDA[i - 1] : null
}

/** Última medición publicada cuyo trimestre es ≤ al del corte 'YYYY-MM'; null si no hay. */
export function periodoSdaParaCorte(corte: string): string | null {
  const anio = Number(corte.slice(0, 4))
  const q = Math.floor((Number(corte.slice(5, 7)) - 1) / 3) + 1
  const clave = anio * 10 + q
  const candidatos = PERIODOS_SDA.filter((p) => Number(p.slice(0, 4)) * 10 + Number(p[5]) <= clave)
  return candidatos.length ? candidatos[candidatos.length - 1] : null
}

/**
 * Códigos de los archivos de SHCP. El archivo no trae leyenda: las etiquetas se
 * deducen de los valores publicados (p. ej. ind2 = 7.7 % tiene código 2 y 7.3 % código 1,
 * consistente con el umbral de 7.5 %). Marcar siempre como deducidas.
 */
export const ETIQUETA_RESULTADO: Record<number, string> = { 1: 'Sostenible', 2: 'En observación', 3: 'Elevado' }
export const ETIQUETA_RANGO: Record<number, string> = { 1: 'Bajo', 2: 'Medio', 3: 'Alto' }

export interface DefinicionIndicadorSda {
  numero: 1 | 2 | 3
  nombre: string
  siglas: string
  numerador: string
  denominador: string
  queSignifica: string
  fichaId: string
}

export const INDICADORES_SDA: DefinicionIndicadorSda[] = [
  {
    numero: 1,
    nombre: 'Deuda pública y obligaciones sobre ingresos de libre disposición',
    siglas: 'DyO / ILD',
    numerador: 'Saldo de la deuda pública y obligaciones al cierre del trimestre',
    denominador: 'Ingresos de libre disposición de los últimos doce meses',
    queSignifica:
      'Cuánto pesa la deuda frente a los ingresos que el Estado puede usar libremente en un año. Un valor de 20 % significa que la deuda equivale a una quinta parte de esos ingresos.',
    fichaId: 'sda-ind1',
  },
  {
    numero: 2,
    nombre: 'Servicio de la deuda y de obligaciones sobre ingresos de libre disposición',
    siglas: 'SDyPI / ILD',
    numerador: 'Amortizaciones, intereses, comisiones y otros gastos de los últimos doce meses',
    denominador: 'Ingresos de libre disposición de los últimos doce meses',
    queSignifica:
      'Qué parte de los ingresos de libre disposición del año se destinó a pagar la deuda. Mide la presión de los pagos sobre el presupuesto.',
    fichaId: 'sda-ind2',
  },
  {
    numero: 3,
    nombre: 'Obligaciones a corto plazo y proveedores y contratistas sobre ingresos totales',
    siglas: 'OCPyPC / IT',
    numerador: 'Obligaciones a corto plazo + proveedores y contratistas − efectivo, bancos e inversiones temporales, al cierre',
    denominador: 'Ingresos totales de los últimos doce meses',
    queSignifica:
      'Si los compromisos de corto plazo superan el efectivo disponible. Un valor negativo indica que el efectivo es mayor que esos compromisos.',
    fichaId: 'sda-ind3',
  },
]

export interface Monto {
  etiqueta: string
  valor: number
}

export interface ReproduccionIndicador {
  numero: 1 | 2 | 3
  publicado: number | null
  propio: number
  diferenciaPp: number | null
  /** true si el recálculo redondeado a un decimal (como publica SHCP) coincide con el publicado. */
  reproducido: boolean
  numerador: Monto[]
  denominador: Monto[]
}

const suma = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
const redondear1 = (x: number) => Math.round(x * 10) / 10

/** Recalcula los tres indicadores de Campeche con las variables publicadas; null si no hay archivo de variables. */
export function reproducirCampeche(p: string): ReproduccionIndicador[] | null {
  const v = datos.variablesCampeche.find((x) => x.periodo === p)
  const pub = medicionPublicada(ENTIDAD_PROPIA, p)
  if (!v || !pub) return null
  const trimestres = v.trimestres
  type Valores = Record<string, number | undefined>
  const deCredito = (c: (typeof v.creditos)[number], k: 'saldo' | 'amortizacion' | 'intereses' | 'comisiones' | 'otrosGastos') =>
    (c as unknown as Record<string, Valores | undefined>)[k] ?? {}
  const sumaPartidas = (informacion: string, soloPeriodo: boolean) =>
    suma(
      v.partidas
        .filter((x) => x.informacion === informacion)
        .flatMap((x) => (soloPeriodo ? [(x.valores as Valores)[p] ?? 0] : trimestres.map((t) => (x.valores as Valores)[t] ?? 0))),
    )

  const deudaLargo = suma(v.creditos.filter((c) => c.plazo === 'largo').map((c) => deCredito(c, 'saldo')[p] ?? 0))
  const deudaCorto = suma(v.creditos.filter((c) => c.plazo === 'corto').map((c) => deCredito(c, 'saldo')[p] ?? 0))
  const servicio = (k: 'amortizacion' | 'intereses' | 'comisiones' | 'otrosGastos') =>
    suma(v.creditos.flatMap((c) => trimestres.map((t) => deCredito(c, k)[t] ?? 0)))
  const amort = servicio('amortizacion')
  const intereses = servicio('intereses')
  const comisiones = servicio('comisiones')
  const otros = servicio('otrosGastos')
  const ild = sumaPartidas('Ingresos de Libre Disposición', false)
  const tfe = sumaPartidas('Transferencias Federales Etiquetadas', false)
  const proveedores = sumaPartidas('Obligaciones a Corto Plazo y Proveedores y Contratistas', true)
  const efectivo = sumaPartidas('Disposición de Efectivo', true)

  const doceMeses = `${etiquetaPeriodoSda(trimestres[0])} a ${etiquetaPeriodoSda(trimestres[trimestres.length - 1])}`
  const armar = (numero: 1 | 2 | 3, propio: number, publicado: number | null, numerador: Monto[], denominador: Monto[]): ReproduccionIndicador => ({
    numero,
    publicado,
    propio,
    diferenciaPp: publicado === null ? null : Math.round((propio - publicado) * 100) / 100,
    reproducido: publicado !== null && redondear1(propio) === redondear1(publicado),
    numerador,
    denominador,
  })

  const numerador1 = deudaLargo + deudaCorto
  const numerador2 = amort + intereses + comisiones + otros
  const numerador3 = deudaCorto + proveedores - efectivo
  return [
    armar(1, (numerador1 / ild) * 100, pub.ind1, [
      { etiqueta: `Deuda de largo plazo al ${etiquetaPeriodoSda(p)}`, valor: deudaLargo },
      { etiqueta: `Deuda de corto plazo al ${etiquetaPeriodoSda(p)}`, valor: deudaCorto },
    ], [{ etiqueta: `ILD, ${doceMeses}`, valor: ild }]),
    armar(2, (numerador2 / ild) * 100, pub.ind2, [
      { etiqueta: `Amortizaciones, ${doceMeses}`, valor: amort },
      { etiqueta: `Intereses, ${doceMeses}`, valor: intereses },
      { etiqueta: `Comisiones, ${doceMeses}`, valor: comisiones },
      { etiqueta: `Otros gastos, ${doceMeses}`, valor: otros },
    ], [{ etiqueta: `ILD, ${doceMeses}`, valor: ild }]),
    armar(3, (numerador3 / (ild + tfe)) * 100, pub.ind3, [
      { etiqueta: `Obligaciones de corto plazo al ${etiquetaPeriodoSda(p)}`, valor: deudaCorto },
      { etiqueta: `Proveedores, contratistas y otras cuentas por pagar al ${etiquetaPeriodoSda(p)}`, valor: proveedores },
      { etiqueta: `(−) Efectivo, bancos e inversiones temporales al ${etiquetaPeriodoSda(p)}`, valor: -efectivo },
    ], [
      { etiqueta: `ILD, ${doceMeses}`, valor: ild },
      { etiqueta: `Transferencias federales etiquetadas, ${doceMeses}`, valor: tfe },
    ]),
  ]
}

/** Notas metodológicas publicadas en el archivo de variables (p. ej. factor 0.5 para entes distintos). */
export function notasVariables(p: string): string[] {
  return datos.variablesCampeche.find((x) => x.periodo === p)?.notas ?? []
}

export interface DiferenciaEntreArchivos {
  trimestre: string
  /** Valor de ILD del trimestre según cada archivo de variables (clave: periodo de medición). */
  valores: Record<string, number>
}

/**
 * Trimestres que aparecen en más de un archivo de variables con ILD distinto.
 * Sirve para preguntar a SHCP o al área contable qué cifra es la vigente.
 */
export function diferenciasIldEntreArchivos(): DiferenciaEntreArchivos[] {
  const porTrimestre = new Map<string, Record<string, number>>()
  for (const v of datos.variablesCampeche) {
    for (const t of v.trimestres) {
      const ild = suma(
        v.partidas
          .filter((x) => x.informacion === 'Ingresos de Libre Disposición')
          .map((x) => (x.valores as Record<string, number | undefined>)[t] ?? 0),
      )
      porTrimestre.set(t, { ...(porTrimestre.get(t) ?? {}), [v.periodo]: ild })
    }
  }
  return Array.from(porTrimestre.entries())
    .filter(([, vals]) => {
      const xs = Object.values(vals)
      return xs.length > 1 && Math.max(...xs) - Math.min(...xs) > 1
    })
    .map(([trimestre, valores]) => ({ trimestre, valores }))
}
