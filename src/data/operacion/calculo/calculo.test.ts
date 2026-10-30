import { describe, expect, it } from 'vitest'
import { creditoPorId } from '@/data'
import { TIIE_MENSUAL } from '@/data/seed'
import { disposicionesOperativas } from '@/navegacion/operacionMensual'
import { insumosDisposicion } from '../insumos'
import { CORRESPONDENCIAS_VALIDADAS } from '../correspondencia'
import { mapeoEvidencia, SIN_MAPEO } from '../evidencias'
import { aTexto, decimal, redondearExcel } from './decimal'
import { contarDias } from './dias'
import { CASOS_DOCUMENTALES, casosDocumentalesDe } from './documental'
import { ID_BX120_DOCUMENTAL, identidadDeCredito } from './identidades'
import { calcularIntereses, compararIntereses, consolidar, resultadoVigente, type FilaConsolidado } from './motor'
import { contextoDocumental, evaluarOperacion } from './contexto'
import { reglaPara } from './reglas'
import { resolverSobretasa, resolverTiie } from './tasas'
import type { ContextoCalculo, InsumoBancario, InsumoFinanciero, ResultadoCalculo } from './tipos'

const primera = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Primera')!
const segunda = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Segunda')!
const ctxPrimera = () => contextoDocumental(primera, 'bx-120')
const calculado = (r: ResultadoCalculo) => {
  if (r.estado !== 'calculado') throw new Error(`No calculado: ${r.estado}`)
  return r
}
const bancoPrueba = (valor: string, estadoFuente: InsumoFinanciero['estadoFuente'] = 'documental'): InsumoBancario => ({
  id: 'interesesBanco',
  etiqueta: 'Intereses del banco',
  valor,
  unidad: 'MXN',
  concepto: 'intereses-ordinarios',
  contexto: { ...primera.contexto },
  fuente: 'prueba',
  referencia: null,
  estadoFuente,
})

describe('1 · reproducción de intereses (Crédito BX.xlsm / 120_Primera / fila 158)', () => {
  it('reproduce O158 al centavo desde los insumos documentados', () => {
    const r = calculado(calcularIntereses(ctxPrimera()))
    expect(r.valor).toBe('482095.74')
    expect(r.valor).toBe(primera.esperado.interesesEstado.valor)
  })

  it('convierte porcentajes y puntos porcentuales a proporción (0.45 pp ≠ 45 %)', () => {
    const r = calculado(calcularIntereses(ctxPrimera()))
    const paso = (e: string) => r.pasos.find((p) => p.etiqueta === e)!
    expect(paso('Tasa integrada').valor).toBe('7.2461 %')
    expect(paso('Tasa integrada').detalle).toMatch(/^0\.072461 /)
    expect(paso('Sobretasa').detalle).toMatch(/^0\.0045 /)
    expect(paso('Días').valor).toBe('31')
    expect(paso('Base').valor).toBe('360')
  })

  it('días: la convención de la fila (H − (G − 1)) da 31, igual que I158; H − G daría 30', () => {
    expect(contarDias('2026-05-26', '2026-06-25', 'fin-menos-inicio-mas-uno')).toBe(31)
    expect(contarDias('2026-05-26', '2026-06-25', 'fin-menos-inicio')).toBe(30)
    expect(contarDias('2028-02-28', '2028-03-01', 'fin-menos-inicio')).toBe(2)
  })

  it('segunda disposición: reproduce O155 = 7,715.97 con sus propios insumos de la fila 155', () => {
    const r = calculado(calcularIntereses(contextoDocumental(segunda, 'bx-120')))
    expect(segunda.estado.saldoInicial.referencia).toBe('Crédito BX.xlsm / 120_Segunda / M155')
    expect(r.valor).toBe('7715.97')
  })

  it('la regla solo aplica en su alcance documentado', () => {
    expect(reglaPara(ID_BX120_DOCUMENTAL, '120_Primera', 158)).not.toBeNull()
    expect(reglaPara(ID_BX120_DOCUMENTAL, '120_Primera', 157)).toBeNull()
    expect(reglaPara(ID_BX120_DOCUMENTAL, '537_Primera', 158)).toBeNull()
    expect(reglaPara(null, '120_Primera', 158)).toBeNull()
  })
})

