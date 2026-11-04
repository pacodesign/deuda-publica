import { describe, expect, it } from 'vitest'
import { logoDeBanco } from './LogoBanco'

describe('logos de bancos', () => {
  it('hay logo para los acreedores con archivo en Assets y ninguno para los demás', () => {
    for (const a of ['Banobras', 'BBVA', 'Santander', 'Banamex', 'FONREC', 'banamex ']) expect(logoDeBanco(a), a).toBeTruthy()
    for (const a of ['PROFISE', 'Banco Ejemplo', '']) expect(logoDeBanco(a), a).toBeNull()
  })
})
