import { describe, expect, it } from 'vitest'
import {
  SUPUESTOS_INICIALES,
  idBloqueProyeccion,
  leerIdBloqueProyeccion,
  observadoUltimosMeses,
  proyectar,
} from './proyeccion'
import { saldoCreditoEnCorte } from './generate'
import { creditoPorId } from './queries'
import { monthKey } from '@/utils/dates'

const cerca = (a: number, b: number, tol = 0.01) => expect(Math.abs(a - b)).toBeLessThan(tol)

describe('proyección de pagos (simulación)', () => {
  const base = proyectar()

  it('fechas: inicia el mes siguiente al corte base y respeta el horizonte', () => {
    expect(base.corteBase).toBe('2026-08')
    expect(base.mesInicio).toBe('2026-09')
    expect(base.porMes).toHaveLength(24)
    expect(base.porMes[0].mes).toBe('2026-09')
    expect(base.mesFin).toBe('2028-08')
  })

  it('real y proyectado no comparten meses', () => {
    const observados = new Set(observadoUltimosMeses(12).map((m) => m.mes))
    expect(base.porMes.some((m) => observados.has(m.mes))).toBe(false)
    expect(observadoUltimosMeses(12)[11].mes).toBe('2026-08')
  })

  it('hasta el vencimiento, el capital proyectado = saldo al corte, y no hay pagos después del vencimiento', () => {
    const r = proyectar({ choquePb: 0, horizonte: 'vencimiento' })
    for (const c of r.porCredito) {
      cerca(c.capital, c.saldoInicial)
      expect(c.liquidaEnHorizonte).toBe(true)
      expect(c.ultimoMesProyectado).toBe(monthKey(c.vencimiento))
    }
    cerca(r.totales.capital, r.porCredito.reduce((s, c) => s + saldoCreditoEnCorte(creditoPorId(c.creditoId)!, '2026-08'), 0))
  })

  it('las sumas por mes = sumas por crédito', () => {
    cerca(base.porMes.reduce((s, m) => s + m.capital, 0), base.totales.capital)
    cerca(base.porMes.reduce((s, m) => s + m.intereses, 0), base.totales.intereses)
  })

  it('sensibilidad: +100 pb sube intereses, no cambia capital; −100 pb los baja', () => {
    const arriba = proyectar({ choquePb: 100, horizonte: 24 })
    const abajo = proyectar({ choquePb: -100, horizonte: 24 })
    cerca(arriba.totales.capital, base.totales.capital)
    expect(arriba.totales.intereses).toBeGreaterThan(base.totales.intereses)
    expect(abajo.totales.intereses).toBeLessThan(base.totales.intereses)
    // 1 punto porcentual sobre el saldo promedio del primer mes, ~1/12 por mes
    const saldoMes1 = base.porCredito.reduce((s, c) => s + c.saldoInicial, 0)
    cerca(arriba.porMes[0].intereses - base.porMes[0].intereses, (saldoMes1 * 0.01) / 12, 1)
    expect(arriba.tiieSupuesta).toBeCloseTo(base.tiieBase + 1, 10)
  })

  it('faltantes: bono cupón cero y disposiciones sin importes quedan señalados', () => {
    const motivos = base.exclusiones.map((e) => `${e.credito}: ${e.motivo}`).join(' | ')
    expect(motivos).toMatch(/cupón cero/)
    expect(motivos).toMatch(/BBVA 806: el archivo fuente registra 6 disposición\(es\) sin importes/)
    expect(base.porCredito.find((c) => c.creditoId === 'banobras-cero')).toBeUndefined()
  })

  it('crédito liquidado al corte: no se proyecta y se informa', () => {
    const liquidados = base.exclusiones.filter((e) => /Liquidado/.test(e.motivo))
    for (const l of liquidados) expect(base.porCredito.find((c) => c.nombre === l.credito)).toBeUndefined()
  })

  it('id del bloque conserva los supuestos y rechaza valores no documentados', () => {
    const s = { choquePb: -75, horizonte: 'vencimiento' as const }
    expect(leerIdBloqueProyeccion(idBloqueProyeccion(s))).toEqual(s)
    expect(leerIdBloqueProyeccion(idBloqueProyeccion(SUPUESTOS_INICIALES))).toEqual(SUPUESTOS_INICIALES)
    expect(leerIdBloqueProyeccion('proyeccion|choque=30|h=24')).toBeNull()
    expect(leerIdBloqueProyeccion('proyeccion|choque=0|h=48')).toBeNull()
  })
})
