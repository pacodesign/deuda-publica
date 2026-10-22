import { describe, expect, it } from 'vitest'
import {
  composicionAcreedorConCreditos,
  composicionPorTipoFinanciamiento,
  comparativoSaldoAnioAnterior,
} from './composicion'
import { composicionPorAcreedor, composicionPorCategoria, totalSaldoEnCorte } from './queries'
import { CORTES } from './generate'

const suma = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
const cerca = (a: number, b: number, tol = 0.01) => expect(Math.abs(a - b)).toBeLessThan(tol)

describe('composición al corte', () => {
  it.each(['2024-06', '2025-12', '2026-08'])('porcentajes suman ~100 y saldos concilian con el total (%s)', (corte) => {
    const total = totalSaldoEnCorte(corte)
    for (const items of [composicionPorCategoria(corte), composicionPorAcreedor(corte), composicionPorTipoFinanciamiento(corte)]) {
      cerca(suma(items.map((i) => i.porcentaje)), 100, 0.001)
      cerca(suma(items.map((i) => i.saldo)), total)
    }
  })

  it('un acreedor con 3 créditos conserva los 3 créditos y su suma', () => {
    const banamex = composicionAcreedorConCreditos('2026-08').find((a) => a.acreedor === 'Banamex')!
    expect(banamex.creditos).toHaveLength(3)
    cerca(suma(banamex.creditos.map((c) => c.saldo)), banamex.saldo)
    cerca(suma(banamex.creditos.map((c) => c.porcentaje)), banamex.porcentaje, 0.001)
  })

  it('acreedores con créditos concilian con la composición por acreedor existente', () => {
    const conCreditos = composicionAcreedorConCreditos('2026-08')
    const plano = composicionPorAcreedor('2026-08')
    for (const a of conCreditos) cerca(a.saldo, plano.find((p) => p.clave === a.acreedor)!.saldo)
  })

  it('un crédito con saldo 0 se marca liquidado y no altera el total', () => {
    // Buscar en todo el horizonte un corte con algún crédito liquidado.
    const corte = CORTES.map((c) => c.id).find((id) =>
      composicionAcreedorConCreditos(id).some((a) => a.creditos.some((c) => c.saldo <= 0)),
    )
    expect(corte).toBeDefined()
    const items = composicionAcreedorConCreditos(corte!)
    const liquidados = items.flatMap((a) => a.creditos).filter((c) => c.liquidado)
    expect(liquidados.length).toBeGreaterThan(0)
    liquidados.forEach((c) => expect(c.porcentaje).toBe(0))
    cerca(suma(items.map((a) => a.saldo)), totalSaldoEnCorte(corte!))
  })
})

describe('comparativo vs diciembre del año anterior', () => {
  it('compara contra diciembre previo y concilia totales', () => {
    const c = comparativoSaldoAnioAnterior('2026-08')!
    expect(c.corteAnterior).toBe('2025-12')
    expect(c.total.anterior).toBe(totalSaldoEnCorte('2025-12'))
    expect(c.total.actual).toBe(totalSaldoEnCorte('2026-08'))
    cerca(c.total.diferencia, c.total.actual - c.total.anterior)
    cerca(suma(c.porAcreedor.map((f) => f.anterior)), c.total.anterior)
    cerca(suma(c.porAcreedor.map((f) => f.actual)), c.total.actual)
  })

  it('sin comparativo cuando diciembre anterior no tiene corte', () => {
    expect(comparativoSaldoAnioAnterior('2024-06')).toBeNull()
  })
})

describe('desglose dentro del acreedor (gráficas circulares)', () => {
  it.each(['2024-06', '2026-08'])('el % de cada crédito sobre su acreedor suma 100 y concilia con el % del total (%s)', (corte) => {
    for (const a of composicionAcreedorConCreditos(corte).filter((x) => x.saldo > 0)) {
      cerca(suma(a.creditos.map((c) => c.porcentajeDelAcreedor)), 100, 0.001)
      for (const c of a.creditos) cerca(c.porcentaje, (c.porcentajeDelAcreedor * a.porcentaje) / 100, 0.001)
    }
  })

  it('crédito liquidado: 0 % del acreedor', () => {
    const profise = composicionAcreedorConCreditos('2026-08').find((a) => a.acreedor === 'PROFISE')!
    expect(profise.creditos.find((c) => c.liquidado)!.porcentajeDelAcreedor).toBe(0)
  })
})
