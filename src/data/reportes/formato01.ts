/** Formato 01 · Registro de deuda: inventario de créditos con saldo al corte y capital del periodo. */
import { CREDITOS, PAGOS_FLAT, saldoCreditoEnCorte } from '../generate'
import { DISPONIBILIDAD, totalSaldoEnCorte } from '../queries'
import { monthKey } from '@/utils/dates'
import { resolverPeriodo, type Periodo, type PeriodoResuelto } from '@/utils/periodos'

export interface Formato01Fila {
  creditoId: string
  nombre: string
  acreedor: string
  categoria: string
  montoContratado: number
  saldoAlCorte: number
  capitalPagadoPeriodo: number
}

export interface Formato01 {
  resuelto: PeriodoResuelto
  corteSaldo: string
  filas: Formato01Fila[]
  saldoTotal: number
  capitalTotal: number
}

export function generarFormato01Institucional(periodo: Periodo): Formato01 | null {
  const resuelto = resolverPeriodo(periodo, DISPONIBILIDAD)
  const corte = resuelto.corteSaldo
  if (!corte) return null
  const meses = new Set(resuelto.mesesFlujo)
  const filas = CREDITOS.map((c) => ({
    creditoId: c.id,
    nombre: c.nombre,
    acreedor: c.acreedor,
    categoria: c.categoria,
    montoContratado: c.montoContratado,
    saldoAlCorte: saldoCreditoEnCorte(c, corte),
    capitalPagadoPeriodo: PAGOS_FLAT.filter((p) => p.creditoId === c.id && meses.has(monthKey(p.fecha))).reduce(
      (s, p) => s + p.capital,
      0,
    ),
  }))
  return {
    resuelto,
    corteSaldo: corte,
    filas,
    saldoTotal: totalSaldoEnCorte(corte),
    capitalTotal: filas.reduce((s, f) => s + f.capitalPagadoPeriodo, 0),
  }
}
