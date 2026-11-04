/**
 * Contrato DEMO (IT07): validación del alta y de la configuración, versionado contractual con procedencia,
 * y resolución de las condiciones aplicables a un periodo (regla, sobretasa vigente, tasa del catálogo).
 * Funciones puras: no leen almacenamiento ni la hora actual.
 */
import { importeMXN, validarFecha, etiquetaFecha } from '@/utils/insumos'
import { capitalPrevisto, compararImportes, sumarDias } from '../operacion/calculo/amortizacion'
import { canonico } from '../operacion/calculo/canonico'
import { decimalCanonico, importeCanonico } from '../operacion/calculo/normalizacion'
import { sumaImportes } from '../operacion/calculo/motor'
import type { ReglaSimulada } from '../operacion/calculo/tipos'
import {
  MONEDAS_ADMITIDAS,
  TIPOS_FINANCIAMIENTO,
  type CondicionesDemo,
  type ConfiguracionDemo,
  type CreditoDemo,
  type DisposicionDemo,
  type PeriodoDemo,
  type Procedencia,
  type TasaReferenciaDemo,
  type TramoSobretasa,
  type VersionContratoDemo,
} from './tipos'

const esFecha = (v: unknown): v is string => typeof v === 'string' && validarFecha(v).estado === 'valido'
const CONTROL = /[\u0000-\u001f\u007f]/
const texto = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !CONTROL.test(v)
export const PATRON_ID_DEMO = /^DEMO-[A-Z0-9][A-Z0-9-]{0,39}$/

/** Tasa en % anual o puntos porcentuales: decimal no negativo, máximo 6 decimales y menor que 100. */
export function tasaValida(v: string | null | undefined): string | null {
  const c = decimalCanonico(v ?? null)
  if (c === null) return null
  if ((c.split('.')[1] ?? '').length > 6 || Number(c.split('.')[0]) >= 100) return null
  return c
}

/** Siguiente identificador libre DEMO-CRED-### (claramente ficticio). */
export function siguienteIdDemo(ocupados: Iterable<string>): string {
  const usados = new Set(ocupados)
  for (let n = 1; ; n++) {
    const id = `DEMO-CRED-${String(n).padStart(3, '0')}`
    if (!usados.has(id)) return id
  }
}

export type EntradaCredito = Omit<CreditoDemo, 'creadoEn' | 'naturaleza' | 'periodicidad' | 'moneda' | 'numeroDisposiciones'> & {
  moneda: string
  numeroDisposiciones: string | number
}

