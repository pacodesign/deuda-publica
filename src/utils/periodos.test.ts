import { describe, expect, it } from 'vitest'
import {
  cierreAnioAnterior,
  convertirPeriodo,
  etiquetaPeriodo,
  mesesAnioAnterior,
  parsePeriodo,
  periodoAnio,
  periodoMes,
  periodoRango,
  periodoTrimestre,
  resolverPeriodo,
  serializarPeriodo,
  validarPeriodo,
} from './periodos'

const DISP = { primero: '2024-01', ultimo: '2026-08' }

describe('resolverPeriodo', () => {
  it('Q3 completo: flujos jul+ago+sep y saldo a septiembre', () => {
    const r = resolverPeriodo(periodoTrimestre(2025, 3), DISP)
    expect(r.estado).toBe('completo')
    expect(r.mesesFlujo).toEqual(['2025-07', '2025-08', '2025-09'])
    expect(r.corteSaldo).toBe('2025-09')
    expect(r.saldoEsCierreDelPeriodo).toBe(true)
  })

  it('Q3 sin cierre de septiembre: parcial, nunca sugiere saldo de septiembre', () => {
    const r = resolverPeriodo(periodoTrimestre(2026, 3), DISP)
    expect(r.estado).toBe('parcial')
    expect(r.mesesFlujo).toEqual(['2026-07', '2026-08'])
    expect(r.mesesFaltantes).toEqual(['2026-09'])
    expect(r.corteSaldo).toBe('2026-08')
    expect(r.saldoEsCierreDelPeriodo).toBe(false)
  })

  it('año parcial: enero al último cierre', () => {
    const r = resolverPeriodo(periodoAnio(2026), DISP)
    expect(r.estado).toBe('parcial')
    expect(r.mesesFlujo[0]).toBe('2026-01')
    expect(r.mesesFlujo[r.mesesFlujo.length - 1]).toBe('2026-08')
    expect(r.mesesFlujo).toHaveLength(8)
    expect(r.corteSaldo).toBe('2026-08')
  })

  it('rango que empieza antes del inicio de datos queda parcial', () => {
    const r = resolverPeriodo(periodoRango('2023-11', '2024-02'), DISP)
    expect(r.estado).toBe('parcial')
    expect(r.mesesFlujo).toEqual(['2024-01', '2024-02'])
    expect(r.mesesFaltantes).toEqual(['2023-11', '2023-12'])
  })

  it('periodo sin cortes: no disponible y sin saldo', () => {
    for (const p of [periodoAnio(2023), periodoTrimestre(2026, 4), periodoMes('2026-09')]) {
      const r = resolverPeriodo(p, DISP)
      expect(r.estado).toBe('no-disponible')
      expect(r.mesesFlujo).toEqual([])
      expect(r.corteSaldo).toBeNull()
    }
  })

  it('periodo inválido: no disponible', () => {
    const r = resolverPeriodo(periodoRango('2026-05', '2026-02'), DISP)
    expect(r.estado).toBe('no-disponible')
    expect(r.corteSaldo).toBeNull()
  })
})

describe('validación y serialización', () => {
  it('rechaza fechas inválidas y rangos invertidos', () => {
    expect(validarPeriodo(periodoRango('2026-13', '2026-12'))).not.toBeNull()
    expect(validarPeriodo(periodoRango('2026-05', '2026-02'))).not.toBeNull()
    expect(validarPeriodo(periodoRango('2026-02', '2026-05'))).toBeNull()
  })

  it('parsePeriodo ignora textos inválidos', () => {
    for (const t of [null, '', 'abc', '2026-00', '2026-Q5', '2026-05_2026-02', '2026-1']) {
      expect(parsePeriodo(t)).toBeNull()
    }
  })

  it('ida y vuelta por la URL', () => {
    for (const p of [periodoMes('2026-08'), periodoTrimestre(2026, 3), periodoAnio(2025), periodoRango('2025-03', '2026-02')]) {
      expect(parsePeriodo(serializarPeriodo(p))).toEqual(p)
    }
  })

  it('etiquetas legibles', () => {
    expect(etiquetaPeriodo(periodoTrimestre(2026, 3))).toBe('Tercer trimestre 2026')
    expect(etiquetaPeriodo(periodoAnio(2025))).toBe('Año 2025')
  })
})

describe('comparación y conversión', () => {
  it('compara contra los mismos meses del año anterior y diciembre previo', () => {
    expect(mesesAnioAnterior(['2026-07', '2026-08'])).toEqual(['2025-07', '2025-08'])
    expect(cierreAnioAnterior('2026-08')).toBe('2025-12')
  })

  it('al cambiar de tipo usa el mes final acotado a los cortes disponibles', () => {
    expect(convertirPeriodo(periodoTrimestre(2026, 3), 'mes', DISP)).toEqual(periodoMes('2026-08'))
    expect(convertirPeriodo(periodoMes('2025-05'), 'trimestre', DISP)).toEqual(periodoTrimestre(2025, 2))
    expect(convertirPeriodo(periodoMes('2025-05'), 'rango', DISP)).toEqual(periodoRango('2025-05', '2025-05'))
  })
})
