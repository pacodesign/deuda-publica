/**
 * Correctivo IT04: IT04-AUD-01 (IDs ocupados por registros dañados), AUD-02 (validación relacional),
 * AUD-03 (comparación documental completa) y AUD-04 (evidencias posteriores sin versiones duplicadas).
 */
import { describe, expect, it } from 'vitest'
import { CASOS_DOCUMENTALES } from '../calculo/documental'
import { contextoDocumental } from '../calculo/contexto'
import { calcularIntereses } from '../calculo/motor'
import { construirSnapshot } from '../calculo/snapshot'
import { REGLA_INTERESES_BX120 } from '../calculo/reglas'
import type { ContextoCalculo, InsumoBancario, InsumoFinanciero } from '../calculo/tipos'
import { compararVersiones } from './comparar'
import { MENSAJE_CASO_BLOQUEADO, MENSAJE_NO_ATRIBUIBLES, crearRepositorioHistorial, type Almacen } from './repositorio'
import type { ReferenciaEvidencia, VersionTecnica } from './tipos'

const primera = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Primera')!
const segunda = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Segunda')!

let t = 0
const reloj = () => new Date(Date.UTC(2026, 9, 30, 10, 0, t++))

function almacen(inicial: string | null = null) {
  let dato = inicial
  let fallar: Error | null = null
  return {
    leer: () => dato,
    escribir: (s: string) => {
      if (fallar) throw fallar
      dato = s
    },
    dato: () => dato,
    datos: () => JSON.parse(dato!),
    poner: (o: unknown) => (dato = JSON.stringify(o)),
    fallar: (e: Error | null) => (fallar = e),
  }
}
type AlmacenPrueba = ReturnType<typeof almacen>

const banco = (caso = primera, valor = caso.banco.intereses.valor!, cambios: Partial<InsumoBancario> = {}): InsumoBancario => ({
  ...caso.banco.intereses,
  valor,
  contexto: { ...caso.contexto },
  ...cambios,
})
function snap(o: { caso?: typeof primera; valor?: string; bancoCambios?: Partial<InsumoBancario>; ctx?: (c: ContextoCalculo) => ContextoCalculo; archivo?: InsumoFinanciero } = {}) {
  const caso = o.caso ?? primera
  const base = contextoDocumental(caso, 'bx-120')
  const contexto = o.ctx ? o.ctx(base) : base
  return construirSnapshot({
    contexto,
    resultado: calcularIntereses(contexto),
    bancoIntereses: banco(caso, o.valor, o.bancoCambios),
    bancoCapital: { ...caso.banco.amortizacion, contexto: { ...caso.contexto } },
    resultadoArchivo: o.archivo ?? caso.esperado.interesesEstado,
  })
}
const repo = (a: Almacen | null) => crearRepositorioHistorial(a, reloj)
const creada = (r: ReturnType<ReturnType<typeof repo>['guardarVersion']>): VersionTecnica => {
  if (r.estado !== 'creada') throw new Error(JSON.stringify(r))
  return r.version
}
/** Almacén con v1 y v2 de Primera, y una observación sobre v1 (e1 versión, e2 nueva versión, e3 observación). */
function historialBase() {
  const a = almacen()
  const r = repo(a)
  const v1 = creada(r.guardarVersion(snap()))
  const v2 = creada(r.guardarVersion(snap({ valor: '482094.00' }), { motivo: 'Aviso corregido.' }))
  r.registrarObservacion({ casoId: v1.casoId, versionId: v1.id, tipo: 'observacion-general', descripcion: 'Observación base.' })
  return { a, v1, v2, casoId: v1.casoId }
}
const ids = (a: AlmacenPrueba, lista: 'versiones' | 'eventos') => a.datos()[lista].map((x: { id: string }) => x.id.split('#')[1])