/** Valida el alta. Devuelve errores por campo o el crédito normalizado (sin fecha de creación). */
export function validarAlta(e: EntradaCredito, idsOcupados: Set<string>): { errores: Record<string, string> } | { credito: Omit<CreditoDemo, 'creadoEn'> } {
  const errores: Record<string, string> = {}
  const id = (e.id ?? '').trim().toUpperCase()
  if (!PATRON_ID_DEMO.test(id)) errores.id = 'Usa un identificador ficticio que empiece con «DEMO-» (letras, números y guiones), p. ej. DEMO-CRED-001.'
  else if (idsOcupados.has(id)) errores.id = `Ya existe un registro local con el identificador ${id}.`
  if (!texto(e.nombre, 120)) errores.nombre = 'Escribe el nombre del financiamiento (máximo 120 caracteres).'
  if (!texto(e.acreedor, 80)) errores.acreedor = 'Escribe el acreedor (máximo 80 caracteres).'
  if (!TIPOS_FINANCIAMIENTO.includes(e.tipoFinanciamiento)) errores.tipoFinanciamiento = 'Elige un tipo de financiamiento.'
  if (!(MONEDAS_ADMITIDAS as readonly string[]).includes(e.moneda)) errores.moneda = 'Moneda no admitida en la simulación (solo MXN).'
  if (typeof e.descripcion !== 'string' || e.descripcion.length > 500 || CONTROL.test(e.descripcion)) errores.descripcion = 'La descripción admite hasta 500 caracteres.'
  if (typeof e.referenciaContractual !== 'string' || e.referenciaContractual.length > 80 || CONTROL.test(e.referenciaContractual)) errores.referenciaContractual = 'La referencia admite hasta 80 caracteres.'
  const monto = importeMXN(e.montoContratado)
  if (monto === null || compararImportes(monto, '0') <= 0) errores.montoContratado = 'Escribe un monto positivo en MXN (máximo dos decimales; no se redondea).'
  if (!esFecha(e.fechaContratacion)) errores.fechaContratacion = 'Fecha no válida.'
  if (!esFecha(e.fechaVencimiento)) errores.fechaVencimiento = 'Fecha no válida.'
  else if (esFecha(e.fechaContratacion) && e.fechaVencimiento <= e.fechaContratacion) errores.fechaVencimiento = 'El vencimiento debe ser posterior a la contratación.'
  if (!esFecha(e.fechaPrimeraDisposicion)) errores.fechaPrimeraDisposicion = 'Fecha no válida.'
  else if (esFecha(e.fechaContratacion) && esFecha(e.fechaVencimiento) && (e.fechaPrimeraDisposicion < e.fechaContratacion || e.fechaPrimeraDisposicion >= e.fechaVencimiento))
    errores.fechaPrimeraDisposicion = 'Debe estar entre la contratación y el vencimiento.'
  if (e.tipoTasa !== 'variable' && e.tipoTasa !== 'fija') errores.tipoTasa = 'Elige tasa fija o variable.'
  const n = Number(e.numeroDisposiciones)
  if (!Number.isInteger(n) || n < 1 || n > 10) errores.numeroDisposiciones = 'Entre 1 y 10 disposiciones.'
  if (Object.keys(errores).length) return { errores }
  return {
    credito: {
      id,
      nombre: e.nombre.trim(),
      acreedor: e.acreedor.trim(),
      tipoFinanciamiento: e.tipoFinanciamiento,
      moneda: 'MXN',
      descripcion: e.descripcion.trim(),
      referenciaContractual: e.referenciaContractual.trim(),
      fechaContratacion: e.fechaContratacion,
      fechaVencimiento: e.fechaVencimiento,
      montoContratado: importeCanonico(monto)!,
      fechaPrimeraDisposicion: e.fechaPrimeraDisposicion,
      tipoTasa: e.tipoTasa,
      periodicidad: 'mensual',
      numeroDisposiciones: n,
      naturaleza: 'simulacion',
    },
  }
}

/** Configuración inicial del borrador: solo valores neutros; ninguna tasa ni sobretasa se supone. */
export function configuracionInicial(c: CreditoDemo): ConfiguracionDemo {
  return {
    condiciones: {
      tipoTasa: c.tipoTasa,
      tasaReferencia: 'TIIE28',
      tasaFija: null,
      plantilla: 'interes-simple-act-360',
      convencionDias: 'fin-menos-inicio-mas-uno',
      esquema: 'lineal',
      politicaVigencia: 'bloquear-si-cruza',
      sobretasas: [],
    },
    disposiciones: [],
  }
}

export interface ProblemaConfiguracion {
  seccion: 'condiciones' | 'sobretasas' | 'disposiciones' | 'calendario'
  mensaje: string
}

/** Tramos ordenados por vigencia, con su «hasta» derivado (día anterior al siguiente tramo). */
export function tramosConVigencia(tramos: TramoSobretasa[]): (TramoSobretasa & { vigenteHasta: string | null })[] {
  const orden = [...tramos].sort((a, b) => a.vigenteDesde.localeCompare(b.vigenteDesde))
  return orden.map((t, i) => ({ ...t, vigenteHasta: orden[i + 1] ? sumarDias(orden[i + 1].vigenteDesde, -1) : null }))
}

