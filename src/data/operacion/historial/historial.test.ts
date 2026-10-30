/** IT04 · historial técnico local: versiones, idempotencia, observaciones, comparación e integridad. */
import { describe, expect, it } from 'vitest'
import { creditoPorId } from '@/data'
import { disposicionesOperativas } from '@/navegacion/operacionMensual'
import { claveBorrador, guardarBorrador, leerBorrador } from '../borrador'
import { insumosDisposicion } from '../insumos'
import { CASOS_DOCUMENTALES } from '../calculo/documental'
import { contextoDocumental, evaluarOperacion } from '../calculo/contexto'
import { calcularIntereses } from '../calculo/motor'
import { construirSnapshot, verificarSnapshot, type EntradaSnapshot } from '../calculo/snapshot'
import { REGLA_INTERESES_BX120 } from '../calculo/reglas'
import type { ContextoCalculo, InsumoBancario } from '../calculo/tipos'
import { compararVersiones } from './comparar'
import { crearRepositorioHistorial, type Almacen } from './repositorio'
import { AUTOR_LOCAL, casoIdDe, type VersionTecnica } from './tipos'

const primera = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Primera')!
const segunda = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Segunda')!

function almacenPrueba(inicial: string | null = null) {
  let dato = inicial
  let fallar: Error | null = null
  const a: Almacen & { dato: () => string | null; fallar: (e: Error | null) => void; poner: (t: string) => void } = {
    leer: () => dato,
    escribir: (t) => {
      if (fallar) throw fallar
      dato = t
    },
    dato: () => dato,
    fallar: (e) => (fallar = e),
    poner: (t) => (dato = t),
  }
  return a
}

let reloj = 0
const relojPrueba = () => new Date(Date.UTC(2026, 9, 29, 12, 0, reloj++))

const banco = (caso = primera, valor = caso.banco.intereses.valor!): InsumoBancario => ({ ...caso.banco.intereses, valor, contexto: { ...caso.contexto } })
const snapshotDe = (caso = primera, valorBanco?: string, cambios: Partial<EntradaSnapshot> = {}) => {
  const contexto = contextoDocumental(caso, 'bx-120')
  return construirSnapshot({
    contexto,
    resultado: calcularIntereses(contexto),
    bancoIntereses: banco(caso, valorBanco),
    bancoCapital: { ...caso.banco.amortizacion, contexto: { ...caso.contexto } },
    resultadoArchivo: caso.esperado.interesesEstado,
    ...cambios,
  })
}
const nuevoRepo = (a: Almacen | null = almacenPrueba()) => crearRepositorioHistorial(a, relojPrueba)
const creada = (r: ReturnType<ReturnType<typeof nuevoRepo>['guardarVersion']>): VersionTecnica => {
  if (r.estado !== 'creada') throw new Error(`Esperaba creada: ${JSON.stringify(r)}`)
  return r.version
}

