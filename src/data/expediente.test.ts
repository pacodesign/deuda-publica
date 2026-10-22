import { describe, expect, it } from 'vitest'
import { creditoPorId } from './queries'
import { PENDIENTE, camposExpediente, disposicionesConRegistro, documentosDe, expedienteDe, type ContextoExpediente } from './expediente'
import { construirHistorialSobretasa, historialHastaCorte, sobretasaVigente, tasaVigenteEnCorte, tiieDelMes } from './tasas'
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


const CTX: ContextoExpediente = {
  corte: '2026-08',
  saldoAlCorte: 1,
  capitalAmortizadoAlCorte: 1,
  tasaAlCorte: { referencia: 7.25, sobretasa: 0.45, integrada: 7.7, vigenteDesde: '2019-03-15' },
  formatoMoneda: (v) => `$${v}`,
  formatoFecha: (iso) => iso,
  formatoTasa: (v) => `${v.toFixed(2)} %`,
}

describe('expediente integral', () => {
  const bbva = creditoPorId('bbva-806')!
  const campos = camposExpediente(bbva, CTX)

  it('cubre las secciones pedidas por Geovanni', () => {
    const secciones = new Set(campos.map((c) => c.seccion))
    expect([...secciones]).toEqual(['Identificación', 'Montos y fechas', 'Amortización', 'Tasas', 'Registros', 'Condiciones contractuales'])
    for (const id of ['acreedor', 'cuenta', 'monto-contratado', 'fecha-contratacion', 'primera-disposicion', 'vencimiento', 'tasa-vigente', 'rpu', 'fuente-pago', 'esquema']) {
      expect(campos.find((c) => c.id === id)).toBeDefined()
    }
  })

  it('lo que no tiene fuente queda pendiente (valor nulo) con lo que falta para completarlo', () => {
    const pendientes = campos.filter((c) => c.origen === 'pendiente')
    expect(pendientes.length).toBeGreaterThanOrEqual(15)
    for (const c of pendientes) {
      expect(c.valor).toBeNull()
      expect(c.trazabilidad.length).toBeGreaterThan(5)
    }
    expect(campos.find((c) => c.id === 'cuenta')!.valor).toBeNull()
    expect(PENDIENTE).toBe('Pendiente de información')
  })

  it('cada dato con valor declara su origen y trazabilidad', () => {
    for (const c of campos.filter((x) => x.valor !== null)) {
      expect(['archivo-fuente', 'prototipo', 'derivado']).toContain(c.origen)
      expect(c.trazabilidad).toBeTruthy()
    }
    expect(campos.find((c) => c.id === 'disposiciones')).toMatchObject({ origen: 'archivo-fuente' })
    expect(campos.find((c) => c.id === 'monto-contratado')!.trazabilidad).toMatch(/confirmar contra el contrato/)
  })

  it('sin corte: saldo, amortizado y tasa vigente quedan pendientes', () => {
    const c = camposExpediente(bbva, { ...CTX, corte: null, saldoAlCorte: null, capitalAmortizadoAlCorte: null, tasaAlCorte: null })
    for (const id of ['saldo', 'amortizado', 'tasa-vigente']) expect(c.find((x) => x.id === id)!.valor).toBeNull()
  })
})

describe('documentos vinculados al crédito', () => {
  it('ids únicos ligados al crédito; sin ligas inventadas', () => {
    const bx = creditoPorId('bx-537')!
    const docs = documentosDe(bx, 'Crédito BX.xlsm')
    expect(new Set(docs.map((d) => d.id)).size).toBe(docs.length)
    for (const d of docs) {
      expect(d.creditoId).toBe('bx-537')
      expect(d.id.startsWith('bx-537:')).toBe(true)
      if (d.estado === 'pendiente') expect(d.rutaInterna).toBeNull()
    }
    // un convenio por cada cambio de sobretasa, ligado a su fecha
    expect(docs.filter((d) => d.id.startsWith('bx-537:convenio-2'))).toHaveLength(1)
    // las rutas internas solo apuntan a disposiciones existentes del crédito
    const rutas = docs.filter((d) => d.rutaInterna).map((d) => d.rutaInterna)
    expect(rutas).toEqual(bx.disposiciones.map((x) => `/deuda/bx-537/${x.id}`))
    expect(docs.find((d) => d.grupo === 'Archivos de origen')).toMatchObject({ estado: 'referencia-origen', rutaInterna: null })
  })
})

describe('historial de sobretasa en el periodo', () => {
  it('oculta modificaciones posteriores al corte y reporta cuántas hay', () => {
    const bx = creditoPorId('bx-537')!
    const antes = historialHastaCorte(bx.historialSobretasa, '2025-06')
    expect(antes.versiones).toHaveLength(1)
    expect(antes.posteriores).toBe(1)
    expect(antes.vigente.sobretasa).toBe(0.55)
    const despues = historialHastaCorte(bx.historialSobretasa, '2025-07')
    expect(despues.versiones).toHaveLength(2)
    expect(despues.vigente.sobretasa).toBe(0.7)
    expect(despues.posteriores).toBe(0)
  })
})

describe('amortizado al corte concilia con el saldo', () => {
  it('BBVA a agosto 2026: dispuesto − saldo = amortizado; amortizado + saldo = dispuesto', async () => {
    const { saldoCreditoEnCorte } = await import('./generate')
    const bbva = creditoPorId('bbva-806')!
    const saldo = saldoCreditoEnCorte(bbva, '2026-08')
    const dispuesto = bbva.disposiciones.reduce((s, d) => s + d.montoDispuesto, 0)
    const c = camposExpediente(bbva, { ...CTX, saldoAlCorte: saldo, capitalAmortizadoAlCorte: dispuesto - saldo, formatoMoneda: (v) => v.toFixed(2) })
    expect(Number(c.find((x) => x.id === 'amortizado')!.valor) + Number(c.find((x) => x.id === 'saldo')!.valor)).toBeCloseTo(dispuesto, 2)
  })
})
