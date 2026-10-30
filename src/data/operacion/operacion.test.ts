import { describe, expect, it } from 'vitest'
import { creditoPorId } from '@/data'
import { disposicionesOperativas } from '@/navegacion/operacionMensual'
import { CORRESPONDENCIAS_VALIDADAS, estadoCorrespondencia } from './correspondencia'
import { CAMPOS_BANCARIOS, insumosDisposicion } from './insumos'
import { claveBorrador, descartarBorrador, guardarBorrador, leerBorrador } from './borrador'
import { estadoCapturaBancaria, resumenPreparacion } from './revision'

const fila = (creditoId: string, numero: string) => disposicionesOperativas(creditoPorId(creditoId)!).filas.find((f) => f.numero === numero)!
const insumos = (creditoId: string, numero: string, mes = '2026-06') => insumosDisposicion(creditoPorId(creditoId)!, mes, fila(creditoId, numero))
const valor = (campos: { id: string; valor: string | null }[], id: string) => campos.find((c) => c.id === id)?.valor

describe('correspondencia de disposiciones (P1)', () => {
  it('ninguna está validada: la coincidencia de nombre no basta', () => {
    expect(CORRESPONDENCIAS_VALIDADAS).toHaveLength(0)
    expect(fila('bbva-806', 'Primera').correspondencia).toBe('pendiente-validacion')
    expect(fila('bbva-806', 'Séptima').correspondencia).toBe('solo-archivo')
    expect(fila('fonrec-1', 'Única').correspondencia).toBe('solo-prototipo')
  })

  it('BX 120: Primera y Segunda solo en archivo; Única solo en demostración', () => {
    expect(['Primera', 'Segunda', 'Única'].map((n) => fila('bx-120', n).correspondencia)).toEqual(['solo-archivo', 'solo-archivo', 'solo-prototipo'])
    expect(estadoCorrespondencia('bx-120', { numero: 'Primera', enArchivo: true, disposicionId: 'bx-120-d1' })).toBe('pendiente-validacion')
  })
})

describe('precarga de insumos', () => {
  it('BX 120 Primera: datos maestros del archivo fuente con celda, nunca los de Única', () => {
    const i = insumos('bx-120', 'Primera')
    expect(i.base.find((c) => c.id === 'montoDispuesto')).toMatchObject({ valor: '107752995.08', estado: 'disponible-con-fuente', referencia: 'Crédito BX.xlsm / 120_Primera / D9' })
    expect(valor(i.base, 'registro')).toBe('P04-0814128')
    expect(i.base.find((c) => c.id === 'sobretasaNueva')?.estado).toBe('pendiente-definicion')
    const unica = creditoPorId('bx-120')!.disposiciones[0]
    expect(i.base.some((c) => c.valor === unica.montoDispuesto.toFixed(2) || c.valor === unica.fechaDisposicion)).toBe(false)
    expect(insumos('bx-120', 'Segunda').base.find((c) => c.id === 'montoDispuesto')?.valor).toBe('1720103')
  })

  it('BX 120 Única: solo datos de demostración, marcados como tales', () => {
    const base = insumos('bx-120', 'Única').base
    expect(base.find((c) => c.id === 'montoDispuesto')?.estado).toBe('demostracion')
    expect(base.some((c) => c.estado === 'disponible-con-fuente' && c.id !== 'disposicion')).toBe(false)
  })

  it('BBVA Séptima (solo en archivo, sin evidencia leída): campos pendientes sin valor', () => {
    const base = insumos('bbva-806', 'Séptima').base
    for (const id of ['montoDispuesto', 'fechaDisposicion', 'sobretasa', 'calendario']) {
      expect(base.find((c) => c.id === id)).toMatchObject({ valor: null, estado: 'pendiente-fuente' })
    }
  })

  it('variables del periodo: nada se deriva del mes ni de la TIIE ilustrativa', () => {
    for (const [c, n] of [['bx-120', 'Primera'], ['bbva-806', 'Primera'], ['fonrec-1', 'Única']] as const) {
      const periodo = insumos(c, n).periodo
      expect(periodo.every((x) => x.valor === null)).toBe(true)
      expect(periodo.find((x) => x.id === 'inicioEstado')?.motivoPendiente).toMatch(/calendario contractual/)
      expect(periodo.find((x) => x.id === 'tiieEstado')?.motivoPendiente).toMatch(/TIIE pendiente de fuente/)
    }
  })

  it('sin campos de resultados calculados (IT03)', () => {
    const ids = [...insumos('bx-120', 'Primera').base, ...insumos('bx-120', 'Primera').periodo].map((c) => c.id).concat(CAMPOS_BANCARIOS.map((c) => c.id))
    expect(ids.filter((id) => /interesesEstado|pagoTotal|diferencia|amortizacionEstado/.test(id))).toEqual([])
  })
})

describe('borrador local por crédito · mes · disposición', () => {
  it('no mezcla periodos ni disposiciones y descarta campos vacíos', () => {
    const junio = claveBorrador('bx-120', '2026-06', 'bx-120-hoja-primera')
    const julio = claveBorrador('bx-120', '2026-07', 'bx-120-hoja-primera')
    const segunda = claveBorrador('bx-120', '2026-06', 'bx-120-hoja-segunda')
    guardarBorrador(junio, { amortizacionBanco: '427902.18', interesesBanco: '' })
    expect(leerBorrador(junio)?.valores).toEqual({ amortizacionBanco: '427902.18' })
    expect(leerBorrador(julio)).toBeNull()
    expect(leerBorrador(segunda)).toBeNull()
    expect(guardarBorrador(junio, { amortizacionBanco: '' })).toBeNull()
    expect(leerBorrador(junio)).toBeNull()
    guardarBorrador(julio, { interesesBanco: 'x' })
    descartarBorrador(julio)
    expect(leerBorrador(julio)).toBeNull()
  })
})

describe('revisión de insumos', () => {
  it('cuenta disponibilidad, inválidos y nunca declara listo para cálculo con pendientes', () => {
    const r = resumenPreparacion(insumos('bx-120', 'Primera'), { amortizacionBanco: '0', interesesBanco: '482093.961', inicioBanco: '2026-06-25', finBanco: '2026-05-26' })
    expect(r.capturados).toBe(3)
    expect(r.principalesCapturados).toBe(1)
    expect(r.invalidos).toEqual(['Intereses solicitados por el banco'])
    expect(r.avisosFechas).toEqual(['El inicio del periodo del banco es posterior a su fin.'])
    expect(r.correspondenciaPendiente).toBe(true)
    expect(r.listoParaCalculo).toBe(false)
    expect(r.pendientes.map((p) => p.etiqueta)).toContain('TIIE de referencia')
  })

  it('estado de captura para el panorama', () => {
    expect(estadoCapturaBancaria(null)).toBe('Sin capturar')
    expect(estadoCapturaBancaria({ amortizacionBanco: '1' })).toBe('Borrador: 1 de 7 campos')
    expect(estadoCapturaBancaria({ amortizacionBanco: 'x' })).toBe('Con formato inválido (1)')
  })
})