/** Problemas que impiden confirmar la configuración como versión contractual. Lista vacía = completa. */
export function validarConfiguracion(credito: CreditoDemo, cfg: ConfiguracionDemo): ProblemaConfiguracion[] {
  const p: ProblemaConfiguracion[] = []
  const c = cfg.condiciones
  if (c.tipoTasa === 'fija') {
    const tf = tasaValida(c.tasaFija)
    if (!tf || compararImportes(tf, '0') <= 0) p.push({ seccion: 'condiciones', mensaje: 'Falta la tasa fija anual (porcentaje positivo).' })
  } else {
    if (c.sobretasas.length === 0) p.push({ seccion: 'sobretasas', mensaje: 'Registra al menos una sobretasa con su fecha de vigencia.' })
    const fechas = new Set<string>()
    for (const t of c.sobretasas) {
      if (tasaValida(t.valor) === null) p.push({ seccion: 'sobretasas', mensaje: `Sobretasa «${t.valor}» no válida (puntos porcentuales, hasta 6 decimales).` })
      if (!esFecha(t.vigenteDesde)) p.push({ seccion: 'sobretasas', mensaje: 'Una sobretasa no tiene fecha de vigencia válida.' })
      else if (fechas.has(t.vigenteDesde)) p.push({ seccion: 'sobretasas', mensaje: `Dos sobretasas inician el ${etiquetaFecha(t.vigenteDesde)}: las vigencias no pueden solaparse.` })
      fechas.add(t.vigenteDesde)
      if (!texto(t.motivo, 300)) p.push({ seccion: 'sobretasas', mensaje: 'Cada sobretasa necesita un motivo o referencia (p. ej. «Contrato DEMO», «Convenio DEMO»).' })
    }
    const primera = tramosConVigencia(c.sobretasas)[0]
    if (primera && esFecha(primera.vigenteDesde) && primera.vigenteDesde > credito.fechaContratacion)
      p.push({ seccion: 'sobretasas', mensaje: `La primera sobretasa rige desde ${etiquetaFecha(primera.vigenteDesde)}, después de la contratación: los periodos anteriores no tendrían sobretasa.` })
  }
  if (cfg.disposiciones.length !== credito.numeroDisposiciones)
    p.push({ seccion: 'disposiciones', mensaje: `El crédito declara ${credito.numeroDisposiciones} disposición(es) y hay ${cfg.disposiciones.length} registrada(s).` })
  const claves = new Set<string>()
  for (const d of cfg.disposiciones) {
    if (claves.has(d.clave)) p.push({ seccion: 'disposiciones', mensaje: `La clave ${d.clave} está repetida.` })
    claves.add(d.clave)
    p.push(...problemasDisposicion(credito, d))
  }
  const montos = cfg.disposiciones.map((d) => importeMXN(d.monto)).filter((x): x is string => x !== null)
  const total = sumaImportes(montos)
  if (total !== null && compararImportes(total, credito.montoContratado) > 0)
    p.push({ seccion: 'disposiciones', mensaje: 'La suma de las disposiciones supera el monto contratado.' })
  return p
}

export function problemasDisposicion(credito: CreditoDemo, d: DisposicionDemo): ProblemaConfiguracion[] {
  const p: ProblemaConfiguracion[] = []
  const et = `Disposición ${d.clave}`
  if (!esFecha(d.fecha) || d.fecha < credito.fechaContratacion || d.fecha >= credito.fechaVencimiento) p.push({ seccion: 'disposiciones', mensaje: `${et}: la fecha debe estar entre la contratación y el vencimiento.` })
  const m = importeMXN(d.monto)
  if (m === null || compararImportes(m, '0') <= 0) p.push({ seccion: 'disposiciones', mensaje: `${et}: monto positivo en MXN.` })
  if (!d.periodos) {
    p.push({ seccion: 'calendario', mensaje: `${et}: falta generar el calendario DEMO.` })
    return p
  }
  if (d.periodos.length !== d.numeroPeriodos) p.push({ seccion: 'calendario', mensaje: `${et}: el calendario no corresponde al número de periodos configurado; vuelve a generarlo.` })
  d.periodos.forEach((x, i) => {
    if (!esFecha(x.inicio) || !esFecha(x.fin) || x.fin <= x.inicio) p.push({ seccion: 'calendario', mensaje: `${et}, periodo ${x.numero}: fechas no válidas.` })
    else if (i > 0 && x.inicio !== sumarDias(d.periodos![i - 1].fin, 1)) p.push({ seccion: 'calendario', mensaje: `${et}, periodo ${x.numero}: no es consecutivo al anterior.` })
    if (!esFecha(x.fechaReferenciaTasa)) p.push({ seccion: 'calendario', mensaje: `${et}, periodo ${x.numero}: falta la fecha de referencia de la tasa.` })
    if (x.fechaPago !== x.fin) p.push({ seccion: 'calendario', mensaje: `${et}, periodo ${x.numero}: la fecha de pago DEMO es el fin del periodo.` })
  })
  if (d.periodos[0] && esFecha(d.fecha) && d.periodos[0].inicio < d.fecha) p.push({ seccion: 'calendario', mensaje: `${et}: el calendario inicia antes de la disposición.` })
  const ultimo = d.periodos.at(-1)
  if (ultimo && ultimo.fin > credito.fechaVencimiento) p.push({ seccion: 'calendario', mensaje: `${et}: el último periodo (${etiquetaFecha(ultimo.fin)}) termina después del vencimiento.` })
  return p
}