describe('snapshot esquema 2: evidencia, redondeo y normalización', () => {
  it('conserva regla completa, archivo y resultado del archivo', () => {
    const s = snapshotDe()
    expect(s.schemaVersion).toBe(2)
    expect(s.regla).toMatchObject({ id: 'intereses-ordinarios-bx120', version: 1, baseDias: 360, convencionDias: 'fin-menos-inicio-mas-uno' })
    expect(s.regla!.redondeo.momento).toMatch(/Una sola vez/)
    expect(s.regla!.evidencia).toEqual(REGLA_INTERESES_BX120.evidencia)
    expect(s.contexto.ubicacionDocumental).toEqual({ archivo: 'Crédito BX.xlsm', hoja: '120_Primera', fila: 158 })
    expect(s.resultadoArchivo).toMatchObject({ valor: '482095.74', referencia: 'Crédito BX.xlsm / 120_Primera / O158' })
    expect(s.insumosEstado.find((i) => i.id === 'tiie')).toMatchObject({ valor: '6.7961', fechaReferencia: '2026-05-25' })
    expect(verificarSnapshot(JSON.parse(JSON.stringify(s))).estado).toBe('valido')
  })

  it('T03 · 100, 100.0 y 100.00 MXN dan el mismo contenido canónico', () => {
    const [a, b, c] = ['100', '100.0', '100.00'].map((v) => snapshotDe(primera, v))
    expect(a.insumosBanco.intereses.valor).toBe('100.00')
    expect(b.huellaComparativo).toBe(a.huellaComparativo)
    expect(c.huellaComparativo).toBe(a.huellaComparativo)
    expect(snapshotDe(primera, '0').insumosBanco.intereses.valor).toBe('0.00')
  })

  it('tasas: se normalizan sin perder precisión (6.79610 = 6.7961), nunca a dos decimales', () => {
    const ctx = contextoDocumental(primera, 'bx-120')
    const alterno: ContextoCalculo = { ...ctx, tiie: { ...ctx.tiie, valor: '6.79610' } }
    const s = construirSnapshot({ contexto: alterno, resultado: calcularIntereses(alterno), bancoIntereses: banco(), bancoCapital: null })
    expect(s.insumosEstado.find((i) => i.id === 'tiie')?.valor).toBe('6.7961')
    expect(s.huellaCalculo).toBe(snapshotDe().huellaCalculo)
  })

  it('esquema distinto de 2 se rechaza al verificar, sin completarlo', () => {
    const viejo = { ...JSON.parse(JSON.stringify(snapshotDe())), schemaVersion: 1 }
    expect(verificarSnapshot(viejo).estado).toBe('esquema-desconocido')
    const manipulado = JSON.parse(JSON.stringify(snapshotDe()))
    manipulado.comparacion.diferencia = '0.00'
    expect(verificarSnapshot(manipulado)).toMatchObject({ estado: 'invalido' })
  })
})