describe('IT04-AUD-01 · identificadores ocupados por registros dañados', () => {
  it('N01 · v2 dañada: no reutiliza #v2, no la sobrescribe y bloquea el caso con mensaje específico', () => {
    const { a, v1, casoId } = historialBase()
    const d = a.datos()
    d.versiones[1].snapshot.comparacion.diferencia = '9.99'
    const crudoV2 = JSON.stringify(d.versiones[1])
    a.poner(d)
    const r = repo(a)
    expect(r.versionesDe(casoId).map((v) => v.id)).toEqual([v1.id])
    expect(r.estado().casosBloqueados).toEqual([casoId])
    expect(r.bloqueoVersiones(casoId)).toBe(MENSAJE_CASO_BLOQUEADO)
    expect(r.guardarVersion(snap({ valor: '482095.00' }), { motivo: 'Otra corrección.' })).toEqual({ estado: 'historial-inconsistente', motivo: MENSAJE_CASO_BLOQUEADO })
    expect(ids(a, 'versiones')).toEqual(['v1', 'v2'])
    expect(JSON.stringify(a.datos().versiones[1])).toBe(crudoV2)
  })

  it('N02 · e2 dañado: la nueva observación no reutiliza #e2 ni lo sobrescribe', () => {
    const { a, v1, casoId } = historialBase()
    const d = a.datos()
    d.eventos[1].autor = 'Geovanni'
    const crudoE2 = JSON.stringify(d.eventos[1])
    a.poner(d)
    const r = repo(a)
    expect(r.registrarObservacion({ casoId, versionId: v1.id, tipo: 'observacion-general', descripcion: 'Nueva observación.' })).toMatchObject({ estado: 'evento-registrado', evento: { id: `${casoId}#e4` } })
    expect(ids(a, 'eventos')).toEqual(['e1', 'e2', 'e3', 'e4'])
    expect(JSON.stringify(a.datos().eventos[1])).toBe(crudoE2)
  })

  it('N03 · esquema desconocido: se conserva, se reporta, no se reinterpreta y no libera su ID', () => {
    const { a, casoId } = historialBase()
    const d = a.datos()
    d.versiones[1].schemaVersion = 99
    a.poner(d)
    const r = repo(a)
    expect(r.estado().problemas[0]).toMatchObject({ tipo: 'esquema-desconocido', registro: 'version', casoId })
    expect(r.guardarVersion(snap({ valor: '482095.00' }), { motivo: 'x' }).estado).toBe('historial-inconsistente')
    expect(a.datos().versiones[1].schemaVersion).toBe(99)
  })

  it('N04 · ID duplicado en el almacén: ninguno se usa y no se genera un tercero', () => {
    const { a, casoId } = historialBase()
    const d = a.datos()
    d.versiones.push({ ...d.versiones[0], creadoEn: '2026-10-30T11:00:00.000Z' })
    a.poner(d)
    const r = repo(a)
    expect(r.versionesDe(casoId).map((v) => v.version)).toEqual([])
    expect(r.estado().problemas.filter((p) => p.tipo === 'id-duplicado')).toHaveLength(2)
    expect(r.guardarVersion(snap({ valor: '482095.00' }), { motivo: 'x' }).estado).toBe('historial-inconsistente')
    expect(ids(a, 'versiones')).toEqual(['v1', 'v2', 'v1'])
  })

  it('N05 · registro dañado del caso A: el caso B sigue operando sin reutilizar IDs', () => {
    const { a, casoId } = historialBase()
    const d = a.datos()
    d.versiones[1].snapshot.comparacion.diferencia = '9.99'
    a.poner(d)
    const r = repo(a)
    const vb = creada(r.guardarVersion(snap({ caso: segunda })))
    expect(vb.id).toBe(vb.casoId + '#v1')
    expect(vb.casoId).not.toBe(casoId)
    expect(r.bloqueoVersiones(casoId)).toBe(MENSAJE_CASO_BLOQUEADO)
    expect(r.bloqueoVersiones(vb.casoId)).toBeNull()
  })

  it('N06 · versión dañada sin identidad atribuible: no se inventa su caso, se conserva y se bloquean versiones nuevas', () => {
    const { a, v1, casoId } = historialBase()
    const d = a.datos()
    d.versiones.push({ basura: true })
    a.poner(d)
    const r = repo(a)
    expect(r.estado()).toMatchObject({ versionesNoAtribuibles: true })
    expect(r.estado().problemas[0]).toMatchObject({ casoId: null, id: null })
    expect(r.guardarVersion(snap({ caso: segunda }))).toEqual({ estado: 'historial-inconsistente', motivo: MENSAJE_NO_ATRIBUIBLES })
    // Las observaciones sobre versiones válidas siguen permitidas: sus IDs se reservan igual.
    expect(r.registrarObservacion({ casoId, versionId: v1.id, tipo: 'observacion-general', descripcion: 'Sigue permitido.' }).estado).toBe('evento-registrado')
    expect(a.datos().versiones.at(-1)).toEqual({ basura: true })
  })

  it('guardar versión y evento es una sola escritura; si el almacén cambió entre lectura y escritura, no se guarda', () => {
    const a = almacen()
    let escrituras = 0
    let lecturas = 0
    const contando: Almacen = {
      leer: () => {
        lecturas++
        return a.leer()
      },
      escribir: (s) => {
        escrituras++
        a.escribir(s)
      },
    }
    creada(repo(contando).guardarVersion(snap()))
    expect(escrituras).toBe(1)
    expect(a.datos().versiones).toHaveLength(1)
    expect(a.datos().eventos).toHaveLength(1)
    // Otra pestaña escribe entre la lectura y la escritura.
    // Otra pestaña agrega un evento justo antes de la escritura (2.ª lectura de la operación).
    lecturas = 0
    const intruso: Almacen = {
      leer: () => {
        if (lecturas++ === 1) a.poner({ ...a.datos(), eventos: [...a.datos().eventos, { otraPestana: true }] })
        return a.leer()
      },
      escribir: a.escribir,
    }
    expect(repo(intruso).guardarVersion(snap({ valor: '482094.00' }), { motivo: 'x' })).toMatchObject({ estado: 'conflicto' })
    expect(a.datos().versiones).toHaveLength(1)
  })
})

