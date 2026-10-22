import { describe, expect, it } from 'vitest'
import { BLOQUES_DISPONIBLES, construirBloque } from './bloques'
import { totalSaldoEnCorte } from '../queries'
import { periodoMes, periodoTrimestre } from '@/utils/periodos'

describe('bloques reportables', () => {
  it('todos los bloques se construyen para un periodo con datos', () => {
    for (const b of BLOQUES_DISPONIBLES) expect(construirBloque(b.id, periodoTrimestre(2026, 2))).not.toBeNull()
  })

  it('el total de los bloques de composición es el saldo total al corte', () => {
    for (const id of ['composicion-banca', 'composicion-financiamiento', 'composicion-acreedor']) {
      const b = construirBloque(id, periodoMes('2026-08'))!
      expect(b.tabla.total![b.tabla.columnas.findIndex((c) => c.header === 'Saldo (MXN)')]).toBe(totalSaldoEnCorte('2026-08'))
    }
  })

  it('periodo sin corte o bloque sin datos: null', () => {
    expect(construirBloque('composicion-banca', periodoMes('2026-10'))).toBeNull()
    expect(construirBloque('comparativo-saldo-anio-anterior', periodoMes('2024-06'))).toBeNull()
    expect(construirBloque('no-existe', periodoMes('2026-08'))).toBeNull()
  })

  it('periodo parcial deja nota', () => {
    expect(construirBloque('resumen-periodo', periodoTrimestre(2026, 3))!.notas.join(' ')).toMatch(/Periodo parcial/)
  })
})
