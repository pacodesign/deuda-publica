import { describe, expect, it } from 'vitest'
import { nombreArchivo } from './exportarGrafica'

describe('nombreArchivo', () => {
  it('genera nombres seguros sin acentos ni espacios', () => {
    expect(nombreArchivo('Composición por acreedor', 'Tercer trimestre 2026')).toBe('composicion-por-acreedor-tercer-trimestre-2026')
    expect(nombreArchivo('Saldo — dic vs ago', '2026-08')).toBe('saldo-dic-vs-ago-2026-08')
  })
})
