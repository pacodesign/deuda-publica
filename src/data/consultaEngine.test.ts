import { describe, expect, it } from 'vitest'
import { ejecutarConsulta, agrupacionesPermitidas } from './consultaEngine'
import { flujosEnMeses, totalSaldoEnCorte } from './queries'
import { periodoMes, periodoTrimestre } from '@/utils/periodos'

describe('ejecutarConsulta con periodos', () => {
  it('pagos de Q3 2025 suman jul–sep', () => {
    const r = ejecutarConsulta({ tipo: 'Pagos', mostrar: 'Capital + intereses', agruparPor: 'Banco' }, periodoTrimestre(2025, 3))
    const f = flujosEnMeses(['2025-07', '2025-08', '2025-09'])
    expect(Math.abs(r.total - (f.capital + f.intereses))).toBeLessThan(0.01)
  })

  it('saldos de un trimestre usan el cierre del trimestre, no una fecha fija', () => {
    const r = ejecutarConsulta({ tipo: 'Saldos', mostrar: 'Capital + intereses', agruparPor: 'Banco' }, periodoTrimestre(2025, 2))
    expect(r.total).toBe(totalSaldoEnCorte('2025-06'))
    expect(r.resuelto.corteSaldo).toBe('2025-06')
  })

  it('periodo sin cortes devuelve vacío', () => {
    const pagos = ejecutarConsulta({ tipo: 'Pagos', mostrar: 'Capital', agruparPor: 'Banco' }, periodoMes('2026-10'))
    const saldos = ejecutarConsulta({ tipo: 'Saldos', mostrar: 'Capital', agruparPor: 'Banco' }, periodoMes('2026-10'))
    expect(pagos.filas).toEqual([])
    expect(saldos.filas).toEqual([])
    expect(saldos.total).toBe(0)
  })

  it('saldos no se agrupan por año ni mes', () => {
    expect(agrupacionesPermitidas('Saldos')).not.toContain('Año')
    expect(agrupacionesPermitidas('Saldos')).not.toContain('Mes')
  })
})