describe('versiones técnicas', () => {
  it('T01 · guarda v1 con contenido, huellas y estado institucional no disponible', () => {
    const repo = nuevoRepo()
    const v = creada(repo.guardarVersion(snapshotDe()))
    expect(v).toMatchObject({ version: 1, tipoRegistro: 'version-tecnica', estadoValidacionInstitucional: 'no-disponible', estadoCalculo: 'calculado', estadoComparacion: 'disponible', versionAnteriorId: null })
    expect(v.casoId).toBe('documental|doc:banamex-120-p04-0814128|120_Primera|2026-06|intereses-ordinarios')
    expect(v.snapshot.resultadoEstado.valor).toBe('482095.74')
    expect(repo.eventosDe(v.casoId)).toEqual([expect.objectContaining({ tipo: 'version-guardada', versionId: v.id, autor: AUTOR_LOCAL })])
  })

  it('T02/T19 · el mismo snapshot no crea otra versión; dos observaciones sí son dos eventos', () => {
    const repo = nuevoRepo()
    const v1 = creada(repo.guardarVersion(snapshotDe()))
    // Mismo snapshot, y el mismo importe escrito con otro formato (comas de miles): no hay v2.
    expect(repo.guardarVersion(snapshotDe())).toMatchObject({ estado: 'duplicada', version: { id: v1.id } })
    expect(repo.guardarVersion(snapshotDe(primera, '482,093.96'))).toMatchObject({ estado: 'duplicada', version: { id: v1.id } })
    expect(repo.versionesDe(v1.casoId)).toHaveLength(1)
    repo.registrarObservacion({ casoId: v1.casoId, versionId: v1.id, tipo: 'diferencia-por-revisar', descripcion: 'Diferencia de 1.78 por revisar.' })
    repo.registrarObservacion({ casoId: v1.casoId, versionId: v1.id, tipo: 'diferencia-por-revisar', descripcion: 'Diferencia de 1.78 por revisar.' })
    expect(repo.eventosDe(v1.casoId).filter((e) => e.tipo === 'observacion')).toHaveLength(2)
  })

  it('T04/T08 · cambio de banco: misma huella de cálculo, nueva versión v2 con motivo; v1 intacta', () => {
    const repo = nuevoRepo()
    const v1 = creada(repo.guardarVersion(snapshotDe(primera, '482093.96')))
    const s2 = snapshotDe(primera, '482094.00')
    expect(s2.huellaCalculo).toBe(v1.huellaCalculo)
    expect(s2.huellaComparativo).not.toBe(v1.huellaComparativo)
    expect(repo.guardarVersion(s2)).toMatchObject({ estado: 'rechazada', motivo: expect.stringMatching(/motivo/) })
    const v2 = creada(repo.guardarVersion(s2, { motivo: 'Nuevo aviso bancario con 482,094.00 (escenario controlado).' }))
    expect(v2).toMatchObject({ version: 2, versionAnteriorId: v1.id, motivoCambio: 'Nuevo aviso bancario con 482,094.00 (escenario controlado).' })
    expect(repo.version(v1.id)?.snapshot.comparacion.diferencia).toBe('1.78')
    expect(v2.snapshot.comparacion.diferencia).toBe('1.74')
    expect(repo.ultima(v1.casoId)?.id).toBe(v2.id)
    expect(repo.eventosDe(v1.casoId).map((e) => e.tipo)).toEqual(['version-guardada', 'nueva-version'])
  })

  it('T05 · cambio de versión de regla (fixture controlado): otra huella; el caso real no cambia', () => {
    const ctx = contextoDocumental(primera, 'bx-120')
    const regla2 = { ...REGLA_INTERESES_BX120, version: 2 }
    const alterno: ContextoCalculo = { ...ctx, regla: regla2 }
    const s = construirSnapshot({ contexto: alterno, resultado: calcularIntereses(alterno), bancoIntereses: banco(), bancoCapital: null })
    expect(s.regla?.version).toBe(2)
    expect(s.huellaCalculo).not.toBe(snapshotDe().huellaCalculo)
    expect(REGLA_INTERESES_BX120.version).toBe(1)
  })

  it('T06 · cambio de evidencia documental: cambia la identidad integral', () => {
    const ctx = contextoDocumental(primera, 'bx-120')
    const alterno: ContextoCalculo = { ...ctx, saldoInicial: { ...ctx.saldoInicial, referencia: 'Crédito BX.xlsm / 120_Primera / M158 (copia de prueba)' } }
    const s = construirSnapshot({ contexto: alterno, resultado: calcularIntereses(alterno), bancoIntereses: banco(), bancoCapital: { ...primera.banco.amortizacion, contexto: { ...primera.contexto } }, resultadoArchivo: primera.esperado.interesesEstado })
    expect(s.huellaComparativo).not.toBe(snapshotDe().huellaComparativo)
    expect(s.fuentes).toContain('Crédito BX.xlsm / 120_Primera / M158 (copia de prueba)')
  })

  it('T07 · una observación agrega un evento sin tocar el snapshot ni sus huellas', () => {
    const repo = nuevoRepo()
    const v1 = creada(repo.guardarVersion(snapshotDe()))
    expect(repo.registrarObservacion({ casoId: v1.casoId, versionId: v1.id, tipo: 'observacion-general', descripcion: '  ' })).toMatchObject({ estado: 'rechazada' })
    const r = repo.registrarObservacion({ casoId: v1.casoId, versionId: v1.id, tipo: 'fuente-pendiente', descripcion: 'Falta el aviso PDF de junio.', referenciaEvidencia: '06. SOLIC PAGO BX JUN FIN 9.pdf' })
    expect(r).toMatchObject({ estado: 'evento-registrado', evento: { tipo: 'observacion', tipoObservacion: 'fuente-pendiente', autor: AUTOR_LOCAL } })
    const despues = repo.version(v1.id)!
    expect(despues.huellaComparativo).toBe(v1.huellaComparativo)
    expect(despues.contenidoCanonico).toBe(v1.contenidoCanonico)
  })

  it('T14 · cálculo bloqueado: no se guarda como versión; el seguimiento sin cálculo sí se registra y el borrador se conserva', () => {
    const credito = creditoPorId('bx-120')!
    const f = disposicionesOperativas(credito).filas[0]
    const clave = claveBorrador('bx-120', '2026-06', f.clave)
    guardarBorrador(clave, { interesesBanco: '482093.96' })
    const insumos = insumosDisposicion(credito, '2026-06', f)
    const ev = evaluarOperacion(insumos, leerBorrador(clave)!.valores)
    const s = construirSnapshot({ contexto: ev.contexto, resultado: ev.resultado, bancoIntereses: ev.interesesBanco, bancoCapital: ev.capitalBanco })
    const repo = nuevoRepo()
    expect(repo.guardarVersion(s)).toMatchObject({ estado: 'rechazada', motivo: expect.stringMatching(/bloqueado/) })
    const casoId = casoIdDe(s.contexto)
    expect(casoId.startsWith('operacion|credito:bx-120|')).toBe(true)
    expect(repo.registrarObservacion({ casoId, versionId: null, tipo: 'dato-pendiente', descripcion: 'Sin calendario contractual ni TIIE fechada.' })).toMatchObject({ evento: { tipo: 'seguimiento-sin-calculo' } })
    expect(repo.versionesDe(casoId)).toHaveLength(0)
    expect(leerBorrador(clave)?.valores).toEqual({ interesesBanco: '482093.96' })
  })

  it('T15 · resultado desactualizado no se guarda', () => {
    const ctx = contextoDocumental(primera, 'bx-120')
    const resultado = calcularIntereses(ctx)
    const cambiado: ContextoCalculo = { ...ctx, saldoInicial: { ...ctx.saldoInicial, valor: '77262681.63' } }
    const s = construirSnapshot({ contexto: cambiado, resultado, bancoIntereses: banco(), bancoCapital: null })
    expect(nuevoRepo().guardarVersion(s)).toMatchObject({ estado: 'rechazada', motivo: expect.stringMatching(/desactualizado/) })
  })

  it('banco inválido o de otro contexto: no se guarda', () => {
    expect(nuevoRepo().guardarVersion(snapshotDe(primera, '100.005'))).toMatchObject({ estado: 'rechazada' })
    const s = snapshotDe(primera, undefined, { bancoIntereses: segunda.banco.intereses })
    expect(nuevoRepo().guardarVersion(s)).toMatchObject({ estado: 'rechazada' })
  })

  it('comparación pendiente (sin banco): se puede guardar y conserva ese estado', () => {
    const v = creada(nuevoRepo().guardarVersion(snapshotDe(primera, undefined, { bancoIntereses: null })))
    expect(v.estadoComparacion).toBe('pendiente-banco')
    expect(v.snapshot.estadoIntegridad.elegible).toBe(false)
  })
})