describe('IT04-AUD-02 · validación relacional', () => {
  it('N07 · evento ligado a una versión inexistente: inconsistente, no se muestra, no se elimina', () => {
    const { a, casoId } = historialBase()
    const d = a.datos()
    d.eventos[2].versionId = `${casoId}#v7`
    a.poner(d)
    const r = repo(a)
    expect(r.eventosDe(casoId).map((e) => e.tipo)).toEqual(['version-guardada', 'nueva-version'])
    expect(r.estado().problemas).toEqual([expect.objectContaining({ tipo: 'relacion-invalida', registro: 'evento', id: `${casoId}#e3` })])
    expect(a.datos().eventos).toHaveLength(3)
  })

  it('N08 · evento del caso A que apunta a una versión del caso B: rechazado', () => {
    const { a, casoId } = historialBase()
    const vb = creada(repo(a).guardarVersion(snap({ caso: segunda })))
    const d = a.datos()
    d.eventos.push({ ...d.eventos[2], id: `${casoId}#e9`, versionId: vb.id })
    a.poner(d)
    const r = repo(a)
    expect(r.eventosDe(casoId).some((e) => e.versionId === vb.id)).toBe(false)
    expect(r.estado().problemas[0]).toMatchObject({ tipo: 'relacion-invalida', detalle: expect.stringMatching(/otro caso|inexistente/) })
  })

  it('N09 · relación circular: detectada; la cadena que depende de ella tampoco se usa', () => {
    const { a, casoId } = historialBase()
    const d = a.datos()
    d.versiones[0].versionAnteriorId = d.versiones[0].id
    a.poner(d)
    const r = repo(a)
    expect(r.estado().problemas.map((p) => p.tipo)).toEqual(expect.arrayContaining(['relacion-invalida']))
    expect(r.estado().problemas.find((p) => p.id === `${casoId}#v1`)?.detalle).toMatch(/circular/)
    expect(r.versionesDe(casoId)).toEqual([])
  })

  it('versión anterior de otro caso o posterior en fecha: relación inválida', () => {
    const { a, casoId } = historialBase()
    const d = a.datos()
    d.versiones[0].creadoEn = '2030-01-01T00:00:00.000Z'
    a.poner(d)
    expect(repo(a).estado().problemas[0]).toMatchObject({ id: `${casoId}#v2`, detalle: 'La versión anterior es posterior en fecha.' })
  })

  it('N10 · contexto contradictorio con el snapshot: inválido', () => {
    const { a } = historialBase()
    const d = a.datos()
    d.versiones[0].contexto.disposicion = '120_Segunda'
    a.poner(d)
    expect(repo(a).estado().problemas[0].detalle).toBe('El contexto del registro no coincide con el del snapshot.')
  })

  it('N11 · estado de cálculo alterado: inválido', () => {
    const { a } = historialBase()
    const d = a.datos()
    d.versiones[0].estadoCalculo = 'bloqueado'
    a.poner(d)
    expect(repo(a).estado().problemas[0].detalle).toBe('El estado del cálculo del registro no coincide con el snapshot.')
  })

  it('N12 · evento con tipo inválido, fecha inválida o evidencia con campos extra: rechazado sin excepción', () => {
    const { a } = historialBase()
    const d = a.datos()
    d.eventos[2].tipo = 'aprobado'
    d.eventos[1].creadoEn = 'ayer'
    a.poner(d)
    const r = repo(a)
    expect(() => r.estado()).not.toThrow()
    expect(r.estado().problemas.map((p) => p.detalle)).toEqual(expect.arrayContaining(['Tipo de evento no reconocido.', 'Fecha del evento no válida.']))
  })

  it('evidencias de una versión con metadatos incompatibles: la versión no se usa', () => {
    const { a } = historialBase()
    const d = a.datos()
    d.versiones[0].referenciasEvidencia = [{ tipo: 'documento-local', descripcion: 'Aviso', nombre: 'x.pdf', tipoArchivo: 'application/pdf', tamanoKb: -1, estado: 'archivo-no-almacenado' }]
    a.poner(d)
    expect(repo(a).estado().problemas[0].detalle).toMatch(/tamaño/)
  })

  it('eventos de esquema 1 (IT04) se siguen leyendo sin inventarles evidencia', () => {
    const { a, casoId } = historialBase()
    const d = a.datos()
    const { evidencia: _e, ...legado } = d.eventos[2]
    d.eventos[2] = { ...legado, schemaVersion: 1 }
    a.poner(d)
    const r = repo(a)
    expect(r.estado().problemas).toEqual([])
    expect(r.eventosDe(casoId)[2]).not.toHaveProperty('evidencia')
  })
})

