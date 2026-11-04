import { describe, expect, it } from 'vitest'
import { CATALOGO_REPORTES } from './catalogo'
import { REPORTES } from '../reportes'

describe('catálogo de reportes', () => {
  it('solo los reportes con generador tienen ruta y exportación', () => {
    for (const r of CATALOGO_REPORTES) {
      if (r.estructura === 'no-implementado') {
        expect(r.ruta, r.id).toBeUndefined()
        expect(r.exportaciones, r.id).toEqual([])
      } else {
        expect(r.ruta, r.id).toBeDefined()
        expect(r.exportaciones, r.id).toEqual(['PDF', 'Excel'])
      }
    }
    expect(REPORTES.map((r) => r.id).sort()).toEqual(['ejecutivo', 'formato-01', 'formato-02', 'operacion-mensual'])
  })

  it('cada formato institucional cita su documento de SAFIN; el ejecutivo no se presenta como oficial', () => {
    for (const r of CATALOGO_REPORTES.filter((x) => x.tipo === 'institucional')) expect(r.documentoFuente, r.id).toMatch(/Hoja/)
    const ejecutivo = CATALOGO_REPORTES.find((r) => r.id === 'ejecutivo')!
    expect(ejecutivo.documentoFuente).toBeNull()
    expect(ejecutivo.estructura).toBe('propio')
  })

  it('el Formato 01 se declara preliminar con sus faltantes, y todo lo pendiente dice qué falta', () => {
    const f01 = CATALOGO_REPORTES.find((r) => r.id === 'formato-01')!
    expect(f01.estructura).toBe('preliminar')
    expect(f01.faltantes.join(' ')).toMatch(/registro SHCP/)
    for (const r of CATALOGO_REPORTES.filter((x) => x.estructura !== 'propio')) expect(r.faltantes.length, r.id).toBeGreaterThan(0)
  })
})
