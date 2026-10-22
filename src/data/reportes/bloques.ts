/**
 * Bloques reportables: cada gráfica o tabla que puede ir a un reporte se describe
 * aquí una sola vez. La pantalla, la vista previa, el PDF y el Excel leen la misma
 * tabla, así que sus cifras son iguales por construcción.
 */
import {
  composicionPorCategoria,
  DISPONIBILIDAD,
  resumenPeriodo,
  type DesgloseItem,
} from '../queries'
import {
  composicionAcreedorConCreditos,
  composicionPorTipoFinanciamiento,
  comparativoSaldoAnioAnterior,
} from '../composicion'
import { monthLabel } from '@/utils/dates'
import {
  ENTIDAD_PROPIA,
  ETIQUETA_RANGO,
  ETIQUETA_RESULTADO,
  INDICADORES_SDA,
  etiquetaPeriodoSda,
  fuenteMedicion,
  medicionPublicada,
  periodoSdaParaCorte,
  reproducirCampeche,
} from '../sda'
import {
  ENTIDADES_INICIALES,
  comparativoIndicador,
  explicacionRelativa,
  idBloqueComparativo,
  leerIdBloqueComparativo,
  posicionDe,
  type NumeroIndicador,
} from '../sda/comparativo'
import { resolverPeriodo, type Periodo } from '@/utils/periodos'

export type TipoCelda = 'texto' | 'moneda' | 'porcentaje' | 'decimal'
export type Celda = string | number | null

export interface ColumnaBloque {
  header: string
  tipo: TipoCelda
}

export interface FilaBloque {
  celdas: Celda[]
  /** 1 = fila de detalle (p. ej. crédito dentro de un acreedor). */
  nivel?: 0 | 1
}

export interface TablaBloque {
  columnas: ColumnaBloque[]
  filas: FilaBloque[]
  total?: Celda[]
}

export interface BloqueReporte {
  id: string
  titulo: string
  subtitulo: string
  etiquetaPeriodo: string
  corte: string
  tabla: TablaBloque
  notas: string[]
}

export interface DefinicionBloque {
  id: string
  titulo: string
  tieneGrafica: boolean
}

export const BLOQUES_DISPONIBLES: DefinicionBloque[] = [
  { id: 'resumen-periodo', titulo: 'Resumen del periodo', tieneGrafica: false },
  { id: 'composicion-banca', titulo: 'Participación por tipo de banca', tieneGrafica: true },
  { id: 'composicion-financiamiento', titulo: 'Participación por tipo de financiamiento', tieneGrafica: true },
  { id: 'composicion-acreedor', titulo: 'Participación por acreedor y crédito', tieneGrafica: true },
  { id: 'comparativo-saldo-anio-anterior', titulo: 'Saldo a diciembre anterior vs saldo al corte', tieneGrafica: true },
  { id: 'sda-indicadores', titulo: 'Sistema de Alertas · indicadores de Campeche', tieneGrafica: false },
  ...([1, 2, 3] as NumeroIndicador[]).map((n) => ({
    id: idBloqueComparativo(n, ENTIDADES_INICIALES),
    titulo: `Comparativo estatal · Indicador ${n}`,
    tieneGrafica: true,
  })),
]

/** Si el bloque tiene gráfica (incluye los comparativos con cualquier selección de entidades). */
export function tieneGraficaBloque(id: string): boolean {
  return leerIdBloqueComparativo(id) !== null || (BLOQUES_DISPONIBLES.find((b) => b.id === id)?.tieneGrafica ?? false)
}

/** Comparativo de un indicador entre las 31 entidades medidas, con la selección destacada. */
function bloqueComparativo(numero: NumeroIndicador, entidades: string[], periodo: Periodo): BloqueReporte | null {
  const medicion = periodoSdaParaCorte(periodo.fin)
  if (!medicion) return null
  const c = comparativoIndicador(medicion, numero)
  const fuente = fuenteMedicion(medicion)
  if (!c || !fuente) return null
  const def = INDICADORES_SDA[numero - 1]
  const seleccion = (e: string) => (e === ENTIDAD_PROPIA ? 'Entidad propia' : entidades.includes(e) ? 'Comparada' : '')
  return {
    id: idBloqueComparativo(numero, entidades),
    titulo: `Comparativo estatal · Indicador ${numero} (${def.siglas}), ${etiquetaPeriodoSda(medicion)}`,
    subtitulo: `${def.nombre} · % publicado por SHCP para ${c.total} entidades`,
    etiquetaPeriodo: `Medición ${etiquetaPeriodoSda(medicion)}`,
    corte: finTrimestre(medicion),
    tabla: {
      columnas: [
        { header: 'Lugar (menor a mayor)', tipo: 'texto' },
        { header: 'Entidad', tipo: 'texto' },
        { header: 'Valor (%)', tipo: 'porcentaje' },
        { header: 'Rango publicado', tipo: 'texto' },
        { header: 'Selección', tipo: 'texto' },
      ],
      filas: [
        ...c.puntos.map((p) => ({
          celdas: [
            String(posicionDe(c, p.entidad)!.lugar),
            p.entidad,
            p.valor,
            p.rango === null ? '—' : `${ETIQUETA_RANGO[p.rango] ?? '—'} (código ${p.rango})`,
            seleccion(p.entidad),
          ] as Celda[],
        })),
        ...c.sinDato.map((e) => ({ celdas: ['—', e, null, 'No medida', seleccion(e)] as Celda[] })),
      ],
      total: ['', 'Mediana nacional (calculada por el prototipo)', c.mediana, '', ''],
    },
    notas: [
      ...[ENTIDAD_PROPIA, ...entidades].map((e) => explicacionRelativa(c, e)),
      'El orden es de menor a mayor valor y no implica una calificación.',
      `Fuente: ${fuente.titulo} (SHCP). Mediana calculada por el prototipo con los valores publicados; las entidades sin dato no se cuentan.`,
    ],
  }
}