describe('T09–T13 · comparación de versiones', () => {
  it('T09 · v1 contra v2: solo los campos que cambiaron, con signo y centavos', () => {
    const repo = nuevoRepo()
    const v1 = creada(repo.guardarVersion(snapshotDe(primera, '482093.96')))
    const v2 = creada(repo.guardarVersion(snapshotDe(primera, '482094.00'), { motivo: 'Aviso bancario corregido.' }))
    const c = compararVersiones(v2, v1)
    if (c.estado !== 'compatible') throw new Error(c.motivo)
    expect(c.anterior.id).toBe(v1.id)
    expect(c.cambios.map((x) => [x.campo, x.anterior, x.nuevo])).toEqual([
      ['insumosBanco.intereses.valor', '482093.96', '482094.00'],
      ['comparacion.diferencia', '1.78', '1.74'],
    ])
    expect(c.sinCambios).toEqual(expect.arrayContaining(['Regla de cálculo', 'Saldo inicial (Estado)', 'TIIE de referencia', 'Intereses del Estado']))
    expect(c.motivo).toBe('Aviso bancario corregido.')
    expect(c.cambios.find((x) => x.tipo === 'diferencia')?.impacto).toBe('La diferencia cambió de 1.78 a 1.74.')
  })

  it('T10–T13 · no compara entre periodos, disposiciones, identidades ni naturalezas', () => {
    const repo = nuevoRepo()
    const p = creada(repo.guardarVersion(snapshotDe(primera)))
    const s = creada(repo.guardarVersion(snapshotDe(segunda)))
    expect(compararVersiones(p, s)).toEqual({ estado: 'incompatible', motivo: 'Las versiones pertenecen a disposiciones distintas.' })
    const otroPeriodo = { ...p, casoId: `${p.casoId}-x`, snapshot: { ...p.snapshot, contexto: { ...p.snapshot.contexto, periodoOperativo: '2026-07' } } } as VersionTecnica
    expect(compararVersiones(p, otroPeriodo)).toMatchObject({ estado: 'incompatible', motivo: expect.stringMatching(/periodos/) })
    const otraIdentidad = { ...p, casoId: 'otro', snapshot: { ...p.snapshot, contexto: { ...p.snapshot.contexto, identidadDocumentalId: 'otra' } } } as VersionTecnica
    expect(compararVersiones(p, otraIdentidad)).toMatchObject({ estado: 'incompatible', motivo: expect.stringMatching(/financiamientos documentales/) })
    const demo = { ...p, casoId: 'demo', snapshot: { ...p.snapshot, naturaleza: 'operacion', contexto: { ...p.snapshot.contexto, naturaleza: 'operacion', creditoId: 'bx-120' } } } as VersionTecnica
    expect(compararVersiones(p, demo)).toMatchObject({ estado: 'incompatible', motivo: expect.stringMatching(/naturaleza/) })
  })
})

