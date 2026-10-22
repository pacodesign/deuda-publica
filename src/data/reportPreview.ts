import { CREDITOS, PAGOS_FLAT, saldoCreditoEnCorte } from './generate'
import { composicionPorCategoria, totalSaldoEnCorte } from './queries'

export interface Formato01Fila {
  creditoId: string
  nombre: string
  acreedor: string
  categoria: string
  montoContratado: number
  saldoAlCorte: number
  capitalPagadoPeriodo: number
}

export interface Formato01Preview {
  corteKey: string
  periodoInicio: string
  periodoFin: string
  filas: Formato01Fila[]
  saldoTotal: number
}

export function generarFormato01(corteKey: string, periodoInicio: string, periodoFin: string): Formato01Preview {
  const filas: Formato01Fila[] = CREDITOS.map((c) => ({
    creditoId: c.id,
    nombre: c.nombre,
    acreedor: c.acreedor,
    categoria: c.categoria,
    montoContratado: c.montoContratado,
    saldoAlCorte: saldoCreditoEnCorte(c, corteKey),
    capitalPagadoPeriodo: PAGOS_FLAT.filter(
      (p) => p.creditoId === c.id && p.fecha >= `${periodoInicio}-01` && p.fecha <= `${periodoFin}-31`,
    ).reduce((s, p) => s + p.capital, 0),
  }))
  return { corteKey, periodoInicio, periodoFin, filas, saldoTotal: totalSaldoEnCorte(corteKey) }
}

export interface Formato02Preview {
  corteKey: string
  periodoInicio: string
  periodoFin: string
  saldoTotal: number
  capitalPeriodo: number
  interesesPeriodo: number
  servicioDeuda: number
  porCategoria: { clave: string; saldo: number; porcentaje: number }[]
}

export function generarFormato02(corteKey: string, periodoInicio: string, periodoFin: string): Formato02Preview {
  const pagosPeriodo = PAGOS_FLAT.filter((p) => p.fecha >= `${periodoInicio}-01` && p.fecha <= `${periodoFin}-31`)
  const capitalPeriodo = pagosPeriodo.reduce((s, p) => s + p.capital, 0)
  const interesesPeriodo = pagosPeriodo.reduce((s, p) => s + p.intereses, 0)
  return {
    corteKey,
    periodoInicio,
    periodoFin,
    saldoTotal: totalSaldoEnCorte(corteKey),
    capitalPeriodo,
    interesesPeriodo,
    servicioDeuda: capitalPeriodo + interesesPeriodo,
    porCategoria: composicionPorCategoria(corteKey),
  }
}