/** Fin de trimestre 'YYYY-MM' de una medición 'YYYY-nT'. */
const finTrimestre = (p: string) => `${p.slice(0, 4)}-${String(Number(p[5]) * 3).padStart(2, '0')}`

/**
 * Indicadores publicados por SHCP para la última medición disponible al cierre del
 * periodo elegido. Datos oficiales (no de demostración); el recálculo va aparte.
 */
function bloqueSistemaAlertas(periodo: Periodo): BloqueReporte | null {
  const medicion = periodoSdaParaCorte(periodo.fin)
  if (!medicion) return null
  const pub = medicionPublicada(ENTIDAD_PROPIA, medicion)
  const repro = reproducirCampeche(medicion)
  const fuente = fuenteMedicion(medicion)
  if (!pub || !fuente) return null
  const valores = [pub.ind1, pub.ind2, pub.ind3]
  const rangos = [pub.rango1, pub.rango2, pub.rango3]
  const usoAnterior = finTrimestre(medicion) < periodo.fin.slice(0, 7) && periodo.tipo !== 'mes'
  return {
    id: 'sda-indicadores',
    titulo: `Sistema de Alertas · ${ENTIDAD_PROPIA}, ${etiquetaPeriodoSda(medicion)}`,
    subtitulo: 'Porcentajes publicados por SHCP y recálculo propio con las variables publicadas',
    etiquetaPeriodo: `Medición ${etiquetaPeriodoSda(medicion)}`,
    corte: finTrimestre(medicion),
    tabla: {
      columnas: [
        { header: 'Indicador', tipo: 'texto' },
        { header: 'Publicado SHCP (%)', tipo: 'porcentaje' },
        { header: 'Rango publicado', tipo: 'texto' },
        { header: 'Recálculo propio (%)', tipo: 'porcentaje' },
        { header: 'Diferencia (pp)', tipo: 'decimal' },
        { header: '¿Se reproduce?', tipo: 'texto' },
      ],
      filas: [
        ...INDICADORES_SDA.map((d, i) => ({
          celdas: [
            `${d.numero}. ${d.siglas}`,
            valores[i],
            rangos[i] === null ? null : `${ETIQUETA_RANGO[rangos[i]!] ?? '—'} (código ${rangos[i]})`,
            repro ? repro[i].propio : null,
            repro ? repro[i].diferenciaPp : null,
            repro ? (repro[i].reproducido ? 'Sí' : 'No') : 'Sin variables',
          ] as Celda[],
        })),
        {
          celdas: [
            'Resultado del Sistema de Alertas',
            '—',
            `${ETIQUETA_RESULTADO[pub.resultadoCodigo] ?? '—'} (código ${pub.resultadoCodigo})`,
            '—',
            '—',
            '',
          ] as Celda[],
        },
      ],
    },
    notas: [
      `Fuente: ${fuente.titulo}. Archivo ${fuente.archivo} (${fuente.url}).`,
      'Dato oficial publicado por SHCP; no son datos de demostración. Medición trimestral de seguimiento: la vinculante para el techo es la de Cuenta Pública.',
      'Las etiquetas de rango y resultado se deducen de los códigos del archivo (no traen leyenda). El prototipo no calcula semáforo propio.',
      'Recálculo propio con las fórmulas del handover sobre las variables publicadas; es una verificación, no un dato oficial.',
      ...(usoAnterior ? [`El trimestre del periodo elegido aún no está publicado; se usa la última medición disponible (${etiquetaPeriodoSda(medicion)}).`] : []),
    ],
  }
}

const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

function tablaDesglose(encabezado: string, items: DesgloseItem[], total: number): TablaBloque {
  return {
    columnas: [
      { header: encabezado, tipo: 'texto' },
      { header: 'Saldo (MXN)', tipo: 'moneda' },
      { header: '% del total', tipo: 'porcentaje' },
    ],
    filas: items.map((i) => ({ celdas: [i.clave, i.saldo, i.porcentaje] })),
    total: ['Total', total, 100],
  }
}

