import { describe, expect, it } from 'vitest'
import {
  comparativoIndicador,
  explicacionRelativa,
  idBloqueComparativo,
  leerIdBloqueComparativo,
  mediana,
  posicionDe,
  sonComparables,
} from './comparativo'

describe('comparativo entre entidades', () => {
  const c = comparativoIndicador('2026-2T', 1)!

  it('31 entidades con dato; Tlaxcala sin dato (no cero)', () => {
    expect(c.total).toBe(31)
    expect(c.sinDato).toEqual(['Tlaxcala'])
    expect(c.puntos.find((p) => p.entidad === 'Tlaxcala')).toBeUndefined()
  })

  it('orden de menor a mayor y estable ante empates (por nombre)', () => {
    for (let i = 1; i < c.puntos.length; i++) {
      const [a, b] = [c.puntos[i - 1], c.puntos[i]]
      expect(a.valor < b.valor || (a.valor === b.valor && a.entidad.localeCompare(b.entidad, 'es') <= 0)).toBe(true)
    }
    // Guerrero e Hidalgo empatan en 8.3 % en 2T 2026
    const i = c.puntos.findIndex((p) => p.entidad === 'Guerrero')
    expect(c.puntos[i + 1].entidad).toBe('Hidalgo')
  })

  it('mediana de los valores publicados', () => {
    expect(mediana([3, 1, 2])).toBe(2)
    expect(mediana([4, 1, 2, 3])).toBe(2.5)
    expect(c.mediana).toBe(c.puntos[15].valor)
  })

  it('posición de Campeche: empates comparten lugar y menores + mayores ≤ total − 1', () => {
    const p = posicionDe(c, 'Campeche')!
    expect(p.valor).toBe(20)
    expect(p.lugar).toBe(p.menores + 1)
    expect(p.menores + p.mayores).toBeLessThanOrEqual(30)
    expect(posicionDe(c, 'Tlaxcala')).toBeNull()
  })

  it('explicación neutra, sin calificar', () => {
    const t = explicacionRelativa(c)
    expect(t).toMatch(/Campeche: 20.0 %/)
    expect(t).toMatch(/mediana nacional/)
    expect(t).not.toMatch(/mejor|peor/i)
    expect(explicacionRelativa(c, 'Tlaxcala')).toMatch(/sin dato/)
  })

  it('solo son comparables mediciones del mismo archivo', () => {
    expect(sonComparables('2026-2T', '2026-2T')).toBe(true)
    expect(sonComparables('2026-1T', '2026-2T')).toBe(false)
    expect(sonComparables('2026-3T', '2026-3T')).toBe(false)
  })

  it('trimestre sin publicar: sin comparativo', () => {
    expect(comparativoIndicador('2026-3T', 1)).toBeNull()
  })

  it('el id del bloque conserva indicador y selección, y descarta entidades desconocidas', () => {
    const id = idBloqueComparativo(3, ['Yucatán', 'Tabasco'])
    expect(leerIdBloqueComparativo(id)).toEqual({ numero: 3, entidades: ['Yucatán', 'Tabasco'] })
    expect(leerIdBloqueComparativo('sda-comparativo-ind2|Atlántida')).toEqual({ numero: 2, entidades: [] })
    expect(leerIdBloqueComparativo('composicion-banca')).toBeNull()
  })
})
