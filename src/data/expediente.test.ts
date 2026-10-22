import { describe, expect, it } from 'vitest'
import { creditoPorId } from './queries'
import { disposicionesConRegistro, expedienteDe } from './expediente'
import { construirHistorialSobretasa, sobretasaVigente, tasaVigenteEnCorte, tiieDelMes } from './tasas'
import { FICHAS_TECNICAS } from './fichasTecnicas'

describe('historial de sobretasa', () => {
  it('cierra cada versión el día anterior al siguiente cambio', () => {
    const h = construirHistorialSobretasa('2018-11-01', 0.55, [{ desde: '2025-07-01', sobretasa: 0.7, nota: 'x' }])
    expect(h).toHaveLength(2)
    expect(h[0]).toMatchObject({ desde: '2018-11-01', hasta: '2025-06-30', sobretasa: 0.55, esDemo: false })
    expect(h[1]).toMatchObject({ desde: '2025-07-01', hasta: null, sobretasa: 0.7, esDemo: true })
  })

  it('corte histórico usa la sobretasa vigente entonces, no la actual', () => {
    const bx = creditoPorId('bx-537')!
    expect(tasaVigenteEnCorte(bx, '2025-06').sobretasa).toBe(0.55)
    expect(tasaVigenteEnCorte(bx, '2025-07').sobretasa).toBe(0.7)
    expect(tasaVigenteEnCorte(bx, '2025-06').tasaIntegrada).toBeCloseTo(tiieDelMes('2025-06') + 0.55)
  })

  it('los pagos usan la sobretasa vigente en su mes', () => {
    const bx = creditoPorId('bx-537')!
    const pagos = bx.disposiciones[0].pagos
    expect(pagos.find((p) => p.fecha.startsWith('2025-06'))!.sobretasa).toBe(0.55)
    expect(pagos.find((p) => p.fecha.startsWith('2025-07'))!.sobretasa).toBe(0.7)
  })

  it('sin cambios: una sola versión y misma sobretasa en todo el horizonte', () => {
    const bbva = creditoPorId('bbva-806')!
    expect(bbva.historialSobretasa).toHaveLength(1)
    expect(sobretasaVigente(bbva.historialSobretasa, '2024-01')).toBe(0.45)
    expect(sobretasaVigente(bbva.historialSobretasa, '2026-08')).toBe(0.45)
  })
})

describe('expediente', () => {
  it('BBVA: 9 disposiciones registradas; solo 3 con datos y ninguna con importe inventado', () => {
    const reg = disposicionesConRegistro(creditoPorId('bbva-806')!)
    expect(reg.archivo).toBe('Crédito BBVA.xlsm')
    expect(reg.filas).toHaveLength(9)
    expect(reg.filas.filter((f) => f.disposicion !== null)).toHaveLength(3)
    expect(reg.filas.filter((f) => f.disposicion === null).map((f) => f.numero)).toEqual([
      'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena',
    ])
    expect(reg.difiereDelArchivo).toBe(true)
  })

  it('señala disposiciones del prototipo que no existen en el archivo fuente', () => {
    const reg = disposicionesConRegistro(creditoPorId('bx-254')!)
    expect(reg.filas.filter((f) => !f.enArchivo).map((f) => f.numero)).toEqual(['Primera', 'Segunda'])
  })

  it('crédito sin archivo registrado conserva sus disposiciones sin marcar diferencias', () => {
    const reg = disposicionesConRegistro(creditoPorId('fonrec-1')!)
    expect(reg.archivo).toBeNull()
    expect(reg.difiereDelArchivo).toBe(false)
  })

  it('datos sin fuente quedan pendientes, no inventados', () => {
    const e = expedienteDe(creditoPorId('bbva-806')!)
    expect(e.cuentaPago).toBeNull()
    expect(e.fuentePago).toBeNull()
    expect(e.fechaPrimeraDisposicion).toBe('2019-03-20')
  })
})

describe('fichas técnicas', () => {
  it('cada ficha tiene definición, fórmula, fuente, periodicidad y estado no validado', () => {
    for (const f of FICHAS_TECNICAS) {
      expect(f.definicion && f.formula && f.fuente && f.periodicidad && f.unidad).toBeTruthy()
      expect(f.estado).toMatch(/pendiente de validación/)
    }
    expect(new Set(FICHAS_TECNICAS.map((f) => f.id)).size).toBe(FICHAS_TECNICAS.length)
  })
})