// IT07-C: la política de vigencia no forma parte de la regla de intereses: solo cambia la sobretasa de los
// periodos que cruzan un cambio, y ese efecto se detecta en el valor de la sobretasa del periodo.
const reglaClave = (c: CondicionesDemo) => canonico({ t: c.tipoTasa, f: c.tasaFija, p: c.plantilla, d: c.convencionDias, r: c.tasaReferencia })
const dispClave = (d: DisposicionDemo) => canonico(d as unknown as Record<string, unknown>)

/**
 * Configuración y procedencia de una nueva versión contractual. Lo que no cambió conserva la versión en
 * la que se registró; lo que cambió (o es nuevo) toma la nueva versión.
 */
export function prepararVersion(anterior: VersionContratoDemo | null, cfg: ConfiguracionDemo, version: number): { configuracion: ConfiguracionDemo; procedencia: Procedencia } {
  const prev = anterior?.configuracion
  const tramosPrevios = new Map((prev?.condiciones.sobretasas ?? []).map((t) => [t.id, t]))
  const sobretasas = cfg.condiciones.sobretasas.map((t) => {
    const p = tramosPrevios.get(t.id)
    const igual = p && p.valor === t.valor && p.vigenteDesde === t.vigenteDesde && p.motivo === t.motivo
    return { ...t, valor: tasaValida(t.valor) ?? t.valor, registradoEnVersion: igual ? p.registradoEnVersion : version }
  })
  const configuracion: ConfiguracionDemo = structuredClone({ ...cfg, condiciones: { ...cfg.condiciones, sobretasas } })
  const dispPrevias = new Map((prev?.disposiciones ?? []).map((d) => [d.clave, d]))
  return {
    configuracion,
    procedencia: {
      reglaIntereses: prev && reglaClave(prev.condiciones) === reglaClave(cfg.condiciones) ? anterior!.procedencia.reglaIntereses : version,
      amortizacion: prev && prev.condiciones.esquema === cfg.condiciones.esquema ? anterior!.procedencia.amortizacion : version,
      disposiciones: Object.fromEntries(
        cfg.disposiciones.map((d) => {
          const p = dispPrevias.get(d.clave)
          return [d.clave, p && dispClave(p) === dispClave(d) ? anterior!.procedencia.disposiciones[d.clave] : version]
        }),
      ),
    },
  }
}

/** Regla de intereses DEMO de una versión contractual (plantilla segura; sin fórmulas libres). */
export function reglaDeVersion(credito: CreditoDemo, v: VersionContratoDemo): ReglaSimulada {
  const c = v.configuracion.condiciones
  const base = c.plantilla === 'interes-simple-act-365' ? 365 : 360
  return {
    id: `demo-intereses:${credito.id}`,
    version: v.procedencia.reglaIntereses,
    tipo: 'intereses-ordinarios',
    descripcion: `Intereses ordinarios DEMO: saldo inicial × (tasa anual ÷ 100) × días del periodo ÷ ${base}, redondeado una sola vez a centavos.`,
    plantilla: c.plantilla,
    formula: `Interés = ROUND(Saldo inicial × (Tasa anual / 100) × Días del periodo / ${base}, 2)`,
    baseDias: base,
    convencionDias: c.convencionDias,
    tipoTasa: c.tipoTasa,
    tasaIntegrada: c.tipoTasa === 'fija' ? 'Tasa fija contractual DEMO (% anual)' : 'TIIE 28 simulada (% anual) + sobretasa (puntos porcentuales)',
    redondeo: { funcion: 'ROUND', decimales: 2, modo: 'mitad lejos de cero', momento: 'Una sola vez, al final, sobre el producto completo; sin redondeos intermedios.' },
    alcance: { creditoDemoId: credito.id },
    fuenteConfiguracion: `Expediente DEMO ${credito.id} · versión contractual v${v.procedencia.reglaIntereses}`,
    fechaEfectiva: credito.fechaContratacion,
    evidencia: [`Configuración DEMO registrada en la versión contractual v${v.procedencia.reglaIntereses} (hipotética; no es un contrato real).`],
    estadoVerificacion: 'simulada-para-demostracion',
  }
}