describe('2–4 · comparación Estado − Banco', () => {
  it('2 · diferencia positiva: 482,095.74 − 482,093.96 = +1.78', () => {
    const c = compararIntereses(calcularIntereses(ctxPrimera()), primera.banco.intereses)
    expect(c).toMatchObject({ estado: 'disponible', diferencia: '1.78', signo: 'positiva' })
    expect(c.lectura).toMatch(/mayores/)
    expect(c.diferencia).toBe(primera.esperado.diferenciaIntereses.valor)
  })

  it('3 · igualdad: 7,715.97 vs 7,715.97 = 0.00 sin afirmar conciliación', () => {
    const c = compararIntereses(calcularIntereses(contextoDocumental(segunda, 'bx-120')), segunda.banco.intereses)
    expect(c).toMatchObject({ diferencia: '0.00', signo: 'cero' })
    expect(c.lectura).toMatch(/No implica/)
    expect(c.lectura).not.toMatch(/concilia/i)
  })

  it('4 · diferencia negativa con valores controlados', () => {
    const c = compararIntereses(calcularIntereses(ctxPrimera()), bancoPrueba('482096.00'))
    expect(c).toMatchObject({ diferencia: '-0.26', signo: 'negativa' })
  })

  it('no compara con importes inválidos, de demostración o de otra naturaleza', () => {
    const r = calcularIntereses(ctxPrimera())
    expect(compararIntereses(r, bancoPrueba('1,2x')).estado).toBe('banco-invalido')
    expect(compararIntereses(r, bancoPrueba('-5')).estado).toBe('banco-invalido')
    expect(compararIntereses(r, bancoPrueba('100', 'demostracion')).estado).toBe('incompatible')
    // IT04 D-01: captura hecha dentro del mismo contexto documental es comparable (queda marcada como captura local).
    expect(compararIntereses(r, bancoPrueba('100', 'captura-local')).estado).toBe('disponible')
    // Captura con contexto de operación del prototipo: incompatible.
    expect(compararIntereses(r, { ...bancoPrueba('100', 'captura-local'), contexto: { ...primera.contexto, naturaleza: 'operacion', creditoId: 'bx-120' } }).estado).toBe('incompatible')
    expect(compararIntereses(r, null).estado).toBe('pendiente-banco')
    expect(compararIntereses(null, bancoPrueba('1')).estado).toBe('sin-resultado-propio')
  })
})

describe('5 · redondeo Excel ROUND (mitad lejos de cero), sin punto flotante', () => {
  it.each([
    ['0.005', '0.01'],
    ['0.004999', '0.00'],
    ['2.675', '2.68'], // en binario 2.675 < 2.675 y Math.round fallaría; Excel muestra 2.68
    ['-0.005', '-0.01'],
    ['1.0049999999', '1.00'],
    ['482095.739885753944', '482095.74'],
  ])('ROUND(%s, 2) = %s', (x, esperado) => expect(aTexto(redondearExcel(decimal(x), 2), 2)).toBe(esperado))

  it('suma exacta de decimales (0.1 + 0.2 = 0.30)', () => {
    const c = consolidar([
      fila('a', '0.10'),
      fila('b', '0.20'),
    ])
    expect(c.intereses?.estado).toBe('0.30')
  })
})

