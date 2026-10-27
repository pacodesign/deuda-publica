import { describe, expect, it } from 'vitest'
import { BLOQUES_DISPONIBLES, construirBloque, tieneGraficaBloque, variante } from './bloques'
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
    expect(q3.notas.join(' ')).toMatch(/No hay archivo incorporado/)
    expect(q3.notas.join(' ')).not.toMatch(/aún no está publicado/)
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

describe('variante circular (dona) de composición', () => {
  it('misma tabla que las barras, id con la variante y título marcado', () => {
    const p = periodoMes('2026-08')
    for (const base of ['composicion-banca', 'composicion-acreedor']) {
      const barras = construirBloque(base, p)!
      const dona = construirBloque(`${base}|dona`, p)!
      expect(dona.id).toBe(`${base}|dona`)
      expect(dona.titulo).toMatch(/gráfica circular/)
      expect(dona.tabla).toEqual(barras.tabla)
      if (base === 'composicion-acreedor') expect(dona.subtitulo).toMatch(/cada segmento es un acreedor/)
      expect(tieneGraficaBloque(dona.id)).toBe(true)
    }
    expect(variante('composicion-financiamiento|dona')).toEqual({ base: 'composicion-financiamiento|dona', circular: false })
  })

  it('segmentos concilian: % del total suma 100 y % del acreedor suma 100 dentro de cada acreedor', () => {
    const b = construirBloque('composicion-acreedor|dona', periodoMes('2026-08'))!
    const col = (h: string) => b.tabla.columnas.findIndex((c) => c.header === h)
    const acreedores = b.tabla.filas.filter((f) => f.nivel !== 1)
    expect(acreedores.reduce((s, f) => s + (f.celdas[col('% del total')] as number), 0)).toBeCloseTo(100, 6)
    expect(acreedores.reduce((s, f) => s + (f.celdas[col('Saldo (MXN)')] as number), 0)).toBeCloseTo(totalSaldoEnCorte('2026-08'), 2)
    let i = 0
    while (i < b.tabla.filas.length) {
      const hijos: number[] = []
      let j = i + 1
      while (j < b.tabla.filas.length && b.tabla.filas[j].nivel === 1) hijos.push(b.tabla.filas[j++].celdas[col('% del acreedor')] as number)
      if (hijos.length) expect(hijos.reduce((s, x) => s + x, 0)).toBeCloseTo(100, 6)
      i = j
    }
  })

  it('periodo sin corte: sin bloque', () => {
    expect(construirBloque('composicion-banca|dona', periodoMes('2026-10'))).toBeNull()
  })
})
