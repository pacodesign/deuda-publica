import { describe, expect, it } from 'vitest'
import { FIRMANTES_INICIALES, NOMBRE_PENDIENTE, firmantesDelDocumento, notasMetodologicas } from './plantilla'

describe('plantilla institucional', () => {
  it('firmantes: solo incluidos y con cargo, en orden; sin nombre muestra pendiente', () => {
    const f = firmantesDelDocumento([
      { id: 'a', cargo: 'Tesorero(a)', nombre: '', incluir: true },
      { id: 'b', cargo: 'Director(a)', nombre: '  ', incluir: false },
      { id: 'c', cargo: '   ', nombre: 'Alguien', incluir: true },
      { id: 'd', cargo: 'Secretario(a)', nombre: 'Persona capturada por el usuario', incluir: true },
    ])
    expect(f).toEqual([
      { cargo: 'Tesorero(a)', nombre: NOMBRE_PENDIENTE },
      { cargo: 'Secretario(a)', nombre: 'Persona capturada por el usuario' },
    ])
  })

  it('los firmantes iniciales son cargos, sin nombres inventados', () => {
    expect(FIRMANTES_INICIALES.every((f) => f.nombre === '' && f.cargo)).toBe(true)
  })

  it('notas metodológicas sin repetir', () => {
    expect(notasMetodologicas(['a', 'b'], ['b ', 'c', ''])).toEqual(['a', 'b', 'c'])
  })
})