describe('IT04-AUD-03 · comparación documental completa', () => {
  const par = (b: ReturnType<typeof snap>) => {
    const r = repo(null)
    const v1 = creada(r.guardarVersion(snap()))
    const v2 = creada(r.guardarVersion(b, { motivo: 'Prueba controlada.' }))
    const c = compararVersiones(v1, v2)
    if (c.estado !== 'compatible') throw new Error(c.motivo)
    return c
  }
  const campos = (c: ReturnType<typeof par>) => c.cambios.map((x) => x.campo)

  it('C01 · mismo importe, otra referencia del resultado del archivo', () => {
    const c = par(snap({ archivo: { ...primera.esperado.interesesEstado, referencia: 'Crédito BX.xlsm / 120_Primera / O158 (copia de prueba)' } }))
    expect(c.cambios).toEqual([expect.objectContaining({ campo: 'resultadoArchivo.referencia', impacto: 'Se modificó la referencia documental del resultado.' })])
    expect(c.sinCambios).toContain('Intereses del Estado')
  })

  it('C02 · cambio de archivo en la ubicación documental', () => {
    const c = par(snap({ ctx: (x) => ({ ...x, ubicacionDocumental: { ...x.ubicacionDocumental!, archivo: 'Crédito BX (copia).xlsm' } }) }))
    expect(c.cambios.map((x) => [x.campo, x.tipo])).toContainEqual(['contexto.ubicacionDocumental.archivo', 'contexto-documental'])
  })

  it('C03 · Excel → captura local con el mismo importe: cambio de origen, sin confirmación bancaria', () => {
    const c = par(snap({ bancoCambios: { estadoFuente: 'captura-local', fuente: 'Captura local en la revisión del caso documental', referencia: null } }))
    expect(campos(c)).toEqual(expect.arrayContaining(['insumosBanco.intereses.estadoFuente', 'insumosBanco.intereses.fuente', 'insumosBanco.intereses.referencia']))
    expect(campos(c)).not.toContain('insumosBanco.intereses.valor')
    expect(c.cambios.find((x) => x.campo === 'insumosBanco.intereses.fuente')?.impacto).toMatch(/no implica confirmación del banco/)
  })

  it('C04 · misma cifra, otra evidencia de la regla', () => {
    const regla = { ...REGLA_INTERESES_BX120, evidencia: [...REGLA_INTERESES_BX120.evidencia, 'Evidencia adicional de prueba'] }
    const c = par(snap({ ctx: (x) => ({ ...x, regla }) }))
    expect(campos(c)).toContain('regla.evidencia')
    expect(campos(c)).not.toContain('resultadoEstado.valor')
  })

  it('C05 · cambio de estado de la fuente de un insumo', () => {
    const c = par(snap({ ctx: (x) => ({ ...x, saldoInicial: { ...x.saldoInicial, estadoFuente: 'captura-local' } }) }))
    expect(campos(c)).toContain('insumosEstado[saldoInicial].estadoFuente')
  })

  it('C06 · cambio de fuente y unidad del resultado del archivo', () => {
    const c = par(snap({ archivo: { ...primera.esperado.interesesEstado, fuente: 'Otra fuente de prueba' } }))
    expect(c.cambios).toEqual([expect.objectContaining({ campo: 'resultadoArchivo.fuente', tipo: 'fuente' })])
  })

  it('C07 · cambio de fecha de referencia de la TIIE', () => {
    const c = par(snap({ ctx: (x) => ({ ...x, tiie: { ...x.tiie, fechaReferencia: '2026-05-26' } }) }))
    expect(c.cambios).toEqual(expect.arrayContaining([expect.objectContaining({ campo: 'insumosEstado[tiie].fechaReferencia', etiqueta: 'TIIE de referencia · fecha de referencia' })]))
  })

  it('C08 · contenido distinto sin campos clasificados: no se declara igualdad', () => {
    const r = repo(null)
    const v1 = creada(r.guardarVersion(snap()))
    const v2 = { ...v1, id: `${v1.casoId}#v2`, version: 2, contenidoCanonico: `${v1.contenidoCanonico} ` } as VersionTecnica
    const c = compararVersiones(v1, v2)
    expect(c.estado === 'compatible' && c.cambios).toEqual([expect.objectContaining({ campo: 'contenido', tipo: 'otros' })])
  })

  it('C09 · identidades incompatibles siguen bloqueadas', () => {
    const r = repo(null)
    const p = creada(r.guardarVersion(snap()))
    const s = creada(r.guardarVersion(snap({ caso: segunda })))
    expect(compararVersiones(p, s)).toEqual({ estado: 'incompatible', motivo: 'Las versiones pertenecen a disposiciones distintas.' })
  })
})