describe('T16–T18 · almacenamiento local e integridad', () => {
  it('T16 · persiste: otra instancia sobre el mismo almacén recupera el historial', () => {
    const a = almacenPrueba()
    const v1 = creada(nuevoRepo(a).guardarVersion(snapshotDe()))
    const recargado = nuevoRepo(a)
    expect(recargado.estado()).toMatchObject({ persistente: true, problemas: [], bloqueado: null })
    expect(recargado.version(v1.id)?.snapshot.resultadoEstado.valor).toBe('482095.74')
    expect(Object.isFrozen(recargado.version(v1.id)!.snapshot)).toBe(true)
  })

  it('sin almacenamiento: funciona en memoria y lo declara', () => {
    const repo = crearRepositorioHistorial(null, relojPrueba)
    creada(repo.guardarVersion(snapshotDe()))
    expect(repo.estado().persistente).toBe(false)
  })

  it('cuota excedida: no afirma éxito ni deja datos a medias', () => {
    const a = almacenPrueba()
    const repo = nuevoRepo(a)
    a.fallar(new DOMException('lleno', 'QuotaExceededError'))
    expect(repo.guardarVersion(snapshotDe())).toEqual({ estado: 'error', motivo: 'El almacenamiento local está lleno: no se guardó.' })
    expect(a.dato()).toBeNull()
  })

  it('T17 · JSON corrupto: no rompe, se reporta, bloquea el guardado y no se sobrescribe', () => {
    const a = almacenPrueba('{esto no es json')
    const repo = nuevoRepo(a)
    expect(repo.estado()).toMatchObject({ versiones: [], bloqueado: expect.stringMatching(/dañado/) })
    // Correctivo: resultado estructurado en lugar de un error genérico.
    expect(repo.guardarVersion(snapshotDe())).toMatchObject({ estado: 'historial-inconsistente' })
    expect(a.dato()).toBe('{esto no es json')
  })

  it('T17 · registro manipulado: se excluye, se reporta y se conserva tal cual al escribir', () => {
    const a = almacenPrueba()
    const v1 = creada(nuevoRepo(a).guardarVersion(snapshotDe()))
    const datos = JSON.parse(a.dato()!)
    datos.versiones[0].snapshot.comparacion.diferencia = '0.00'
    a.poner(JSON.stringify(datos))
    const repo = nuevoRepo(a)
    expect(repo.versionesDe(v1.casoId)).toHaveLength(0)
    // La versión manipulada y su evento (que queda huérfano) se reportan; ninguno se usa.
    expect(repo.estado().problemas).toEqual([
      expect.objectContaining({ tipo: 'registro-invalido', id: v1.id, registro: 'version', casoId: v1.casoId }),
      expect.objectContaining({ tipo: 'relacion-invalida', registro: 'evento' }),
    ])
    creada(repo.guardarVersion(snapshotDe(segunda)))
    expect(JSON.parse(a.dato()!).versiones[0].snapshot.comparacion.diferencia).toBe('0.00')
  })

  it('T18 · esquema desconocido: identificado, no interpretado', () => {
    const a = almacenPrueba()
    creada(nuevoRepo(a).guardarVersion(snapshotDe()))
    const datos = JSON.parse(a.dato()!)
    datos.versiones[0].schemaVersion = 99
    a.poner(JSON.stringify(datos))
    expect(nuevoRepo(a).estado().problemas[0]).toMatchObject({ tipo: 'esquema-desconocido' })
  })

  it('no se puede guardar un estado institucional distinto de no-disponible', () => {
    const a = almacenPrueba()
    creada(nuevoRepo(a).guardarVersion(snapshotDe()))
    const datos = JSON.parse(a.dato()!)
    datos.versiones[0].estadoValidacionInstitucional = 'aprobado'
    a.poner(JSON.stringify(datos))
    expect(nuevoRepo(a).estado().problemas[0]).toMatchObject({ detalle: expect.stringMatching(/institucional/) })
  })
})

