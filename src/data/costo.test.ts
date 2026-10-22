import { describe, expect, it } from 'vitest'
import { costoPorCredito, serieCosto } from './costo'
import { flujosEnMeses, totalSaldoEnCorte, creditoPorId } from './queries'
import { saldoCreditoEnCorte } from './generate'
import { tasaVigenteEnCorte, tiieDisponible } from './tasas'
import { periodoAnio, periodoTrimestre } from '@/utils/periodos'

const cerca = (a: number, b: number, tol = 0.01) => expect(Math.abs(a - b)).toBeLessThan(tol)

describe('serie de costo de la cartera', () => {
  it('trimestral: 11 trimestres (2024-T1 a 2026-T3), el último parcial', () => {
    const s = serieCosto('trimestre')
    expect(s).toHaveLength(11)
    expect(s[0].etiqueta).toBe('2024-T1')
    expect(s[s.length - 1]).toMatchObject({ etiqueta: '2026-T3', parcial: true, corteCierre: '2026-08' })
  })

  it('flujos de la serie = suma de pagos; saldo = existencia al cierre', () => {
    for (const f of serieCosto('anio')) {
      const flujos = flujosEnMeses(f.meses)
      cerca(f.capital, flujos.capital)
      cerca(f.intereses, flujos.intereses)
      expect(f.saldoCierre).toBe(totalSaldoEnCorte(f.corteCierre))
      expect(f.comisiones).toBeNull()
    }
  })

  it('sumas por crédito = cartera en el mismo periodo', () => {
    const p = periodoAnio(2025)
    const porCredito = costoPorCredito(p)
    const cartera = serieCosto('anio').find((f) => f.clave === '2025')!
    cerca(porCredito.reduce((s, c) => s + c.capital, 0), cartera.capital)
    cerca(porCredito.reduce((s, c) => s + c.intereses, 0), cartera.intereses)
  })

  it('tasa promedio ponderada por saldo de créditos variables (07 §8)', () => {
    const f = serieCosto('anio').find((x) => x.clave === '2025')!
    const variables = ['bbva-806', 'bx-537', 'bx-254', 'bx-120', 'santander-800', 'fonrec-1', 'fonrec-2', 'profise-1', 'profise-2']
      .map((id) => creditoPorId(id)!)
      .filter((c) => saldoCreditoEnCorte(c, '2025-12') > 0)
    const saldo = variables.reduce((s, c) => s + saldoCreditoEnCorte(c, '2025-12'), 0)
    const esperado = variables.reduce((s, c) => s + saldoCreditoEnCorte(c, '2025-12') * tasaVigenteEnCorte(c, '2025-12').tasaIntegrada, 0) / saldo
    cerca(f.tasaPromedioPonderada!, esperado, 1e-9)
  })

  it('tasa implícita anualizada es una estimación cercana a la contractual', () => {
    const f = serieCosto('anio').find((x) => x.clave === '2025')!
    expect(Math.abs(f.tasaImplicitaAnualizada! - f.tasaPromedioPonderada!)).toBeLessThan(1.5)
  })
})

describe('costo por crédito', () => {
  it('cambio de sobretasa a mitad de periodo: se reporta y la tasa al corte usa la nueva', () => {
    const anio = costoPorCredito(periodoAnio(2025)).find((c) => c.creditoId === 'bx-537')!
    expect(anio.cambios).toEqual([expect.objectContaining({ desde: '2025-07-01', antes: 0.55, despues: 0.7 })])
    expect(anio.sobretasa).toBe(0.7)
    const q4 = costoPorCredito(periodoTrimestre(2024, 4)).find((c) => c.creditoId === 'santander-800')!
    expect(q4.cambios[0]).toMatchObject({ antes: 0.4, despues: 0.32 })
    const q2 = costoPorCredito(periodoTrimestre(2025, 2)).find((c) => c.creditoId === 'bx-537')!
    expect(q2.cambios).toEqual([])
    expect(q2.sobretasa).toBe(0.55)
  })

  it('crédito con varias disposiciones suma todas sus disposiciones', () => {
    const bbva = costoPorCredito(periodoAnio(2025)).find((c) => c.creditoId === 'bbva-806')!
    expect(bbva.disposiciones).toBe(3)
    const credito = creditoPorId('bbva-806')!
    const esperado = credito.disposiciones.flatMap((d) => d.pagos).filter((p) => p.fecha.startsWith('2025')).reduce((s, p) => s + p.intereses, 0)
    cerca(bbva.intereses, esperado)
  })

  it('ausencia de tasa: cupón cero no aplica; crédito sin pagos sin tasa implícita', () => {
    const filas = costoPorCredito(periodoAnio(2026))
    const bcc = filas.find((c) => c.creditoId === 'banobras-cero')!
    expect(bcc).toMatchObject({ estadoTasa: 'no-aplica', tasaIntegrada: null, sobretasa: null, tasaImplicitaAnualizada: null })
    const liquidado = filas.find((c) => c.pagos === 0 && c.estadoTasa !== 'no-aplica')
    if (liquidado) expect(liquidado.tasaImplicitaAnualizada).toBeNull()
  })

  it('mes sin TIIE en la tabla: no se repite el último valor', () => {
    expect(tiieDisponible('2026-08')).toBe(true)
    expect(tiieDisponible('2026-09')).toBe(false)
    expect(tasaVigenteEnCorte(creditoPorId('bbva-806')!, '2026-09').tiieDisponible).toBe(false)
  })
})