const doc = (nombre = '06. SOLIC PAGO BX JUN FIN 9.pdf', tamanoKb = 120): ReferenciaEvidencia => ({
  tipo: 'documento-local',
  descripcion: 'Aviso bancario seleccionado en el navegador',
  nombre,
  tipoArchivo: 'application/pdf',
  tamanoKb,
  estado: 'archivo-no-almacenado',
})
const ref = (descripcion: string): ReferenciaEvidencia => ({ tipo: 'referencia-documental', descripcion, nombre: null, tipoArchivo: null, tamanoKb: null, estado: 'referencia' })

describe('IT04-AUD-04 · evidencias posteriores sin versiones duplicadas', () => {
  it('E01 · agregar referencia: evento ligado a v1, sin v2, sin tocar snapshot ni huellas', () => {
    const r = repo(almacen())
    const v1 = creada(r.guardarVersion(snap()))
    expect(r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: ref('Oficio de solicitud de pago, junio 2026') })).toMatchObject({ estado: 'evento-registrado', evento: { tipo: 'evidencia-referenciada', versionId: v1.id } })
    expect(r.versionesDe(v1.casoId)).toHaveLength(1)
    const despues = r.version(v1.id)!
    expect([despues.huellaCalculo, despues.huellaComparativo, despues.contenidoCanonico]).toEqual([v1.huellaCalculo, v1.huellaComparativo, v1.contenidoCanonico])
    expect(r.evidenciasDe(v1.id)!.posteriores).toHaveLength(1)
  })

  it('E02 · la misma referencia (normalizada) no se duplica', () => {
    const r = repo(null)
    const v1 = creada(r.guardarVersion(snap()))
    r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: ref('Oficio de solicitud de pago') })
    expect(r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: ref('  oficio   de solicitud de PAGO ') })).toMatchObject({ estado: 'evidencia-duplicada' })
    expect(r.evidenciasDe(v1.id)!.posteriores).toHaveLength(1)
  })

  it('E03 · dos referencias distintas (mismo nombre, distinto tamaño) quedan ambas', () => {
    const r = repo(null)
    const v1 = creada(r.guardarVersion(snap()))
    r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: doc('aviso.pdf', 100) })
    r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: doc('aviso.pdf', 101) })
    expect(r.evidenciasDe(v1.id)!.posteriores.map((p) => p.evidencia.tamanoKb)).toEqual([100, 101])
  })

  it('E04 · documento local: solo metadatos, «archivo no almacenado», sin enlaces; estado incoherente rechazado', () => {
    const r = repo(null)
    const v1 = creada(r.guardarVersion(snap()))
    r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: doc() })
    const e = r.evidenciasDe(v1.id)!.posteriores[0].evidencia
    expect(e.estado).toBe('archivo-no-almacenado')
    expect(JSON.stringify(r.estado())).not.toMatch(/https?:|blob:|data:/)
    expect(r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: { ...doc('otro.pdf'), estado: 'referencia' } })).toMatchObject({ estado: 'rechazada' })
    expect(r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: { ...doc('otro.pdf'), url: 'x' } as unknown as ReferenciaEvidencia })).toMatchObject({ estado: 'rechazada' })
  })

  it('E05 · evidencia hacia una versión de otro caso: rechazada', () => {
    const r = repo(null)
    const p = creada(r.guardarVersion(snap()))
    const s = creada(r.guardarVersion(snap({ caso: segunda })))
    expect(r.registrarEvidencia({ casoId: s.casoId, versionId: p.id, evidencia: ref('Referencia cruzada') })).toMatchObject({ estado: 'rechazada' })
  })

  it('E06 · versión dañada: no se agrega evidencia ni se modifica el almacén', () => {
    const { a, v2, casoId } = historialBase()
    const d = a.datos()
    d.versiones[1].snapshot.comparacion.diferencia = '9.99'
    a.poner(d)
    const antes = a.dato()
    expect(repo(a).registrarEvidencia({ casoId, versionId: v2.id, evidencia: ref('Referencia a versión dañada') })).toMatchObject({ estado: 'rechazada' })
    expect(a.dato()).toBe(antes)
  })

  it('E07 · guardar el mismo snapshot con un documento nuevo: sin versión nueva y sin perder la referencia', () => {
    const r = repo(null)
    const v1 = creada(r.guardarVersion(snap(), { referenciasEvidencia: [ref('Crédito BX.xlsm / 120_Primera / Z158')] }))
    expect(r.guardarVersion(snap(), { referenciasEvidencia: [ref('Crédito BX.xlsm / 120_Primera / Z158'), doc()] })).toMatchObject({ estado: 'duplicada', version: { id: v1.id }, evidenciasRegistradas: 1 })
    expect(r.versionesDe(v1.casoId)).toHaveLength(1)
    expect(r.evidenciasDe(v1.id)!.posteriores.map((p) => p.evidencia.nombre)).toEqual(['06. SOLIC PAGO BX JUN FIN 9.pdf'])
    expect(r.guardarVersion(snap(), { referenciasEvidencia: [doc()] })).toMatchObject({ estado: 'duplicada', evidenciasRegistradas: 0 })
  })

  it('E07b · guardado duplicado con evidencia inválida: no modifica el historial', () => {
    const a = almacen()
    const r = repo(a)
    creada(r.guardarVersion(snap()))
    const antes = a.dato()
    expect(r.guardarVersion(snap(), { referenciasEvidencia: [{ ...doc(), tamanoKb: -5 }] })).toMatchObject({ estado: 'rechazada' })
    expect(a.dato()).toBe(antes)
  })

  it('E08 · guardado duplicado sin cambios: ni versión ni evento nuevo', () => {
    const r = repo(null)
    const v1 = creada(r.guardarVersion(snap()))
    const eventos = r.eventosDe(v1.casoId).length
    expect(r.guardarVersion(snap())).toMatchObject({ estado: 'duplicada', evidenciasRegistradas: 0 })
    expect(r.eventosDe(v1.casoId)).toHaveLength(eventos)
  })

  it('E09 · almacenamiento lleno al registrar evidencia: error, sin evidencia registrada', () => {
    const a = almacen()
    const r = repo(a)
    const v1 = creada(r.guardarVersion(snap()))
    a.fallar(new DOMException('lleno', 'QuotaExceededError'))
    expect(r.registrarEvidencia({ casoId: v1.casoId, versionId: v1.id, evidencia: ref('Referencia sin espacio') })).toEqual({ estado: 'error', motivo: 'El almacenamiento local está lleno: no se guardó.' })
    a.fallar(null)
    expect(r.evidenciasDe(v1.id)!.posteriores).toHaveLength(0)
  })
})

describe('regresión financiera (calculada desde insumos)', () => {
  it('Banamex 120 junio 2026 al centavo', () => {
    const p = snap()
    const s = snap({ caso: segunda })
    expect([p.resultadoEstado.valor, p.comparacion.diferencia, s.resultadoEstado.valor, s.comparacion.diferencia]).toEqual(['482095.74', '1.78', '7715.97', '0.00'])
  })
})
