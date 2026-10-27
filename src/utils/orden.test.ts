import { describe, expect, it } from 'vitest'
import { ordenATexto, ordenDesdeTexto, ordenarFilas } from './orden'

const filas = [
  { nombre: 'Banobras', saldo: 350 },
  { nombre: 'BBVA', saldo: 226 },
  { nombre: 'Árbol', saldo: 10 },
]
const columnas = [
  { key: 'nombre', sortValue: (f: (typeof filas)[number]) => f.nombre },
  { key: 'saldo', sortValue: (f: (typeof filas)[number]) => f.saldo },
  { key: 'sinOrden' },
]

describe('orden de tablas', () => {
  it('ordena números y textos en español sin modificar el arreglo original', () => {
    expect(ordenarFilas(filas, columnas, { columnId: 'saldo', direction: 'asc' }).map((f) => f.saldo)).toEqual([10, 226, 350])
    expect(ordenarFilas(filas, columnas, { columnId: 'nombre', direction: 'asc' }).map((f) => f.nombre)).toEqual(['Árbol', 'Banobras', 'BBVA'])
    expect(filas[0].nombre).toBe('Banobras')
  })
  it('sin orden o con columna no ordenable conserva el orden', () => {
    expect(ordenarFilas(filas, columnas)).toBe(filas)
    expect(ordenarFilas(filas, columnas, { columnId: 'sinOrden', direction: 'asc' })).toBe(filas)
  })
  it('se serializa para la URL y rechaza valores inválidos', () => {
    expect(ordenATexto({ columnId: 'saldo', direction: 'desc' })).toBe('saldo:desc')
    expect(ordenDesdeTexto('saldo:desc')).toEqual({ columnId: 'saldo', direction: 'desc' })
    expect(ordenDesdeTexto('saldo:arriba')).toBeUndefined()
    expect(ordenDesdeTexto(null)).toBeUndefined()
  })
})
