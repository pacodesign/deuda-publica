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
import { resolverPeriodo, type Periodo } from '@/utils/periodos'

export type TipoCelda = 'texto' | 'moneda' | 'porcentaje'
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
]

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
