import { describe, expect, it } from 'vitest'
import { generarFormato02Institucional } from './formato02'
import { flujosEnMeses, totalSaldoEnCorte } from '../queries'
import { periodoMes, periodoTrimestre } from '@/utils/periodos'

const cerca = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01)

describe('Formato 02', () => {
  const f = generarFormato02Institucional(periodoTrimestre(2026, 2))!

  it('concilia por crédito: saldo anterior + endeudamiento − desendeudamiento = saldo al corte (± centavos, reportados)', () => {
    for (const s of f.secciones)
      for (const sub of s.subsecciones)
        for (const fila of sub.filas) {
          const esperado = fila.montoAnterior! + fila.endeudamiento - fila.desendeudamiento
          cerca(fila.diferenciaConciliacion!, fila.saldoAlCorte - esperado)
          expect(Math.abs(fila.diferenciaConciliacion!)).toBeLessThan(1)
        }
  })

  it('flujos acumulados de enero al cierre del trimestre', () => {
    expect(f.corteSaldo).toBe('2026-06')
    expect(f.corteAnterior).toBe('2025-12')
    expect(f.mesesFlujo).toEqual(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'])
    const todos = flujosEnMeses(f.mesesFlujo)
    const suma = (k: 'desendeudamiento' | 'interesesPagados') => f.secciones.reduce((s, x) => s + x.total[k], 0)
    cerca(suma('desendeudamiento'), todos.capital)
    cerca(suma('interesesPagados'), todos.intereses)
  })

  it('bonos cupón cero fuera del consolidado y diferencia explicada', () => {
    const bcc = f.secciones.find((s) => s.id === 'bonos-cupon-cero')!
    expect(bcc.sumaEnConsolidado).toBe(false)
    expect(bcc.total.saldoAlCorte).toBeGreaterThan(0)
    cerca(f.conciliacion.saldoPlataforma, totalSaldoEnCorte('2026-06'))
    cerca(f.conciliacion.diferencia, bcc.total.saldoAlCorte)
  })

  it('no hay columna de servicio de la deuda; descuentos y revaluaciones sin dato (no cero)', () => {
    const fila = f.secciones[0].subsecciones[1].filas[0]
    expect(Object.keys(fila)).not.toContain('servicioDeuda')
    expect(fila.descuentos).toBeNull()
    expect(fila.revaluaciones).toBeNull()
  })

  it('trimestre en curso: corte al último cierre y marcado parcial', () => {
    const p = generarFormato02Institucional(periodoTrimestre(2026, 3))!
    expect(p.resuelto.estado).toBe('parcial')
    expect(p.corteSaldo).toBe('2026-08')
    expect(p.mesesFlujo).toHaveLength(8)
  })

  it('periodo mensual se ajusta al trimestre que lo contiene', () => {
    const p = generarFormato02Institucional(periodoMes('2025-05'))!
    expect(p.periodoAjustado).toBe(true)
    expect(p.corteSaldo).toBe('2025-06')
  })

  it('2024: sin saldo a diciembre 2023 (no se inventa)', () => {
    const p = generarFormato02Institucional(periodoTrimestre(2024, 2))!
    expect(p.consolidado.montoAnterior).toBeNull()
  })

  it('sin cortes: no se genera', () => {
    expect(generarFormato02Institucional(periodoTrimestre(2023, 4))).toBeNull()
  })

  it('apartado municipal pendiente, sin municipios inventados', () => {
    expect(f.municipal.nota).toMatch(/Pendiente de carga/)
  })
})

describe('Formato 02 · apartado municipal (C02)', () => {
  it('sin capturas validadas sigue "pendiente de carga"', () => {
    const f = generarFormato02Institucional(periodoTrimestre(2026, 3), () => null)!
    expect(f.municipal.consolidado).toBeNull()
    expect(f.municipal.nota).toMatch(/Pendiente de carga/)
  })

  it('con el escenario validado muestra el consolidado trimestral sin sumarlo al consolidado del Estado', async () => {
    const { escenarioDemostracion } = await import('../municipal/escenario')
    const { consolidadoTrimestral } = await import('../municipal/consolidado')
    const e = escenarioDemostracion()
    const sin = generarFormato02Institucional(periodoTrimestre(2026, 3))!
    const con = generarFormato02Institucional(periodoTrimestre(2026, 3), (a, q) => consolidadoTrimestral(e, a, q))!
    expect(con.municipal.consolidado!.filas.map((f) => f.municipio)).toContain('Campeche')
    expect(con.municipal.nota).toMatch(/SIMULADA/)
    expect(con.consolidado).toEqual(sin.consolidado)
  })
})
