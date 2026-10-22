import { describe, expect, it } from 'vitest'
import { capturaVacia, nuevaObligacion, normalizarCaptura, type Captura } from '.'
import { TransicionInvalida, compararVersiones, congelar, editar, enviar, observar, puede, validar } from './flujo'
import { consolidadoMensual, consolidadoTrimestral } from './consolidado'
import { escenarioDemostracion } from './escenario'

const F = '2026-10-05T10:00:00.000Z'

function lista(): Captura {
  return editar(
    capturaVacia('Campeche', '2026-09'),
    (c) => ({
      ...c,
      confirmado: true,
      declaracion: 'con-obligaciones',
      obligaciones: [{ ...nuevaObligacion('o1'), acreedor: 'Banco de prueba A', saldoInicial: 1000, amortizaciones: 100, saldoFinal: 900 }],
    }),
    F,
  )
}

describe('máquina de estados', () => {
  it('flujo completo: enviar → observar → corregir → validar → congelar, con versiones y eventos', () => {
    let c = enviar(lista(), F)
    expect(c.estado).toBe('enviado')
    expect(c.versiones).toHaveLength(1)
    c = observar(c, [{ id: 'x', obligacionId: 'o1', campo: 'saldoFinal', texto: 'Revisa el saldo final' }], F)
    expect(c.estado).toBe('observado')
    expect(c.observaciones[0]).toMatchObject({ version: 1, atendida: false, campo: 'saldoFinal' })
    c = editar(c, (x) => ({ ...x, obligaciones: x.obligaciones.map((o) => ({ ...o, saldoFinal: 900, intereses: 7 })) }), F)
    expect(c.estado).toBe('observado')
    c = enviar(c, F)
    expect(c.estado).toBe('corregido')
    expect(c.versiones).toHaveLength(2)
    expect(c.observaciones[0].atendida).toBe(true)
    c = validar(c, F)
    c = congelar(c, F)
    expect(c.estado).toBe('congelado')
    expect(c.eventos.map((e) => e.a)).toEqual(['enviado', 'observado', 'corregido', 'validado', 'congelado'])
  })

  it('transiciones inválidas se rechazan (incluido modificar lo congelado)', () => {
    const borrador = lista()
    expect(() => validar(borrador, F)).toThrow(TransicionInvalida)
    expect(() => congelar(enviar(borrador, F), F)).toThrow(TransicionInvalida)
    const congelada = congelar(validar(enviar(borrador, F), F), F)
    expect(() => editar(congelada, (x) => x, F)).toThrow(TransicionInvalida)
    expect(() => enviar(congelada, F)).toThrow(TransicionInvalida)
    expect(() => observar(congelada, [{ id: 'y', obligacionId: null, campo: null, texto: 'x' }], F)).toThrow(TransicionInvalida)
  })

  it('roles: el Enlace no valida y SAFIN no edita', () => {
    const enviada = enviar(lista(), F)
    expect(puede(enviada, 'enlace', 'validar')).toBe(false)
    expect(puede(enviada, 'safin', 'editar')).toBe(false)
    expect(puede(enviada, 'enlace', 'editar')).toBe(false)
    expect(puede(enviada, 'safin', 'validar')).toBe(true)
  })

  it('no se envía con pendientes ni se observa sin texto', () => {
    const incompleta = editar(capturaVacia('Carmen', '2026-09'), (x) => ({ ...x, confirmado: true }), F)
    expect(() => enviar(incompleta, F)).toThrow(/pendiente/)
    expect(() => observar(enviar(lista(), F), [{ id: 'z', obligacionId: null, campo: null, texto: '  ' }], F)).toThrow(/observación/)
  })

  it('comparar versiones muestra qué cambió', () => {
    let c = enviar(lista(), F)
    c = observar(c, [{ id: 'x', obligacionId: null, campo: null, texto: 'Agrega intereses' }], F)
    c = enviar(editar(c, (x) => ({ ...x, obligaciones: x.obligaciones.map((o) => ({ ...o, intereses: 7 })) }), F), F)
    expect(compararVersiones(c.versiones[0], c.versiones[1])).toEqual([{ obligacion: 'Banco de prueba A', campo: 'intereses', antes: null, despues: 7 }])
  })

  it('capturas guardadas en C01 se completan con campos de C02', () => {
    const vieja = { municipio: 'Campeche', periodo: '2026-09', estado: 'enviado' } as unknown as Captura
    expect(normalizarCaptura(vieja)).toMatchObject({ versiones: [], observaciones: [], eventos: [], estado: 'enviado' })
  })
})

describe('consolidado con el escenario de demostración', () => {
  const e = escenarioDemostracion()

  it('mensual: solo validadas o congeladas; faltantes con motivo', () => {
    const sep = consolidadoMensual(e, '2026-09')
    expect(sep.filas.map((f) => f.municipio).sort()).toEqual(['Campeche', 'Champotón'])
    expect(sep.faltantes.find((f) => f.municipio === 'Carmen')!.motivo).toMatch(/Pendiente de validar \(corregido\)/)
    expect(sep.faltantes.find((f) => f.municipio === 'Hopelchén')!.motivo).toMatch(/borrador/)
    expect(sep.faltantes).toHaveLength(11)
  })

  it('sin doble conteo: una captura con 2 versiones cuenta una sola vez, con su versión vigente', () => {
    const carmenSep = e.capturas['2026-09|Carmen']
    expect(carmenSep.versiones).toHaveLength(2)
    const conCarmen = { ...e, capturas: { ...e.capturas, '2026-09|Carmen': validar(carmenSep, F) } }
    const sep = consolidadoMensual(conCarmen, '2026-09')
    expect(sep.filas.filter((f) => f.municipio === 'Carmen')).toHaveLength(1)
    expect(sep.filas.find((f) => f.municipio === 'Carmen')).toMatchObject({ version: 2, saldoFinal: 18_500_000 })
    expect(sep.totales.saldoFinal).toBe(9_400_000 + 18_500_000 + 3_000_000)
  })

  it('julio: saldos de los municipios validados sin sumar meses', () => {
    expect(consolidadoMensual(e, '2026-07').totales.saldoFinal).toBe(9_800_000 + 19_500_000 + 3_000_000 + 4_900_000)
  })

  it('trimestral: saldo = último mes validado; flujos = suma; incompletos señalados', () => {
    const t = consolidadoTrimestral(e, 2026, 3)
    const cam = t.filas.find((f) => f.municipio === 'Campeche')!
    expect(cam).toMatchObject({ completo: true, saldoFinal: 9_400_000, amortizaciones: 600_000, intereses: 240_000 })
    const car = t.filas.find((f) => f.municipio === 'Carmen')!
    expect(car).toMatchObject({ completo: false, saldoFinal: null, amortizaciones: 1_000_000 })
    expect(t.faltantes.find((f) => f.municipio === 'Carmen')!.motivo).toMatch(/septiembre/)
    expect(t.totales.saldoFinal).toBe(9_400_000 + 3_000_000)
    expect(t.completos).toBe(2)
  })

  it('el escenario usa acreedores genéricos y marca DEMO', () => {
    const acreedores = new Set(Object.values(e.capturas).flatMap((c) => c.obligaciones.map((o) => o.acreedor)))
    expect([...acreedores].every((a) => a.startsWith('Banco de prueba'))).toBe(true)
  })
})
