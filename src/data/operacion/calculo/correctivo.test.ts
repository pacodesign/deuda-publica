/**
 * Correctivo IT03: pruebas negativas (N01–N16) de los hallazgos IT03-P1-01 (consolidado ante importes
 * inválidos), IT03-P1-02 (comparador con escala e identidad) e IT03-P1-03 (snapshot y huella integral),
 * más P2-01, P2-02 y P2-04.
 */
import { describe, expect, it } from 'vitest'
import { canonico } from './canonico'
import { CASOS_DOCUMENTALES } from './documental'
import { contextoDocumental } from './contexto'
import { calcularIntereses, compararIntereses, consolidar, huellaContexto, sumaImportes, type FilaConsolidado } from './motor'
import { canonicoSnapshot, construirSnapshot, type EntradaSnapshot } from './snapshot'
import type { ContextoCalculo, InsumoBancario, ResultadoCalculo } from './tipos'

const primera = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Primera')!
const segunda = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Segunda')!
const ctx = () => contextoDocumental(primera, 'bx-120')
const resultado = () => calcularIntereses(ctx())

const filaCapital = (disposicion: string, capitalBanco: string | null): FilaConsolidado => ({
  disposicion,
  periodoOperativo: '2026-06',
  identidad: 'bx-120',
  naturaleza: 'operacion',
  resultado: null,
  comparacion: null,
  capitalBanco,
})

describe('IT03-P1-01 · consolidado ante importes bancarios inválidos', () => {
  it('N01 · capital 1.001: no lanza, se excluye sin redondear y se identifica', () => {
    let c: ReturnType<typeof consolidar> | undefined
    expect(() => (c = consolidar([filaCapital('Primera', '1.001')]))).not.toThrow()
    expect(c!.capitalBanco).toMatchObject({ validos: 0, total: 1, invalidos: ['Primera'], suma: null, estado: 'no-disponible' })
  })

  it.each([['N02', '-1'], ['N03', 'abc'], ['', '1.2.3'], ['', '1,23']])('%s · capital %s: excluido, consolidado funcional', (_, v) => {
    const c = consolidar([filaCapital('Primera', v), filaCapital('Segunda', '10.00')])
    expect(c.capitalBanco).toMatchObject({ validos: 1, invalidos: ['Primera'], suma: '10.00', estado: 'parcial' })
  })

  it('N04 · cero es válido, distinto de vacío, y cuenta en la cobertura', () => {
    const c = consolidar([filaCapital('Primera', '0'), filaCapital('Segunda', null), filaCapital('Tercera', '')])
    expect(c.capitalBanco).toMatchObject({ validos: 1, ausentes: ['Segunda', 'Tercera'], invalidos: [], suma: '0.00', estado: 'parcial' })
  })

  it('N05 · 100.00 / 1.001 / 50.00: 2 de 3 válidos, subtotal parcial 150.00', () => {
    const c = consolidar([filaCapital('Primera', '100.00'), filaCapital('Segunda', '1.001'), filaCapital('Tercera', '50.00')])
    expect(c.capitalBanco).toEqual({ validos: 2, total: 3, ausentes: [], invalidos: ['Segunda'], suma: '150.00', estado: 'parcial' })
  })

  it('valores no textuales llegados de sessionStorage no rompen ni se suman', () => {
    const c = consolidar([filaCapital('Primera', 12 as unknown as string), filaCapital('Segunda', '5')])
    expect(c.capitalBanco).toMatchObject({ validos: 1, invalidos: ['Primera'], suma: '5.00' })
  })

  it('sumaImportes rechaza (null) en lugar de lanzar o redondear', () => {
    expect(sumaImportes(['1.001', '2'])).toBeNull()
    expect(sumaImportes(['1.78', '-0.50'])).toBe('1.28')
  })
})

const conBanco = (cambios: Partial<InsumoBancario> = {}, contexto: Partial<InsumoBancario['contexto']> = {}): InsumoBancario => ({
  ...primera.banco.intereses,
  ...cambios,
  contexto: { ...primera.banco.intereses.contexto, ...contexto },
})