export type ResolucionSobretasa =
  | { estado: 'encontrada'; tramo: TramoSobretasa; valor: string; criterio: string }
  | { estado: 'no-aplica' }
  | { estado: 'sin-vigencia'; motivo: string }
  | { estado: 'cruza'; motivo: string }

/** Sobretasa vigente para un periodo según la política de vigencia configurada. Nunca elige arbitrariamente. */
export function resolverSobretasaDemo(c: CondicionesDemo, p: Pick<PeriodoDemo, 'inicio' | 'fin'>): ResolucionSobretasa {
  if (c.tipoTasa === 'fija') return { estado: 'no-aplica' }
  const tramos = tramosConVigencia(c.sobretasas)
  const vigente = (f: string) => [...tramos].reverse().find((t) => t.vigenteDesde <= f) ?? null
  const ini = vigente(p.inicio)
  const fin = vigente(p.fin)
  const fecha = c.politicaVigencia === 'vigente-al-fin' ? p.fin : p.inicio
  if (c.politicaVigencia === 'bloquear-si-cruza') {
    if (!ini) return { estado: 'sin-vigencia', motivo: `No hay una sobretasa vigente al ${etiquetaFecha(p.inicio)} (inicio del periodo).` }
    if (ini.id !== fin?.id)
      return {
        estado: 'cruza',
        motivo: `El periodo del ${etiquetaFecha(p.inicio)} al ${etiquetaFecha(p.fin)} cruza el cambio de sobretasa vigente desde el ${etiquetaFecha(fin!.vigenteDesde)}. La política configurada bloquea el cálculo: define cómo se aplica (inicio o fin del periodo).`,
      }
    return { estado: 'encontrada', tramo: ini, valor: ini.valor, criterio: 'Vigente durante todo el periodo.' }
  }
  const t = c.politicaVigencia === 'vigente-al-fin' ? fin : ini
  if (!t) return { estado: 'sin-vigencia', motivo: `No hay una sobretasa vigente al ${etiquetaFecha(fecha)}.` }
  return {
    estado: 'encontrada',
    tramo: t,
    valor: t.valor,
    criterio: ini?.id === fin?.id ? 'Vigente durante todo el periodo.' : `El periodo cruza un cambio; se aplica la vigente al ${c.politicaVigencia === 'vigente-al-fin' ? 'fin' : 'inicio'} (política configurada).`,
  }
}

export type ResolucionTasaDemo = { estado: 'encontrada'; tasa: TasaReferenciaDemo } | { estado: 'faltante'; motivo: string } | { estado: 'no-aplica' }

/**
 * TIIE simulada para la fecha de referencia exacta del periodo (última versión de esa fecha). Sin tasa
 * del mes anterior, sin la última disponible, sin promedios: si no existe, el cálculo se bloquea.
 */
export function resolverTasaDemo(tasas: TasaReferenciaDemo[], c: CondicionesDemo, fecha: string | null): ResolucionTasaDemo {
  if (c.tipoTasa === 'fija') return { estado: 'no-aplica' }
  const msg = 'No existe una TIIE simulada configurada para la fecha de referencia del periodo'
  if (!fecha) return { estado: 'faltante', motivo: `${msg}: el periodo no tiene fecha de referencia.` }
  const t = tasas.filter((x) => x.tasaId === c.tasaReferencia && x.fecha === fecha).sort((a, b) => a.version - b.version).at(-1)
  return t ? { estado: 'encontrada', tasa: t } : { estado: 'faltante', motivo: `${msg} (${etiquetaFecha(fecha)}).` }
}

/** Capital previsto de cada periodo de una disposición según el esquema de la versión. */
export function planCapital(c: CondicionesDemo, d: DisposicionDemo): string[] | null {
  try {
    return capitalPrevisto(c.esquema, d.monto, d.numeroPeriodos)
  } catch {
    return null
  }
}
