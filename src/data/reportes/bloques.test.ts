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

describe('bloque Sistema de Alertas', () => {
  it('usa la última medición publicada y marca el uso de una medición anterior', () => {
    const b = construirBloque('sda-indicadores', periodoMes('2026-08'))!
    expect(b.titulo).toMatch(/2T 2026/)
    expect(b.tabla.filas[0].celdas[1]).toBe(20)
    const q3 = construirBloque('sda-indicadores', periodoTrimestre(2026, 3))!
    expect(q3.notas.join(' ')).toMatch(/aún no está publicado/)
  })

  it('sin medición publicada antes del periodo: null', () => {
    expect(construirBloque('sda-indicadores', periodoMes('2025-06'))).toBeNull()
  })
})

describe('bloque comparativo estatal', () => {
  it('31 entidades ordenadas, Tlaxcala sin dato y mediana como total', () => {
    const b = construirBloque('sda-comparativo-ind1|Yucatán|Tabasco', periodoTrimestre(2026, 2))!
    expect(b.tabla.filas).toHaveLength(32)
    expect(b.tabla.filas[31].celdas).toEqual(['—', 'Tlaxcala', null, 'No medida', ''])
    expect(b.tabla.filas.find((f) => f.celdas[1] === 'Campeche')!.celdas[4]).toBe('Entidad propia')
    expect(b.tabla.filas.find((f) => f.celdas[1] === 'Yucatán')!.celdas[4]).toBe('Comparada')
    expect(b.tabla.total![1]).toMatch(/Mediana nacional/)
    expect(b.notas.join(' ')).not.toMatch(/mejor|peor/i)
  })
})

describe('bloques de costo financiero', () => {
  it('cartera trimestral hasta el periodo; fila final suma solo flujos', () => {
    const b = construirBloque('costo-cartera-trimestre', periodoTrimestre(2025, 4))!
    expect(b.tabla.filas).toHaveLength(8)
    expect(b.tabla.total![4]).toBe('—')
    expect(b.tabla.filas[0].celdas[3]).toBeNull() // comisiones sin dato
  })

  it('por crédito: cupón cero "No aplica" y cambios listados', () => {
    const b = construirBloque('costo-creditos', periodoTrimestre(2024, 4))!
    const bcc = b.tabla.filas.find((f) => String(f.celdas[0]).includes('cupón'))!
    expect(bcc.celdas[8]).toBe('No aplica')
    const san = b.tabla.filas.find((f) => f.celdas[0] === 'Santander 800')!
    expect(String(san.celdas[10])).toMatch(/0.40 → 0.32/)
  })
})
