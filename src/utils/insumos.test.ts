import { describe, expect, it } from 'vitest'
import { etiquetaFecha, formatearImporte, validarFecha, validarImporte } from './insumos'

describe('validación de importes MXN (texto, sin redondeo)', () => {
  it.each([
    ['0', '0'],
    ['0.01', '0.01'],
    ['100.50', '100.50'],
    ['1,234,567.5', '1234567.5'],
    ['007', '7'],
  ])('%s es válido → %s', (t, n) => expect(validarImporte(t)).toEqual({ estado: 'valido', normalizado: n }))

  it('vacío no es cero', () => {
    expect(validarImporte('')).toEqual({ estado: 'vacio' })
    expect(validarImporte('   ')).toEqual({ estado: 'vacio' })
  })

  it.each(['abc', '12a', '1.2.3', '100.', '1,23', '$100', '1e5'])('rechaza texto inválido: %s', (t) => expect(validarImporte(t).estado).toBe('invalido'))

  it('rechaza más de dos decimales sin redondear y negativos sin regla', () => {
    const r = validarImporte('482093.961')
    expect(r.estado).toBe('invalido')
    expect(r.estado === 'invalido' && r.error).toMatch(/no se redondea/)
    expect(validarImporte('-1').estado).toBe('invalido')
  })

  it('formatea agrupando y completando ceros, nunca redondea', () => {
    expect(formatearImporte('1234567.5')).toBe('$1,234,567.50')
    expect(formatearImporte('0')).toBe('$0.00')
    expect(formatearImporte('107752995.08')).toBe('$107,752,995.08')
  })
})

describe('validación de fechas (sin Date)', () => {
  it('acepta fechas existentes, incluidos bisiestos', () => {
    expect(validarFecha('2026-06-25')).toEqual({ estado: 'valido', normalizado: '2026-06-25' })
    expect(validarFecha('2028-02-29').estado).toBe('valido')
  })
  it.each(['2026-02-29', '2026-04-31', '2026-13-01', '25/06/2026', '2026-6-25'])('rechaza %s', (t) => expect(validarFecha(t).estado).toBe('invalido'))
  it('etiqueta en español sin corrimiento de zona horaria', () => {
    expect(etiquetaFecha('2026-01-01')).toBe('1 de enero de 2026')
    expect(etiquetaFecha('2026-05-26')).toBe('26 de mayo de 2026')
  })
})
