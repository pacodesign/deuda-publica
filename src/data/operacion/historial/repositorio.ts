/**
 * Repositorio del historial técnico (IT04). El contrato no depende de dónde se guarda: la implementación
 * del prototipo usa localStorage (solo este navegador; se puede borrar o editar desde las herramientas del
 * navegador: no es una bitácora institucional inalterable). Sin almacenamiento, funciona en memoria y lo
 * declara (persistente: false): no sobrevive a la recarga.
 *
 * Al cargar, cada registro se valida (esquema, contenido canónico, huellas recalculadas). Los dañados o de
 * esquema desconocido se reportan y no se usan, y tampoco se borran: al escribir se conservan tal cual.
 * Si el almacén completo está dañado, se bloquea el guardado en lugar de sobrescribirlo.
 */
import { congelar } from '../calculo/canonico'
import { canonicoSnapshot, verificarSnapshot, type SnapshotComparativo } from '../calculo/snapshot'
import {
  AUTOR_LOCAL,
  ETIQUETA_OBSERVACION,
  SCHEMA_REGISTRO,
  casoIdDe,
  type EventoRevision,
  type ProblemaHistorial,
  type ReferenciaEvidencia,
  type TipoObservacion,
  type VersionTecnica,
} from './tipos'

/** Almacén de texto de una sola clave. leer/escribir pueden lanzar (deshabilitado, cuota excedida). */
export interface Almacen {
  leer(): string | null
  escribir(texto: string): void
}

export const CLAVE_HISTORIAL = 'deuda-proto:historial-tecnico:v1'
const FORMATO = 'historial-tecnico-local'

export interface EstadoHistorial {
  versiones: VersionTecnica[]
  eventos: EventoRevision[]
  problemas: ProblemaHistorial[]
  /** false: en memoria; se pierde al recargar. */
  persistente: boolean
  /** Motivo por el que no se puede guardar (almacén dañado), o null. */
  bloqueado: string | null
}

export type ResultadoGuardado =
  | { estado: 'creada'; version: VersionTecnica }
  | { estado: 'duplicada'; version: VersionTecnica }
  | { estado: 'evento-registrado'; evento: EventoRevision }
  | { estado: 'rechazada'; motivo: string }
  | { estado: 'error'; motivo: string }

export interface RepositorioHistorial {
  estado(): EstadoHistorial
  versionesDe(casoId: string): VersionTecnica[]
  version(id: string): VersionTecnica | null
  ultima(casoId: string): VersionTecnica | null
  eventosDe(casoId: string): EventoRevision[]
  /** Guarda una versión técnica del snapshot. Idempotente: el mismo contenido no crea otra versión. */
  guardarVersion(snapshot: SnapshotComparativo, opciones?: { motivo?: string | null; referenciasEvidencia?: ReferenciaEvidencia[] }): ResultadoGuardado
  /** Observación sobre una versión, o seguimiento de un caso sin cálculo (versionId null). No toca el snapshot. */
  registrarObservacion(o: { casoId: string; versionId: string | null; tipo: TipoObservacion; descripcion: string; referenciaEvidencia?: string | null }): ResultadoGuardado
}