describe('6–8 · bloqueos', () => {
  it('6 · sin TIIE verificable no calcula; la serie ilustrativa no se acepta', () => {
    const ctx: ContextoCalculo = { ...ctxPrimera(), tiie: { ...ctxPrimera().tiie, valor: null, estadoFuente: 'pendiente' } }
    const r = calcularIntereses(ctx)
    expect(r.estado).toBe('bloqueado')
    expect(r.estado === 'bloqueado' && r.requisitos.find((x) => x.id === 'tiie')?.cumplido).toBe(false)
    expect(TIIE_MENSUAL['2026-06']).toBeDefined()
    expect(resolverTiie('2026-06-15').estado).toBe('demostrativa-no-permitida')
    expect(resolverTiie(null).estado).toBe('fecha-no-disponible')
    expect(resolverTiie('2026-05-25', 'captura-local').estado).toBe('fuente-no-validada')
    expect(resolverTiie('2031-01-15').estado).toBe('pendiente')
    const demo: ContextoCalculo = { ...ctxPrimera(), tiie: { ...ctxPrimera().tiie, estadoFuente: 'demostracion' } }
    expect(calcularIntereses(demo).estado).toBe('bloqueado')
  })

  it('6b · sobretasa solo en la fila que la usa; sin vigencia universal', () => {
    expect(resolverSobretasa(ID_BX120_DOCUMENTAL, '120_Primera', 158).estado).toBe('encontrada')
    expect(resolverSobretasa(ID_BX120_DOCUMENTAL, '120_Primera', 100).estado).toBe('pendiente')
  })

  it('7 · sin saldo de referencia no calcula', () => {
    const ctx: ContextoCalculo = { ...ctxPrimera(), saldoInicial: { ...ctxPrimera().saldoInicial, valor: null, estadoFuente: 'pendiente' } }
    expect(calcularIntereses(ctx).estado).toBe('bloqueado')
  })

  it('días contradictorios con la fuente bloquean el cálculo', () => {
    const ctx: ContextoCalculo = { ...ctxPrimera(), diasFuente: { ...primera.estado.dias, valor: '30' } }
    const r = calcularIntereses(ctx)
    expect(r.estado === 'bloqueado' && r.requisitos.some((x) => x.id === 'dias-contradiccion')).toBe(true)
  })

  it('8 · operación del prototipo con correspondencia pendiente: bloqueada con motivos, sin importe', () => {
    expect(CORRESPONDENCIAS_VALIDADAS).toHaveLength(0)
    const credito = creditoPorId('bx-120')!
    const f = disposicionesOperativas(credito).filas.find((x) => x.numero === 'Primera')!
    const ev = evaluarOperacion(insumosDisposicion(credito, '2026-06', f), { interesesBanco: '482093.96', amortizacionBanco: '427902.18' })
    expect(ev.calculabilidad).toEqual({ intereses: 'bloqueado', capital: 'pendiente-regla-contractual' })
    expect(ev.resultado.estado).toBe('bloqueado')
    expect(ev.bloqueos.map((b) => b.id)).toEqual(expect.arrayContaining(['identidad-credito', 'correspondencia', 'regla', 'saldo', 'fechas', 'tiie', 'sobretasa']))
    expect(ev.comparabilidad).toBe('sin-resultado-propio')
    expect(ev.preparacion).toBe('con-datos')
    expect(ev.revisionInstitucional).toBe('no-disponible')
    expect(identidadDeCredito('bx-120')?.creditoPrototipo?.correspondencia).toBe('no-confirmada')
  })

  it('campos bancarios completos no habilitan el cálculo propio; inválidos se reportan en integridad', () => {
    const credito = creditoPorId('bbva-806')!
    const f = disposicionesOperativas(credito).filas[0]
    const ev = evaluarOperacion(insumosDisposicion(credito, '2026-06', f), { interesesBanco: '10.555', amortizacionBanco: '5' })
    expect(ev.integridad).toEqual({ estado: 'con-errores', invalidos: ['Intereses solicitados por el banco'] })
    expect(ev.calculabilidad.intereses).toBe('bloqueado')
  })
})

describe('9 · demostración y caso documental no se mezclan', () => {
  it('el caso documental usa solo insumos documentales del archivo; ninguno del seed', () => {
    const r = calculado(calcularIntereses(ctxPrimera()))
    expect(r.insumos.every((i) => i.estadoFuente === 'documental')).toBe(true)
    expect(r.insumos.every((i) => i.referencia?.startsWith('Crédito BX.xlsm'))).toBe(true)
    const unica = creditoPorId('bx-120')!.disposiciones[0]
    expect(r.insumos.some((i) => i.valor === String(unica.montoDispuesto))).toBe(false)
    expect(casosDocumentalesDe(ID_BX120_DOCUMENTAL, '2026-07')).toEqual([])
  })
})

describe('10 · capital', () => {
  it('el capital del banco es un dato documental; el del Estado lo copia (F = Q): no hay validación independiente', () => {
    expect(primera.banco.amortizacion).toMatchObject({ valor: '427902.18', referencia: 'Crédito BX.xlsm / 120_Primera / Q158' })
    expect(primera.capitalEstadoFormula).toMatch(/toma Q158/)
    const ev = evaluarOperacion(
      insumosDisposicion(creditoPorId('bx-120')!, '2026-06', disposicionesOperativas(creditoPorId('bx-120')!).filas[0]),
      { amortizacionBanco: '427902.18' },
    )
    expect(ev.calculabilidad.capital).toBe('pendiente-regla-contractual')
  })
})