/** Construye un bloque para un periodo; null si el periodo no tiene corte o el bloque no aplica. */
export function construirBloque(id: string, periodo: Periodo): BloqueReporte | null {
  if (id === 'sda-indicadores') return bloqueSistemaAlertas(periodo)
  const comparativo = leerIdBloqueComparativo(id)
  if (comparativo) return bloqueComparativo(comparativo.numero, comparativo.entidades, periodo)
  const resuelto = resolverPeriodo(periodo, DISPONIBILIDAD)
  const corte = resuelto.corteSaldo
  if (!corte) return null
  const subtituloSaldo = `Saldo insoluto en pesos (MXN) · ${resuelto.saldoEsCierreDelPeriodo ? 'cierre' : 'último cierre disponible'} de ${mesMin(corte)}`
  const base = { etiquetaPeriodo: resuelto.etiqueta, corte }
  const notaParcial = resuelto.estado === 'parcial' ? [`Periodo parcial: sin corte para ${resuelto.mesesFaltantes.map(mesMin).join(', ')}.`] : []
  const resumen = resumenPeriodo(periodo)
  const total = resumen.saldoAlCierre ?? 0

  switch (id) {
    case 'resumen-periodo':
      return {
        id,
        titulo: 'Resumen del periodo',
        subtitulo: 'Pesos (MXN)',
        ...base,
        tabla: {
          columnas: [
            { header: 'Concepto', tipo: 'texto' },
            { header: 'Naturaleza', tipo: 'texto' },
            { header: 'Importe (MXN)', tipo: 'moneda' },
          ],
          filas: [
            { celdas: [`Saldo insoluto al cierre de ${mesMin(corte)}`, 'Existencia al corte', total] },
            { celdas: ['Amortizaciones de capital del periodo', 'Flujo (suma de meses)', resumen.flujos.capital] },
            { celdas: ['Intereses pagados del periodo', 'Flujo (suma de meses)', resumen.flujos.intereses] },
          ],
        },
        notas: ['Amortizaciones e intereses se presentan por separado; no se suman como servicio de la deuda.', ...notaParcial],
      }
    case 'composicion-banca':
      return {
        id,
        titulo: 'Participación por tipo de banca',
        subtitulo: subtituloSaldo,
        ...base,
        tabla: tablaDesglose('Tipo de banca', composicionPorCategoria(corte), total),
        notas: notaParcial,
      }
    case 'composicion-financiamiento':
      return {
        id,
        titulo: 'Participación por tipo de financiamiento',
        subtitulo: subtituloSaldo,
        ...base,
        tabla: tablaDesglose('Tipo de financiamiento', composicionPorTipoFinanciamiento(corte), total),
        notas: notaParcial,
      }
    case 'composicion-acreedor': {
      const acreedores = composicionAcreedorConCreditos(corte)
      return {
        id,
        titulo: 'Participación por acreedor y crédito',
        subtitulo: `${subtituloSaldo} · cada segmento es un crédito`,
        ...base,
        tabla: {
          columnas: [
            { header: 'Acreedor / crédito', tipo: 'texto' },
            { header: 'Tipo de banca', tipo: 'texto' },
            { header: 'Saldo (MXN)', tipo: 'moneda' },
            { header: '% del total', tipo: 'porcentaje' },
            { header: 'Estado', tipo: 'texto' },
          ],
          filas: acreedores.flatMap((a) => [
            { celdas: [a.acreedor, a.categoria, a.saldo, a.porcentaje, a.saldo <= 0 ? 'Liquidado' : ''] },
            ...(a.creditos.length > 1
              ? a.creditos.map((c) => ({
                  celdas: [c.nombre, '', c.saldo, c.porcentaje, c.liquidado ? 'Liquidado' : ''] as Celda[],
                  nivel: 1 as const,
                }))
              : []),
          ]),
          total: ['Total', '', total, 100, ''],
        },
        notas: notaParcial,
      }
    }
    case 'comparativo-saldo-anio-anterior': {
      const comp = comparativoSaldoAnioAnterior(corte)
      if (!comp) return null
      const fila = (clave: string, f: { anterior: number; actual: number; diferencia: number; variacionPct: number | null }): Celda[] => [
        clave,
        f.anterior,
        f.actual,
        f.diferencia,
        f.variacionPct,
      ]
      return {
        id,
        titulo: `Saldo a ${mesMin(comp.corteAnterior)} vs ${mesMin(comp.corteActual)}`,
        subtitulo: 'Saldo insoluto en pesos (MXN) · reducción absoluta y porcentual por acreedor',
        ...base,
        tabla: {
          columnas: [
            { header: 'Acreedor', tipo: 'texto' },
            { header: `Saldo ${mesMin(comp.corteAnterior)}`, tipo: 'moneda' },
            { header: `Saldo ${mesMin(comp.corteActual)}`, tipo: 'moneda' },
            { header: 'Diferencia (MXN)', tipo: 'moneda' },
            { header: 'Variación %', tipo: 'porcentaje' },
          ],
          filas: comp.porAcreedor.map((f) => ({ celdas: fila(f.clave, f) })),
          total: fila('Total', comp.total),
        },
        notas: ['Variación nominal; negativo = reducción.', ...notaParcial],
      }
    }
    default:
      return null
  }
}
