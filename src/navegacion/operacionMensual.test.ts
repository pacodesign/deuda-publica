import { describe, expect, it } from 'vitest'
import { creditoPorId } from '@/data'
import {
  aniosOperativos,
  dentroDeVigencia,
  disposicionesOperativas,
  etiquetaMesOperativo,
  hrefOperacionMensual,
  mesOperativo,
  operacionRecordada,
  parseMesOperativo,
  recordarOperacion,
} from './operacionMensual'

describe('operación mensual · contexto de navegación', () => {
  it('acepta solo periodos YYYY-MM con mes 01–12', () => {
    expect(parseMesOperativo('2026-06')).toBe('2026-06')
    for (const malo of ['2026-13', '2026-00', '2026-6', '26-06', '2026-06-01', 'junio', '', null, undefined]) expect(parseMesOperativo(malo)).toBeNull()
    expect(mesOperativo(2026, 6)).toBe('2026-06')
    // Sin Date: enero no se corre a diciembre del año anterior por zona horaria.
    expect(etiquetaMesOperativo('2026-01')).toBe('Enero 2026')
  })

  it('los años del selector van de la contratación al vencimiento del crédito', () => {
    const c = creditoPorId('bx-120')!
    expect(aniosOperativos(c)).toEqual([2026, 2025, 2024, 2023, 2022, 2021])
    expect(dentroDeVigencia(c, '2021-09')).toBe(true)
    expect(dentroDeVigencia(c, '2021-08')).toBe(false)
    expect(dentroDeVigencia(c, '2026-10')).toBe(false)
  })

  it('lista las disposiciones realmente vinculadas, sin inventar las que no tienen datos', () => {
    const bbva = disposicionesOperativas(creditoPorId('bbva-806')!)
    expect(bbva.archivo).toBe('Crédito BBVA.xlsm')
    expect(bbva.filas).toHaveLength(9)
    expect(bbva.filas.filter((f) => f.disposicionId)).toHaveLength(3)
    expect(bbva.filas.find((f) => f.numero === 'Séptima')).toMatchObject({ clave: 'bbva-806-hoja-septima', disposicionId: null, fechaDisposicion: null })
    // Banamex BX 120: el archivo registra Primera y Segunda; el prototipo tiene "Única" (se señala, no se oculta).
    const bx = disposicionesOperativas(creditoPorId('bx-120')!)
    expect(bx.filas.map((f) => f.numero)).toEqual(['Primera', 'Segunda', 'Única'])
    expect(bx.difiereDelArchivo).toBe(true)
    // Crédito sin archivo fuente: solo las del prototipo, con el id del modelo.
    const fonrec = disposicionesOperativas(creditoPorId('fonrec-1')!)
    expect(fonrec.archivo).toBeNull()
    expect(fonrec.filas.every((f) => f.clave === f.disposicionId)).toBe(true)
    // Las claves incluyen el crédito: una disposición nunca coincide con otro crédito.
    expect(new Set([...bbva.filas, ...bx.filas].map((f) => f.clave)).size).toBe(bbva.filas.length + bx.filas.length)
  })

  it('enlaces y memoria del último contexto por crédito', () => {
    expect(hrefOperacionMensual('bx-120')).toBe('/deuda/bx-120/operacion-mensual')
    expect(hrefOperacionMensual('bx-120', { mes: '2026-06', disposicion: 'bx-120-d1' })).toBe('/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-d1')
    recordarOperacion('bx-120', '2026-06', 'bx-120-d1')
    expect(operacionRecordada('bx-120')).toEqual({ mes: '2026-06', disposicion: 'bx-120-d1' })
    expect(operacionRecordada('bbva-806')).toEqual({ mes: null, disposicion: null })
  })
})