describe('IT03-P1-02 · comparador: escala estricta e identidad contextual', () => {
  it('N06 · interés bancario con tres decimales: bloqueado, sin redondear ni diferencia', () => {
    for (const v of ['100.005', '482093.965', '1.001']) {
      const c = compararIntereses(resultado(), conBanco({ valor: v }))
      expect(c).toMatchObject({ estado: 'banco-invalido', motivo: 'banco-invalido', diferencia: null, bancoValor: null })
      expect(c.lectura).toMatch(/no se redondea/i)
    }
  })

  it('acepta los importes válidos de IT02 (0, 0.01, 100, 100.50, 482093.96)', () => {
    for (const v of ['0', '0.01', '100', '100.50', '482093.96']) expect(compararIntereses(resultado(), conBanco({ valor: v })).estado).toBe('disponible')
    for (const v of ['-1', 'abc', '1.2.3', '1,23']) expect(compararIntereses(resultado(), conBanco({ valor: v })).estado).toBe('banco-invalido')
  })

  it('N07 · crédito distinto (operación): incompatible', () => {
    const r = resultado() as Extract<ResultadoCalculo, { estado: 'calculado' }>
    const propio: ResultadoCalculo = { ...r, naturaleza: 'operacion', contexto: { ...r.contexto, naturaleza: 'operacion', creditoId: 'credito-a' } }
    const banco = conBanco({ estadoFuente: 'captura-local' }, { naturaleza: 'operacion', creditoId: 'credito-b' })
    expect(compararIntereses(propio, banco)).toMatchObject({ estado: 'incompatible', motivo: 'credito', diferencia: null })
    expect(compararIntereses(propio, banco).lectura).toBe('Comparación no disponible: el importe bancario corresponde a otro crédito.')
  })

  it('identidad documental distinta: incompatible', () => {
    expect(compararIntereses(resultado(), conBanco({}, { identidadDocumentalId: 'otro-financiamiento' })).motivo).toBe('identidad-documental')
  })

  it('N08 · disposición distinta (banco de Segunda contra Primera): incompatible', () => {
    const c = compararIntereses(resultado(), segunda.banco.intereses)
    expect(c).toMatchObject({ estado: 'incompatible', motivo: 'disposicion', diferencia: null })
    expect(c.lectura).toBe('Comparación no disponible: el importe bancario corresponde a otra disposición.')
  })

  it('N09 · periodo distinto (julio contra junio): incompatible; las fechas de devengo no se exigen iguales', () => {
    expect(compararIntereses(resultado(), conBanco({}, { periodoOperativo: '2026-07' })).motivo).toBe('periodo')
    // El banco inicia el 25 de mayo y el Estado el 26: mismo mes operativo, comparación disponible.
    expect(primera.banco.inicio.valor).not.toBe(primera.estado.inicio.valor)
    expect(compararIntereses(resultado(), primera.banco.intereses).estado).toBe('disponible')
  })

  it('N10 · caso documental contra captura local del crédito de demostración: incompatible', () => {
    const captura = conBanco({ estadoFuente: 'captura-local', fuente: 'Captura local (borrador)' }, { naturaleza: 'operacion', creditoId: 'bx-120', identidadDocumentalId: null, disposicion: 'bx-120-hoja-primera' })
    expect(compararIntereses(resultado(), captura).motivo).toBe('naturaleza')
    expect(compararIntereses(resultado(), conBanco({ estadoFuente: 'demostracion' })).motivo).toBe('naturaleza')
  })

  it('N11 · importe sin identidad contextual: no se compara por suposición', () => {
    const sinContexto = { ...primera.banco.intereses, contexto: undefined } as unknown as InsumoBancario
    expect(compararIntereses(resultado(), sinContexto)).toMatchObject({ estado: 'incompatible', motivo: 'sin-identidad', diferencia: null })
    expect(compararIntereses(resultado(), conBanco({}, { disposicion: '' })).motivo).toBe('sin-identidad')
    expect(compararIntereses(resultado(), conBanco({}, { identidadDocumentalId: null })).motivo).toBe('sin-identidad')
  })

  it('el importe de capital no se compara como intereses', () => {
    expect(compararIntereses(resultado(), primera.banco.amortizacion).motivo).toBe('concepto')
  })
})

const entrada = (banco: string | null = '482093.96', capital: string | null = '427902.18'): EntradaSnapshot => ({
  contexto: ctx(),
  resultado: resultado(),
  bancoIntereses: banco === null ? null : conBanco({ valor: banco }),
  bancoCapital: capital === null ? null : { ...primera.banco.amortizacion, valor: capital, contexto: { ...primera.banco.amortizacion.contexto } },
})

