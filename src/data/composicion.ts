/**
 * Composición del saldo al corte para las gráficas exportables (A02).
 * Todo se calcula sobre saldos (existencias) a un solo corte: nunca se suman cortes.
 */
import type { CategoriaAcreedor } from '@/types'
import { CREDITOS, saldoCreditoEnCorte } from './generate'
import { DISPONIBILIDAD, totalSaldoEnCorte, type DesgloseItem } from './queries'
import { cierreAnioAnterior } from '@/utils/periodos'

const porcentajeDe = (saldo: number, total: number) => (total > 0 ? (saldo / total) * 100 : 0)

export function composicionPorTipoFinanciamiento(corteKey: string): DesgloseItem[] {
  const total = totalSaldoEnCorte(corteKey)
  const tipos = Array.from(new Set(CREDITOS.map((c) => c.tipoFinanciamiento)))
  return tipos
    .map((tipo) => {
      const saldo = CREDITOS.filter((c) => c.tipoFinanciamiento === tipo).reduce(
        (s, c) => s + saldoCreditoEnCorte(c, corteKey),
        0,
      )
      return { clave: tipo, saldo, porcentaje: porcentajeDe(saldo, total) }
    })
    .sort((a, b) => b.saldo - a.saldo)
}

export interface CreditoEnComposicion {
  id: string
  nombre: string
  saldo: number
  /** Porcentaje sobre el saldo total de la deuda. */
  porcentaje: number
  /** Porcentaje sobre el saldo del acreedor (desglose dentro del acreedor). */
  porcentajeDelAcreedor: number
  liquidado: boolean
}

export interface AcreedorConCreditos {
  acreedor: string
  categoria: CategoriaAcreedor
  saldo: number
  porcentaje: number
  creditos: CreditoEnComposicion[]
}

/** Saldo por acreedor sin colapsar sus créditos: cada crédito conserva su propio saldo. */
export function composicionAcreedorConCreditos(corteKey: string): AcreedorConCreditos[] {
  const total = totalSaldoEnCorte(corteKey)
  const acreedores = Array.from(new Set(CREDITOS.map((c) => c.acreedor)))
  return acreedores
    .map((acreedor) => {
      const delAcreedor = CREDITOS.filter((c) => c.acreedor === acreedor)
      const saldos = delAcreedor.map((c) => ({ c, saldo: saldoCreditoEnCorte(c, corteKey) }))
      const saldo = saldos.reduce((s, x) => s + x.saldo, 0)
      const creditos = saldos
        .map(({ c, saldo: s }) => ({
          id: c.id,
          nombre: c.nombre,
          saldo: s,
          porcentaje: porcentajeDe(s, total),
          porcentajeDelAcreedor: porcentajeDe(s, saldo),
          liquidado: s <= 0,
        }))
        .sort((a, b) => b.saldo - a.saldo)
      return { acreedor, categoria: delAcreedor[0].categoria, saldo, porcentaje: porcentajeDe(saldo, total), creditos }
    })
    .sort((a, b) => b.saldo - a.saldo)
}

export interface FilaComparativo {
  clave: string
  anterior: number
  actual: number
  /** actual − anterior; negativo = reducción. */
  diferencia: number
  /** Variación porcentual; null si el saldo anterior es 0. */
  variacionPct: number | null
}

export interface ComparativoSaldo {
  corteAnterior: string
  corteActual: string
  total: FilaComparativo
  porAcreedor: FilaComparativo[]
}

function filaComparativo(clave: string, anterior: number, actual: number): FilaComparativo {
  const diferencia = actual - anterior
  return { clave, anterior, actual, diferencia, variacionPct: anterior !== 0 ? (diferencia / anterior) * 100 : null }
}

/** Saldo a diciembre del año anterior vs saldo al corte; null si diciembre anterior no tiene corte. */
export function comparativoSaldoAnioAnterior(corteKey: string): ComparativoSaldo | null {
  const corteAnterior = cierreAnioAnterior(corteKey)
  if (corteAnterior < DISPONIBILIDAD.primero || corteAnterior > DISPONIBILIDAD.ultimo) return null
  const acreedores = Array.from(new Set(CREDITOS.map((c) => c.acreedor)))
  const porAcreedor = acreedores
    .map((acreedor) => {
      const creditos = CREDITOS.filter((c) => c.acreedor === acreedor)
      const anterior = creditos.reduce((s, c) => s + saldoCreditoEnCorte(c, corteAnterior), 0)
      const actual = creditos.reduce((s, c) => s + saldoCreditoEnCorte(c, corteKey), 0)
      return filaComparativo(acreedor, anterior, actual)
    })
    .sort((a, b) => b.actual - a.actual)
  return {
    corteAnterior,
    corteActual: corteKey,
    total: filaComparativo('Total', totalSaldoEnCorte(corteAnterior), totalSaldoEnCorte(corteKey)),
    porAcreedor,
  }
}
