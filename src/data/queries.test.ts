import { describe, expect, it } from 'vitest'
import { flujosEnMeses, resumenPeriodo, totalSaldoEnCorte, capitalPagadoEnEjercicio, interesesPagadosEnEjercicio } from './queries'
import { periodoAnio, periodoMes, periodoTrimestre } from '@/utils/periodos'

const cerca = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01)

describe('resumenPeriodo sobre datos demo', () => {
  it('Q3 2025: flujos = jul + ago + sep, saldo = septiembre (no suma de saldos)', () => {
    const r = resumenPeriodo(periodoTrimestre(2025, 3))
    const jul = flujosEnMeses(['2025-07'])
    const ago = flujosEnMeses(['2025-08'])
    const sep = flujosEnMeses(['2025-09'])
    cerca(r.flujos.capital, jul.capital + ago.capital + sep.capital)
    cerca(r.flujos.intereses, jul.intereses + ago.intereses + sep.intereses)
    expect(r.saldoAlCierre).toBe(totalSaldoEnCorte('2025-09'))
    expect(r.saldoAlCierre).not.toBe(totalSaldoEnCorte('2025-07') + totalSaldoEnCorte('2025-08') + totalSaldoEnCorte('2025-09'))
  })

  it('año parcial 2026 coincide con el acumulado del ejercicio existente', () => {
    const r = resumenPeriodo(periodoAnio(2026))
    expect(r.resuelto.estado).toBe('parcial')
    cerca(r.flujos.capital, capitalPagadoEnEjercicio('2026-08'))
    cerca(r.flujos.intereses, interesesPagadosEnEjercicio('2026-08'))
    expect(r.saldoAlCierre).toBe(totalSaldoEnCorte('2026-08'))
  })

  it('periodo sin cortes: sin saldo, flujos en cero y sin comparativo', () => {
    const r = resumenPeriodo(periodoMes('2026-09'))
    expect(r.saldoAlCierre).toBeNull()
    expect(r.flujos).toEqual({ capital: 0, intereses: 0 })
    expect(r.creditosActivos).toBeNull()
    expect(r.comparativo.saldoReferencia).toBeNull()
    expect(r.comparativo.flujosReferencia).toBeNull()
  })

  it('comparativo: saldo vs diciembre previo y flujos vs mismos meses del año anterior', () => {
    const r = resumenPeriodo(periodoTrimestre(2026, 3))
    expect(r.comparativo.saldoReferencia?.corte).toBe('2025-12')
    expect(r.comparativo.flujosReferencia?.meses).toEqual(['2025-07', '2025-08'])
  })

  it('sin comparativo cuando el año anterior no tiene cortes (2024)', () => {
    const r = resumenPeriodo(periodoTrimestre(2024, 2))
    expect(r.comparativo.saldoReferencia).toBeNull()
    expect(r.comparativo.flujosReferencia).toBeNull()
  })
})
