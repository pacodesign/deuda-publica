import { describe, expect, it } from 'vitest'
import {
  MUNICIPIOS_CAMPECHE,
  capturaVacia,
  conciliar,
  crearAlmacen,
  nuevaObligacion,
  resumirCaptura,
  textoInvitacion,
  validarCaptura,
  validarObligacion,
  type Captura,
  type Obligacion,
} from '.'

const obligacion = (cambios: Partial<Obligacion> = {}): Obligacion => ({
  ...nuevaObligacion('o1'),
  acreedor: 'Banco de prueba',
  saldoInicial: 1000,
  disposiciones: 0,
  amortizaciones: 100,
  intereses: 8,
  comisiones: 0,
  saldoFinal: 900,
  ...cambios,
})

const captura = (cambios: Partial<Captura> = {}): Captura => ({
  ...capturaVacia('Campeche', '2026-09'),
  confirmado: true,
  declaracion: 'con-obligaciones',
  obligaciones: [obligacion()],
  ...cambios,
})

function memoria() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}

describe('catálogo', () => {
  it('13 municipios, sin duplicados', () => {
    expect(MUNICIPIOS_CAMPECHE).toHaveLength(13)
    expect(new Set(MUNICIPIOS_CAMPECHE).size).toBe(13)
  })
})

describe('conciliación orientativa', () => {
  it('cuadra: saldo final = inicial + disposiciones − amortizaciones; intereses no cambian el saldo', () => {
    expect(conciliar(obligacion())).toEqual({ esperado: 900, diferencia: 0, requiereExplicacion: false })
    expect(conciliar(obligacion({ intereses: 5000 })).diferencia).toBe(0)
  })

  it('diferencia dentro de la tolerancia ($1) no pide explicación; mayor sí', () => {
    expect(conciliar(obligacion({ saldoFinal: 900.6 })).requiereExplicacion).toBe(false)
    expect(conciliar(obligacion({ saldoFinal: 950 }))).toMatchObject({ diferencia: 50, requiereExplicacion: true })
  })

  it('sin saldos no concilia', () => {
    expect(conciliar(obligacion({ saldoFinal: null })).esperado).toBeNull()
  })
})

describe('validaciones', () => {
  it('captura completa y cuadrada: sin errores', () => {
    expect(validarCaptura(captura())).toEqual([])
  })

  it('obligatorios mínimos: acreedor, saldo inicial y saldo final', () => {
    const campos = validarObligacion(obligacion({ acreedor: ' ', saldoInicial: null, saldoFinal: null }), '2026-09', 'con-obligaciones').map((e) => e.campo)
    expect(campos).toEqual(expect.arrayContaining(['acreedor', 'saldoInicial', 'saldoFinal']))
    // el resto es opcional
    expect(validarObligacion(obligacion({ identificador: '', claveRpu: '', intereses: null, comisiones: null }), '2026-09', 'con-obligaciones')).toEqual([])
  })

  it('montos negativos y fechas fuera del periodo', () => {
    const e = validarObligacion(obligacion({ amortizaciones: -1, saldoFinal: 1001, fechaMovimiento: '2026-08-31' }), '2026-09', 'con-obligaciones')
    expect(e.map((x) => x.campo)).toEqual(expect.arrayContaining(['amortizaciones', 'fechaMovimiento']))
  })

  it('diferencia sin explicar es error; explicada ya no impide enviar', () => {
    const o = obligacion({ saldoFinal: 950 })
    expect(validarObligacion(o, '2026-09', 'con-obligaciones').map((e) => e.campo)).toContain('explicacionDiferencia')
    expect(validarObligacion({ ...o, explicacionDiferencia: 'Ajuste por reestructura' }, '2026-09', 'con-obligaciones')).toEqual([])
  })

  it('declaraciones excluyentes', () => {
    expect(validarCaptura(captura({ declaracion: 'sin-deuda' })).map((e) => e.campo)).toContain('declaracion')
    expect(validarCaptura(captura({ declaracion: 'sin-deuda', obligaciones: [] }))).toEqual([])
    expect(validarCaptura(captura({ obligaciones: [] })).map((e) => e.campo)).toContain('obligaciones')
    const sinMov = captura({ declaracion: 'sin-movimientos' })
    expect(validarCaptura(sinMov).map((e) => e.campo)).toContain('movimientos')
    const sinMovOk = captura({ declaracion: 'sin-movimientos', obligaciones: [obligacion({ amortizaciones: 0, intereses: null, saldoFinal: 1000 })] })
    expect(validarCaptura(sinMovOk)).toEqual([])
  })

  it('pide confirmar municipio y periodo y elegir declaración', () => {
    const campos = validarCaptura({ ...capturaVacia('Carmen', '2026-09') }).map((e) => e.campo)
    expect(campos).toEqual(expect.arrayContaining(['confirmado', 'declaracion']))
  })
})

describe('resumen de varias obligaciones', () => {
  it('suma saldos y flujos del mes; "sin deuda" resume en cero', () => {
    const c = captura({ obligaciones: [obligacion(), obligacion({ id: 'o2', saldoInicial: 500, amortizaciones: 50, saldoFinal: 460 })] })
    expect(resumirCaptura(c)).toMatchObject({ obligaciones: 2, saldoInicial: 1500, amortizaciones: 150, saldoFinal: 1360, conDiferencia: 1 })
    expect(resumirCaptura(captura({ declaracion: 'sin-deuda' })).saldoFinal).toBe(0)
  })
})

describe('invitación', () => {
  it('nombra al Enlace municipal y el periodo; no afirma un envío', () => {
    const t = textoInvitacion('Hopelchén', 'septiembre de 2026', '#/municipal')
    expect(t).toMatch(/Enlace municipal de Hopelchén/)
    expect(t).not.toMatch(/Dirección de Deuda|enviad/i)
  })
})

describe('guardado local (borrador)', () => {
  it('guarda y retoma', () => {
    const a = crearAlmacen(memoria())
    const estado = { periodos: ['2026-09'], capturas: { '2026-09|Campeche': captura() } }
    expect(a.guardar(estado)).toBe(true)
    expect(a.cargar()).toEqual(estado)
  })

  it('si el navegador bloquea el almacenamiento, trabaja en memoria sin fallar', () => {
    const roto = { getItem: () => { throw new Error('bloqueado') }, setItem: () => { throw new Error('bloqueado') }, removeItem: () => {} }
    const a = crearAlmacen(roto)
    expect(a.disponible).toBe(false)
    expect(a.guardar({ periodos: [], capturas: {} })).toBe(false)
    expect(a.cargar()).toEqual({ periodos: [], capturas: {} })
  })

  it('datos corruptos se ignoran', () => {
    const m = memoria()
    m.setItem('deuda-proto:municipal:v1', '{no es json')
    expect(crearAlmacen(m).cargar()).toEqual({ periodos: [], capturas: {} })
  })
})
