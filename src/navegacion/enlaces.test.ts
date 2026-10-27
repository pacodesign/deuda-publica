import { describe, expect, it } from 'vitest'
import { conPeriodo } from './enlaces'
import { RUTAS, usoPeriodoDeRuta } from './mapa'

describe('el periodo viaja con los enlaces internos', () => {
  it('agrega ?periodo= conservando los demás parámetros', () => {
    expect(conPeriodo('/deuda/bbva-806', '2025-06')).toBe('/deuda/bbva-806?periodo=2025-06')
    expect(conPeriodo('/deuda?banco=BBVA&vista=creditos', '2026-Q3')).toBe('/deuda?banco=BBVA&vista=creditos&periodo=2026-Q3')
  })
  it('no sobrescribe un periodo explícito ni toca enlaces externos', () => {
    expect(conPeriodo('/reportes/formato-02?periodo=2026-Q2', '2025-06')).toBe('/reportes/formato-02?periodo=2026-Q2')
    expect(conPeriodo('https://www.disciplinafinanciera.hacienda.gob.mx', '2025-06')).toBe('https://www.disciplinafinanciera.hacienda.gob.mx')
    expect(conPeriodo('/deuda', null)).toBe('/deuda')
  })
  it('cada ruta declara si usa el periodo compartido; las excepciones explican qué fecha usan', () => {
    expect(RUTAS.every((r) => r.periodo === 'compartido' || r.periodo.length > 20)).toBe(true)
    expect(usoPeriodoDeRuta('/deuda/bbva-806')).toBe('compartido')
    expect(usoPeriodoDeRuta('/historico')).toBe('compartido')
    expect(usoPeriodoDeRuta('/proyeccion')).toMatch(/último corte cargado/)
  })
})