describe('IT03-P1-03 · snapshot y huella integral', () => {
  it('snapshot del caso Primera: contenido completo y elegible, sin registro', () => {
    const s = construirSnapshot(entrada())
    expect(s).toMatchObject({
      schemaVersion: 2, // IT04: esquema 2 (regla completa, archivo, resultadoArchivo, importes canónicos)
      tipo: 'previsualizacion-tecnica',
      naturaleza: 'documental',
      contexto: { identidadDocumentalId: 'banamex-120-p04-0814128', disposicion: '120_Primera', periodoOperativo: '2026-06', concepto: 'intereses-ordinarios', ubicacionDocumental: { hoja: '120_Primera', fila: 158 } },
      regla: { id: 'intereses-ordinarios-bx120', version: 1, baseDias: 360, convencionDias: 'fin-menos-inicio-mas-uno' },
      resultadoEstado: { estado: 'calculado', valor: '482095.74' },
      insumosBanco: { intereses: { disponibilidad: 'disponible', valor: '482093.96' }, capital: { disponibilidad: 'disponible', valor: '427902.18' } },
      comparacion: { estado: 'disponible', diferencia: '1.78', signo: 'positiva' },
      estadoIntegridad: { elegible: true, motivos: [] },
    })
    expect(s.insumosEstado.find((i) => i.id === 'tiie')).toMatchObject({ valor: '6.7961', fechaReferencia: '2026-05-25' })
    expect(s.huellaCalculo).toBe(huellaContexto(ctx()))
    expect(s.huellaComparativo).toMatch(/^comparativo:fnv1a64:[0-9a-f]{16}$/)
  })

  it('N12 · cambia el interés bancario: mismo cálculo propio, otra comparación y otra huella integral', () => {
    const a = construirSnapshot(entrada('482093.96'))
    const b = construirSnapshot(entrada('482094.00'))
    expect(b.resultadoEstado.valor).toBe('482095.74')
    expect(b.huellaCalculo).toBe(a.huellaCalculo)
    expect(b.comparacion.diferencia).toBe('1.74')
    expect(b.huellaComparativo).not.toBe(a.huellaComparativo)
  })

  it('N13 · cambia solo el capital bancario: otra huella integral, mismo cálculo', () => {
    const a = construirSnapshot(entrada('482093.96', '427902.18'))
    const b = construirSnapshot(entrada('482093.96', '427902.19'))
    expect(b.huellaCalculo).toBe(a.huellaCalculo)
    expect(b.comparacion).toEqual(a.comparacion)
    expect(b.huellaComparativo).not.toBe(a.huellaComparativo)
  })

  it('N14 · inmutable: modificar las entradas después no altera el snapshot', () => {
    // Copia mutable de la entrada (los fixtures documentales están congelados).
    const e = structuredClone(entrada())
    const a = construirSnapshot(e)
    const canonicoA = canonicoSnapshot(a)
    const huellaA = a.huellaComparativo
    e.bancoIntereses!.valor = '1.00'
    e.bancoIntereses!.contexto.disposicion = '120_Segunda'
    e.contexto.saldoInicial.valor = '1.00'
    expect(Object.isFrozen(a) && Object.isFrozen(a.insumosBanco.intereses) && Object.isFrozen(a.insumosEstado)).toBe(true)
    expect(canonicoSnapshot(a)).toBe(canonicoA)
    expect(a.huellaComparativo).toBe(huellaA)
    expect(() => {
      ;(a.comparacion as { diferencia: string | null }).diferencia = '0.00'
    }).toThrow()
    const b = construirSnapshot(entrada('1.00'))
    expect(b.huellaComparativo).not.toBe(huellaA)
  })

  it('N15 · determinista: mismo contenido con otro orden de propiedades → misma huella', () => {
    const a = construirSnapshot(entrada())
    const e = entrada()
    const b0 = e.bancoIntereses!
    const reordenado = { estadoFuente: b0.estadoFuente, contexto: { periodoOperativo: b0.contexto.periodoOperativo, disposicion: b0.contexto.disposicion, identidadDocumentalId: b0.contexto.identidadDocumentalId, creditoId: b0.contexto.creditoId, naturaleza: b0.contexto.naturaleza }, referencia: b0.referencia, fuente: b0.fuente, concepto: b0.concepto, unidad: b0.unidad, valor: b0.valor, etiqueta: b0.etiqueta, id: b0.id }
    const b = construirSnapshot({ ...e, bancoIntereses: reordenado as InsumoBancario })
    expect(canonicoSnapshot(b)).toBe(canonicoSnapshot(a))
    expect(b.huellaComparativo).toBe(a.huellaComparativo)
  })

  it('N16 · intereses bancarios ausentes: no hay comparación ni cero inventado; no elegible', () => {
    const s = construirSnapshot(entrada(null))
    expect(s.insumosBanco.intereses).toMatchObject({ disponibilidad: 'ausente', valor: null })
    expect(s.comparacion).toMatchObject({ estado: 'pendiente-banco', diferencia: null, bancoValor: null })
    expect(s.estadoIntegridad.elegible).toBe(false)
  })

  it('banco inválido en el snapshot: descrito, nunca normalizado; no elegible', () => {
    const s = construirSnapshot(entrada('100.005', '1.001'))
    expect(s.insumosBanco.intereses).toMatchObject({ disponibilidad: 'invalido', valor: null })
    expect(s.insumosBanco.capital).toMatchObject({ disponibilidad: 'invalido', valor: null })
    expect(canonicoSnapshot(s)).not.toContain('100.005')
    expect(s.estadoIntegridad.elegible).toBe(false)
  })

  it('resultado desactualizado: el snapshot no lo presenta como vigente', () => {
    const e = entrada()
    const cambiado: ContextoCalculo = { ...e.contexto, saldoInicial: { ...e.contexto.saldoInicial, valor: '77262681.63' } }
    const s = construirSnapshot({ ...e, contexto: cambiado })
    expect(s.resultadoEstado).toMatchObject({ estado: 'desactualizado', valor: null })
    expect(s.comparacion.estado).toBe('desactualizada')
    expect(s.estadoIntegridad.elegible).toBe(false)
  })

  it('canonización: rechaza undefined y números no enteros; ordena claves', () => {
    expect(canonico({ b: 1, a: null })).toBe('{"a":null,"b":1}')
    expect(() => canonico({ a: undefined })).toThrow()
    expect(() => canonico({ a: 0.1 })).toThrow()
  })
})