describe('T20–T22 · evidencia, regresión y borradores', () => {
  it('T20 · documento solo seleccionado: referencia sin archivo almacenado', () => {
    const v = creada(
      nuevoRepo().guardarVersion(snapshotDe(), {
        referenciasEvidencia: [{ tipo: 'documento-local', descripcion: 'Aviso bancario seleccionado en el navegador', nombre: '06. SOLIC PAGO BX JUN FIN 9.pdf', tipoArchivo: 'application/pdf', tamanoKb: 120, estado: 'archivo-no-almacenado' }],
      }),
    )
    expect(v.referenciasEvidencia[0]).toMatchObject({ estado: 'archivo-no-almacenado' })
    expect(JSON.stringify(v)).not.toMatch(/https?:|blob:|data:/)
  })

  it('T21 · los resultados documentales siguen al centavo', () => {
    const p = snapshotDe(primera)
    const s = snapshotDe(segunda)
    expect([p.resultadoEstado.valor, p.comparacion.diferencia, s.resultadoEstado.valor, s.comparacion.diferencia]).toEqual(['482095.74', '1.78', '7715.97', '0.00'])
  })

  it('T22 · guardar y consultar versiones no altera los borradores de IT02', () => {
    const clave = claveBorrador('bx-120', '2026-06', 'bx-120-hoja-primera')
    guardarBorrador(clave, { amortizacionBanco: '427902.18' })
    const repo = nuevoRepo()
    const v = creada(repo.guardarVersion(snapshotDe()))
    repo.versionesDe(v.casoId)
    repo.registrarObservacion({ casoId: v.casoId, versionId: v.id, tipo: 'observacion-general', descripcion: 'Consulta de prueba.' })
    expect(leerBorrador(clave)?.valores).toEqual({ amortizacionBanco: '427902.18' })
  })
})