describe('11 · cambio de insumos invalida el resultado', () => {
  it.each([
    ['saldo', (c: ContextoCalculo): ContextoCalculo => ({ ...c, saldoInicial: { ...c.saldoInicial, valor: '77262681.63' } })],
    ['tasa', (c: ContextoCalculo): ContextoCalculo => ({ ...c, tiie: { ...c.tiie, valor: '6.7962' } })],
    ['periodo', (c: ContextoCalculo): ContextoCalculo => ({ ...c, periodoOperativo: '2026-07' })],
    ['disposición', (c: ContextoCalculo): ContextoCalculo => ({ ...c, disposicion: '120_Segunda' })],
  ])('cambiar %s deja el resultado anterior desactualizado', (_, cambio) => {
    const ctx = ctxPrimera()
    const r = calcularIntereses(ctx)
    expect(resultadoVigente(r, ctx)).toBe(true)
    const nuevo = cambio(ctx)
    expect(resultadoVigente(r, nuevo)).toBe(false)
    expect(compararIntereses(r, primera.banco.intereses, resultadoVigente(r, nuevo)).estado).toBe('desactualizada')
  })
})

function fila(disposicion: string, valor: string | null, extra: Partial<FilaConsolidado> = {}): FilaConsolidado {
  const resultado: ResultadoCalculo | null = valor
    ? ({ ...calculado(calcularIntereses(ctxPrimera())), valor } as ResultadoCalculo)
    : null
  return { disposicion, periodoOperativo: '2026-06', identidad: ID_BX120_DOCUMENTAL, naturaleza: 'documental', resultado, comparacion: null, capitalBanco: null, ...extra }
}

describe('12–13 · consolidado', () => {
  it('reproduce el consolidado documental de junio 2026 con ambas disposiciones', () => {
    const filas = CASOS_DOCUMENTALES.map((c): FilaConsolidado => {
      const resultado = calcularIntereses(contextoDocumental(c, 'bx-120'))
      return {
        disposicion: c.hoja,
        periodoOperativo: c.periodoOperativo,
        identidad: c.identidadDocumentalId,
        naturaleza: 'documental',
        resultado,
        comparacion: compararIntereses(resultado, c.banco.intereses),
        capitalBanco: c.banco.amortizacion.valor,
      }
    })
    expect(consolidar(filas)).toMatchObject({
      total: 2,
      calculadas: 2,
      completo: true,
      intereses: { estado: '489811.71', banco: '489809.93', diferencia: '1.78', comparadas: 2 },
      capitalBanco: { suma: '434750.78', validos: 2, total: 2, estado: 'completo' },
    })
  })

  it('12 · parcial: 1 de 3 calculadas se identifica como incompleto; ninguna calculada → sin total', () => {
    const parcial = consolidar([fila('a', '10.00'), fila('b', null), fila('c', null)])
    expect(parcial).toMatchObject({ total: 3, calculadas: 1, completo: false })
    expect(consolidar([fila('a', null), fila('b', null)]).intereses).toBeNull()
  })

  it('13 · no suma periodos, identidades ni naturalezas distintas', () => {
    expect(consolidar([fila('a', '1.00'), fila('b', '1.00', { periodoOperativo: '2026-07' })]).error).toMatch(/no se consolidan/)
    expect(consolidar([fila('a', '1.00'), fila('b', '1.00', { naturaleza: 'operacion' })]).error).toMatch(/no se consolidan/)
    expect(consolidar([fila('a', '1.00'), fila('b', '1.00', { identidad: 'otra' })]).intereses).toBeNull()
  })
})

describe('mapeo contextual de evidencia (IT02-06)', () => {
  it('BX 120 tiene columnas mapeadas por hoja; otros créditos quedan pendientes de mapear', () => {
    expect(mapeoEvidencia('bx-120', 'Primera', 'interesesBanco')).toMatchObject({ estado: 'mapeado', hoja: '120_Primera' })
    expect(mapeoEvidencia('bx-120', 'Segunda', 'interesesBanco')).toMatchObject({ estado: 'mapeado', hoja: '120_Segunda' })
    expect(mapeoEvidencia('bbva-806', 'Segunda', 'interesesBanco')).toEqual({ estado: 'pendiente', texto: SIN_MAPEO })
    expect(mapeoEvidencia('bx-120', 'Única', 'interesesBanco').estado).toBe('pendiente')
    const santander = insumosDisposicion(creditoPorId('santander-800')!, '2026-06', disposicionesOperativas(creditoPorId('santander-800')!).filas[0])
    expect(santander.periodo.every((c) => c.referencia === null)).toBe(true)
  })
})