describe('P2 · fechas reales, alcance de la regla y fecha TIIE', () => {
  it('P2-01 · fecha inexistente (2026-02-30) bloquea por fechas', () => {
    const c: ContextoCalculo = { ...ctx(), inicio: { ...ctx().inicio, valor: '2026-02-30' } }
    const r = calcularIntereses(c)
    expect(r.estado === 'bloqueado' && r.requisitos.find((x) => x.id === 'fechas')?.cumplido).toBe(false)
  })

  it('P2-02 · regla fuera de su alcance (otra fila o sin ubicación) no se aplica aunque llegue en el contexto', () => {
    expect(calcularIntereses({ ...ctx(), ubicacionDocumental: { archivo: 'Crédito BX.xlsm', hoja: '120_Primera', fila: 157 } }).estado).toBe('bloqueado')
    expect(calcularIntereses({ ...ctx(), ubicacionDocumental: null }).estado).toBe('bloqueado')
    expect(calcularIntereses({ ...ctx(), identidadDocumentalId: 'otra' }).estado).toBe('bloqueado')
  })

  it('P2-04 · TIIE sin fecha de referencia bloquea; cambiar la fecha cambia la huella del cálculo', () => {
    const sinFecha: ContextoCalculo = { ...ctx(), tiie: { ...ctx().tiie, fechaReferencia: null } }
    expect(calcularIntereses(sinFecha).estado).toBe('bloqueado')
    const otraFecha: ContextoCalculo = { ...ctx(), tiie: { ...ctx().tiie, fechaReferencia: '2026-05-26' } }
    expect(huellaContexto(otraFecha)).not.toBe(huellaContexto(ctx()))
  })
})

describe('regresión financiera tras el correctivo (calculada desde insumos)', () => {
  it('los fixtures documentales no se pueden alterar', () => {
    expect(Object.isFrozen(primera.estado.saldoInicial)).toBe(true)
    expect(() => {
      ;(primera.estado.saldoInicial as { valor: string | null }).valor = '1.00'
    }).toThrow()
  })

  it('Primera 482,095.74 · +1.78; Segunda 7,715.97 · 0.00', () => {
    const p = calcularIntereses(contextoDocumental(primera, 'bx-120'))
    const s = calcularIntereses(contextoDocumental(segunda, 'bx-120'))
    expect(p.estado === 'calculado' && p.valor).toBe('482095.74')
    expect(s.estado === 'calculado' && s.valor).toBe('7715.97')
    expect(compararIntereses(p, primera.banco.intereses).diferencia).toBe('1.78')
    expect(compararIntereses(s, segunda.banco.intereses).diferencia).toBe('0.00')
  })
})