/** Por qué un snapshot no puede guardarse como versión técnica de cálculo (null si puede). */
export function motivoNoGuardable(s: SnapshotComparativo): string | null {
  const e = s.resultadoEstado.estado
  if (e === 'bloqueado') return 'El cálculo está bloqueado: no hay resultado que guardar como versión. Puedes registrar un seguimiento sin cálculo.'
  if (e === 'desactualizado') return 'El resultado está desactualizado: los insumos cambiaron. Vuelve a calcular antes de guardar.'
  if (e === 'error') return 'El cálculo terminó con error: no se guarda.'
  for (const b of [s.insumosBanco.intereses, s.insumosBanco.capital])
    if (b.disponibilidad === 'invalido' || b.disponibilidad === 'incompatible')
      return `El importe del banco (${b.concepto === 'amortizacion' ? 'capital' : 'intereses'}) es ${b.disponibilidad === 'invalido' ? 'inválido' : 'de otro contexto'}: corrígelo antes de guardar.`
  return null
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

function validarVersion(raw: unknown): { ok: VersionTecnica } | { problema: ProblemaHistorial } {
  const id = esObjeto(raw) && typeof raw.id === 'string' ? raw.id : null
  const mal = (detalle: string, tipo: ProblemaHistorial['tipo'] = 'registro-invalido') => ({ problema: { tipo, detalle, id } })
  if (!esObjeto(raw)) return mal('La versión no es un objeto.')
  if (raw.schemaVersion !== SCHEMA_REGISTRO) return mal(`Esquema de registro ${String(raw.schemaVersion)} no reconocido.`, 'esquema-desconocido')
  if (raw.tipoRegistro !== 'version-tecnica' || typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1)
    return mal('Estructura de versión no reconocida.')
  if (raw.estadoValidacionInstitucional !== 'no-disponible') return mal('Estado institucional no admitido en el prototipo.')
  const v = verificarSnapshot(raw.snapshot)
  if (v.estado === 'esquema-desconocido') return mal(v.detalle, 'esquema-desconocido')
  if (v.estado === 'invalido') return mal(v.detalle)
  const s = v.snapshot
  const casoId = casoIdDe(s.contexto)
  if (raw.casoId !== casoId || raw.id !== `${casoId}#v${raw.version}`) return mal('La identidad del registro no corresponde a su contenido.')
  if (raw.contenidoCanonico !== canonicoSnapshot(s)) return mal('El contenido canónico no coincide con el snapshot.')
  if (raw.huellaCalculo !== s.huellaCalculo || raw.huellaComparativo !== s.huellaComparativo) return mal('Las huellas del registro no coinciden con el snapshot.')
  if (typeof raw.creadoEn !== 'string' || !Array.isArray(raw.referenciasEvidencia)) return mal('Faltan datos del registro.')
  return { ok: congelar({ ...(structuredClone(raw) as unknown as VersionTecnica), snapshot: s }) }
}

function validarEvento(raw: unknown): { ok: EventoRevision } | { problema: ProblemaHistorial } {
  const id = esObjeto(raw) && typeof raw.id === 'string' ? raw.id : null
  if (!esObjeto(raw)) return { problema: { tipo: 'registro-invalido', detalle: 'El evento no es un objeto.', id } }
  if (raw.schemaVersion !== SCHEMA_REGISTRO) return { problema: { tipo: 'esquema-desconocido', detalle: `Esquema de evento ${String(raw.schemaVersion)} no reconocido.`, id } }
  const tipos = ['version-guardada', 'nueva-version', 'observacion', 'seguimiento-sin-calculo']
  if (typeof raw.casoId !== 'string' || typeof raw.descripcion !== 'string' || !tipos.includes(raw.tipo as string) || typeof raw.creadoEn !== 'string' || raw.autor !== AUTOR_LOCAL)
    return { problema: { tipo: 'registro-invalido', detalle: 'Evento con estructura no reconocida.', id } }
  return { ok: congelar(structuredClone(raw) as unknown as EventoRevision) }
}

export function crearRepositorioHistorial(almacen: Almacen | null, reloj: () => Date = () => new Date()): RepositorioHistorial {
  let enMemoria = ''
  const io: Almacen = almacen ?? { leer: () => enMemoria || null, escribir: (t) => (enMemoria = t) }
  const persistente = almacen !== null

  function cargar(): EstadoHistorial & { crudo: { versiones: unknown[]; eventos: unknown[] } } {
    const vacio = { versiones: [], eventos: [], problemas: [] as ProblemaHistorial[], persistente, bloqueado: null as string | null, crudo: { versiones: [] as unknown[], eventos: [] as unknown[] } }
    let texto: string | null
    try {
      texto = io.leer()
    } catch {
      return { ...vacio, bloqueado: 'No se puede leer el almacenamiento local del navegador.' }
    }
    if (!texto) return vacio
    let datos: unknown
    try {
      datos = JSON.parse(texto)
    } catch {
      const p: ProblemaHistorial = { tipo: 'almacenamiento-danado', detalle: 'El historial local no es JSON válido.', id: null }
      return { ...vacio, problemas: [p], bloqueado: 'El historial local está dañado; no se sobrescribe. Revisa o respalda el almacenamiento del navegador.' }
    }
    if (!esObjeto(datos) || datos.formato !== FORMATO || !Array.isArray(datos.versiones) || !Array.isArray(datos.eventos)) {
      const p: ProblemaHistorial = { tipo: 'almacenamiento-danado', detalle: 'El historial local no tiene el formato esperado.', id: null }
      return { ...vacio, problemas: [p], bloqueado: 'El historial local tiene un formato desconocido; no se sobrescribe.' }
    }
    const problemas: ProblemaHistorial[] = []
    const versiones: VersionTecnica[] = []
    const eventos: EventoRevision[] = []
    for (const r of datos.versiones) {
      const v = validarVersion(r)
      if ('ok' in v) versiones.push(v.ok)
      else problemas.push(v.problema)
    }
    for (const r of datos.eventos) {
      const e = validarEvento(r)
      if ('ok' in e) eventos.push(e.ok)
      else problemas.push(e.problema)
    }
    return { versiones, eventos, problemas, persistente, bloqueado: null, crudo: { versiones: datos.versiones, eventos: datos.eventos } }
  }

  /** Agrega sin reescribir lo existente: los registros dañados se conservan tal cual. */
  function agregar(nuevas: { versiones?: VersionTecnica[]; eventos?: EventoRevision[] }): string | null {
    const actual = cargar()
    if (actual.bloqueado) return actual.bloqueado
    const datos = {
      formato: FORMATO,
      versiones: [...actual.crudo.versiones, ...(nuevas.versiones ?? [])],
      eventos: [...actual.crudo.eventos, ...(nuevas.eventos ?? [])],
    }
    try {
      io.escribir(JSON.stringify(datos))
      return null
    } catch (e) {
      const cuota = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)
      return cuota ? 'El almacenamiento local está lleno: no se guardó.' : 'No se pudo escribir en el almacenamiento local: no se guardó.'
    }
  }

  const versionesDe = (casoId: string) => cargar().versiones.filter((v) => v.casoId === casoId).sort((a, b) => a.version - b.version)
  const eventosDe = (casoId: string) => cargar().eventos.filter((e) => e.casoId === casoId)
  const nuevoEvento = (casoId: string, datos: Omit<EventoRevision, 'id' | 'schemaVersion' | 'casoId' | 'creadoEn' | 'autor'>): EventoRevision => ({
    id: `${casoId}#e${eventosDe(casoId).length + 1}`,
    schemaVersion: SCHEMA_REGISTRO,
    casoId,
    creadoEn: reloj().toISOString(),
    autor: AUTOR_LOCAL,
    ...datos,
  })

  return {
    estado: () => {
      const { crudo: _crudo, ...estado } = cargar()
      return estado
    },
    versionesDe,
    version: (id) => cargar().versiones.find((v) => v.id === id) ?? null,
    ultima: (casoId) => versionesDe(casoId).at(-1) ?? null,
    eventosDe,

    guardarVersion(snapshot, opciones = {}) {
      const noGuardable = motivoNoGuardable(snapshot)
      if (noGuardable) return { estado: 'rechazada', motivo: noGuardable }
      const verificado = verificarSnapshot(snapshot)
      if (verificado.estado !== 'valido') return { estado: 'rechazada', motivo: `Snapshot no válido: ${verificado.detalle}` }
      const s = verificado.snapshot
      const casoId = casoIdDe(s.contexto)
      const contenidoCanonico = canonicoSnapshot(s)
      const previas = versionesDe(casoId)
      // Idempotencia: misma huella Y mismo contenido canónico (no se confía solo en la huella).
      const igual = previas.find((v) => v.huellaComparativo === s.huellaComparativo && v.contenidoCanonico === contenidoCanonico)
      if (igual) return { estado: 'duplicada', version: igual }
      const anterior = previas.at(-1) ?? null
      const motivo = opciones.motivo?.trim() || null
      if (anterior && !motivo) return { estado: 'rechazada', motivo: `Indica el motivo del cambio respecto de v${anterior.version}.` }
      const numero = (anterior?.version ?? 0) + 1
      const version: VersionTecnica = {
        id: `${casoId}#v${numero}`,
        schemaVersion: SCHEMA_REGISTRO,
        tipoRegistro: 'version-tecnica',
        casoId,
        naturaleza: s.naturaleza,
        contexto: { naturaleza: s.contexto.naturaleza, creditoId: s.contexto.creditoId, identidadDocumentalId: s.contexto.identidadDocumentalId, disposicion: s.contexto.disposicion, periodoOperativo: s.contexto.periodoOperativo },
        version: numero,
        estadoCalculo: s.resultadoEstado.estado,
        estadoComparacion: s.comparacion.estado,
        estadoValidacionInstitucional: 'no-disponible',
        snapshot: s,
        huellaCalculo: s.huellaCalculo,
        huellaComparativo: s.huellaComparativo,
        contenidoCanonico,
        creadoEn: reloj().toISOString(),
        versionAnteriorId: anterior?.id ?? null,
        motivoCambio: motivo,
        referenciasEvidencia: structuredClone(opciones.referenciasEvidencia ?? []),
      }
      const evento = nuevoEvento(casoId, {
        versionId: version.id,
        tipo: anterior ? 'nueva-version' : 'version-guardada',
        descripcion: anterior ? `Nueva versión v${numero} respecto de v${anterior.version}. Motivo: ${motivo}` : `Versión técnica v1 guardada.`,
        tipoObservacion: null,
        referenciaEvidencia: null,
        versionAnteriorId: anterior?.id ?? null,
      })
      const error = agregar({ versiones: [version], eventos: [evento] })
      if (error) return { estado: 'error', motivo: error }
      return { estado: 'creada', version: congelar(version) }
    },

    registrarObservacion(o) {
      const descripcion = o.descripcion.trim()
      if (descripcion.length < 3) return { estado: 'rechazada', motivo: 'Escribe una descripción de la observación.' }
      if (descripcion.length > 2000) return { estado: 'rechazada', motivo: 'La observación supera 2000 caracteres.' }
      if (!(o.tipo in ETIQUETA_OBSERVACION)) return { estado: 'rechazada', motivo: 'Tipo de observación no reconocido.' }
      if (o.versionId !== null) {
        const v = versionesDe(o.casoId).find((x) => x.id === o.versionId)
        if (!v) return { estado: 'rechazada', motivo: 'La versión no existe en este caso.' }
      }
      const evento = nuevoEvento(o.casoId, {
        versionId: o.versionId,
        tipo: o.versionId === null ? 'seguimiento-sin-calculo' : 'observacion',
        descripcion,
        tipoObservacion: o.tipo,
        referenciaEvidencia: o.referenciaEvidencia?.trim() || null,
        versionAnteriorId: null,
      })
      const error = agregar({ eventos: [evento] })
      if (error) return { estado: 'error', motivo: error }
      return { estado: 'evento-registrado', evento: congelar(evento) }
    },
  }
}

/** Almacén sobre localStorage del navegador, o null si no está disponible (el repositorio cae a memoria). */
export function almacenLocal(clave = CLAVE_HISTORIAL): Almacen | null {
  try {
    const ls = window.localStorage
    const prueba = `${clave}:prueba`
    ls.setItem(prueba, '1')
    ls.removeItem(prueba)
    return { leer: () => ls.getItem(clave), escribir: (t) => ls.setItem(clave, t) }
  } catch {
    return null
  }
}

let compartido: RepositorioHistorial | null = null

/** Repositorio único del prototipo (localStorage, o memoria si no está disponible). */
export function repositorioLocal(): RepositorioHistorial {
  compartido ??= crearRepositorioHistorial(almacenLocal())
  return compartido
}
