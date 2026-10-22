import { describe, expect, it } from 'vitest'
import {
  ENTIDAD_PROPIA,
  PERIODOS_SDA,
  PERIODOS_SDA_CONSULTA,
  estaPublicado,
  medicionPublicada,
  medicionesPublicadas,
  periodoAnteriorSda,
  periodoSdaParaCorte,
  reproducirCampeche,
  diferenciasIldEntreArchivos,
} from '.'

describe('mediciones publicadas por SHCP', () => {
  it('Campeche 1T y 2T 2026 tal como los publica SHCP', () => {
    expect(medicionPublicada(ENTIDAD_PROPIA, '2026-2T')).toMatchObject({ ind1: 20, ind2: 2.7, ind3: -29.6, resultadoCodigo: 1 })
    expect(medicionPublicada(ENTIDAD_PROPIA, '2026-1T')).toMatchObject({ ind1: 18.8, ind2: 2.5, ind3: -26.9 })
  })

  it('31 entidades por medición; Tlaxcala no se mide (sin dato, no cero)', () => {
    for (const p of PERIODOS_SDA) {
      expect(medicionesPublicadas(p)).toHaveLength(31)
      expect(medicionPublicada('Tlaxcala', p)).toBeNull()
    }
  })

  it('trimestre no publicado: sin medición ni recálculo', () => {
    const siguiente = PERIODOS_SDA_CONSULTA[PERIODOS_SDA_CONSULTA.length - 1]
    expect(siguiente).toBe('2026-3T')
    expect(estaPublicado(siguiente)).toBe(false)
    expect(medicionPublicada(ENTIDAD_PROPIA, siguiente)).toBeNull()
    expect(reproducirCampeche(siguiente)).toBeNull()
  })

  it('periodo comparable: el anterior de 2T es 1T; 1T no tiene anterior cargado', () => {
    expect(periodoAnteriorSda('2026-2T')).toBe('2026-1T')
    expect(periodoAnteriorSda('2026-1T')).toBeNull()
  })

  it('corte del prototipo → última medición publicada', () => {
    expect(periodoSdaParaCorte('2026-08')).toBe('2026-2T')
    expect(periodoSdaParaCorte('2026-06')).toBe('2026-2T')
    expect(periodoSdaParaCorte('2026-03')).toBe('2026-1T')
    expect(periodoSdaParaCorte('2025-12')).toBeNull()
  })
})

describe('recálculo propio con variables publicadas', () => {
  it('2T 2026: indicadores 1 y 2 se reproducen al redondear a un decimal', () => {
    const r = reproducirCampeche('2026-2T')!
    expect(r[0].reproducido).toBe(true)
    expect(r[1].reproducido).toBe(true)
    expect(Math.abs(r[0].diferenciaPp!)).toBeLessThan(0.05)
  })

  it('1T 2026: indicadores 1 y 2 no se reproducen con el mismo método; se reporta la diferencia', () => {
    const r = reproducirCampeche('2026-1T')!
    expect(r[0].reproducido).toBe(false)
    expect(r[0].diferenciaPp).toBeCloseTo(r[0].propio - r[0].publicado!, 2)
  })

  it('detecta trimestres con ILD distinto entre archivos de SHCP', () => {
    const d = diferenciasIldEntreArchivos()
    expect(d.length).toBeGreaterThan(0)
    expect(d.find((x) => x.trimestre === '2025-3T')).toBeDefined()
  })

  it('2T 2026: el indicador 3 no se reproduce y se reporta la diferencia (no se ajusta)', () => {
    const r = reproducirCampeche('2026-2T')![2]
    expect(r.reproducido).toBe(false)
    expect(r.publicado).toBe(-29.6)
    expect(r.propio).toBeCloseTo(-32.73, 1)
  })

  it('numerador y denominador explican el valor propio', () => {
    for (const r of reproducirCampeche('2026-2T')!) {
      const num = r.numerador.reduce((s, m) => s + m.valor, 0)
      const den = r.denominador.reduce((s, m) => s + m.valor, 0)
      expect((num / den) * 100).toBeCloseTo(r.propio, 6)
    }
  })
})
