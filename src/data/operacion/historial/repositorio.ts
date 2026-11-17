/**
 * Repositorio del historial técnico (IT04 + correctivo). El contrato no depende de dónde se guarda: la
 * implementación del prototipo usa localStorage (solo este navegador; se puede borrar o editar desde las
 * herramientas del navegador: no es una bitácora institucional inalterable). Sin almacenamiento, funciona en
 * memoria y lo declara (persistente: false).
 *
 * Integridad:
 * - Cada registro se valida (esquema, campos, contenido canónico, huellas) y luego sus relaciones (versión
 *   anterior del mismo caso y anterior en número y fecha; eventos ligados a una versión válida del caso).
 * - Los registros dañados se reportan, no se usan y se conservan tal cual al escribir.
 * - Los IDs presentes en el almacén, válidos o no, quedan reservados: nunca se reutilizan.
 * - Fail-closed: un caso con versiones dañadas no admite versiones nuevas; si una versión dañada no puede
 *   atribuirse a un caso, ningún caso admite versiones nuevas. Las observaciones y evidencias siguen
 *   permitidas sobre versiones válidas (sus IDs también se reservan).
 * - Cada operación lee una vez y escribe una vez (versión y su evento juntos). Si el almacén cambió entre la
 *   lectura y la escritura (otra pestaña), no se escribe. No hay garantías de concurrencia multiusuario.
 */
import { congelar } from '../calculo/canonico'
import { canonicoSnapshot, verificarSnapshot, type SnapshotComparativo } from '../calculo/snapshot'
import type { Naturaleza } from '../calculo/tipos'
import {
  AUTOR_LOCAL,
  ESQUEMAS_EVENTO_LEGIBLES,
  ETIQUETA_OBSERVACION,
  SCHEMA_EVENTO,
  SCHEMA_REGISTRO,
  TIPOS_EVENTO,
  casoIdDe,
  claveEvidencia,
  problemaEvidencia,
  type EventoRevision,
  type ProblemaHistorial,
  type ReferenciaEvidencia,
  type TipoEvento,
  type TipoObservacion,
  type VersionTecnica,
} from './tipos'
import { claveAlmacen, notificarPrueba } from '@/pruebas/espacio'

/** Almacén de texto de una sola clave. leer/escribir pueden lanzar (deshabilitado, cuota excedida). */
export interface Almacen {
  leer(): string | null
  escribir(texto: string): void
}

export const CLAVE_HISTORIAL = claveAlmacen('deuda-proto:historial-tecnico:v1')
const FORMATO = 'historial-tecnico-local'

export interface EstadoHistorial {
  versiones: VersionTecnica[]
  eventos: EventoRevision[]
  problemas: ProblemaHistorial[]
  /** false: en memoria; se pierde al recargar. */
  persistente: boolean
  /** Motivo por el que no se puede escribir nada (almacén dañado o ilegible), o null. */
  bloqueado: string | null
  /** Casos con versiones dañadas: no admiten versiones nuevas. */
  casosBloqueados: string[]
  /** Hay versiones dañadas que no pueden atribuirse a un caso: ningún caso admite versiones nuevas. */
  versionesNoAtribuibles: boolean
}

export type ResultadoGuardado =
  | { estado: 'creada'; version: VersionTecnica }
  | { estado: 'duplicada'; version: VersionTecnica; evidenciasRegistradas: number }
  | { estado: 'evento-registrado'; evento: EventoRevision }
  | { estado: 'evidencia-duplicada'; version: VersionTecnica }
  | { estado: 'rechazada'; motivo: string }
  | { estado: 'historial-inconsistente'; motivo: string }
  | { estado: 'conflicto'; motivo: string }
  | { estado: 'error'; motivo: string }

export interface EvidenciasVersion {
  /** Registradas al crear la versión. */
  iniciales: ReferenciaEvidencia[]
  /** Incorporadas después mediante eventos 'evidencia-referenciada'. */
  posteriores: { evento: EventoRevision; evidencia: ReferenciaEvidencia }[]
}

export interface RepositorioHistorial {
  estado(): EstadoHistorial
  versionesDe(casoId: string): VersionTecnica[]
  version(id: string): VersionTecnica | null
  ultima(casoId: string): VersionTecnica | null
  eventosDe(casoId: string): EventoRevision[]
  evidenciasDe(versionId: string): EvidenciasVersion | null
  /** Motivo por el que el caso no admite versiones nuevas, o null. */
  bloqueoVersiones(casoId: string): string | null
  /**
   * Guarda una versión técnica del snapshot. Idempotente: el mismo contenido no crea otra versión; si trae
   * referencias de evidencia nuevas, se registran como eventos de la versión existente.
   */
  guardarVersion(snapshot: SnapshotComparativo, opciones?: { motivo?: string | null; referenciasEvidencia?: ReferenciaEvidencia[] }): ResultadoGuardado
  /** Observación sobre una versión, o seguimiento de un caso sin cálculo (versionId null). No toca el snapshot. */
  registrarObservacion(o: { casoId: string; versionId: string | null; tipo: TipoObservacion; descripcion: string; referenciaEvidencia?: string | null }): ResultadoGuardado
  /** Referencia de evidencia agregada a una versión existente. No crea versión ni cambia el snapshot. */
  registrarEvidencia(o: { casoId: string; versionId: string; evidencia: ReferenciaEvidencia }): ResultadoGuardado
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

export const MENSAJE_CASO_BLOQUEADO =
  'El historial contiene registros de este caso que no pudieron verificarse. Para evitar inconsistencias, se ha restringido el guardado de nuevas versiones en este caso.'
export const MENSAJE_NO_ATRIBUIBLES =
  'El historial contiene versiones dañadas que no se pueden atribuir a un caso. Para evitar inconsistencias, se ha restringido el guardado de nuevas versiones.'

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const esFechaIso = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(x) && !Number.isNaN(Date.parse(x))
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Caso al que se puede atribuir un registro crudo: casoId textual y un id con su prefijo. */
function atribuir(raw: unknown, sufijo: 'v' | 'e'): string | null {
  if (!esObjeto(raw) || typeof raw.casoId !== 'string' || typeof raw.id !== 'string') return null
  return new RegExp(`^${escapar(raw.casoId)}#${sufijo}\\d+$`).test(raw.id) ? raw.casoId : null
}

type Validacion<T> = { ok: T } | { problema: string; tipo?: ProblemaHistorial['tipo'] }

function validarVersion(raw: unknown): Validacion<VersionTecnica> {
  if (!esObjeto(raw)) return { problema: 'La versión no es un objeto.' }
  if (raw.schemaVersion !== SCHEMA_REGISTRO) return { problema: `Esquema de registro ${String(raw.schemaVersion)} no reconocido.`, tipo: 'esquema-desconocido' }
  if (raw.tipoRegistro !== 'version-tecnica' || typeof raw.version !== 'number' || !Number.isInteger(raw.version) || raw.version < 1)
    return { problema: 'Estructura de versión no reconocida.' }
  if (raw.estadoValidacionInstitucional !== 'no-disponible') return { problema: 'Estado institucional no admitido en el prototipo.' }
  const v = verificarSnapshot(raw.snapshot)
  if (v.estado === 'esquema-desconocido') return { problema: v.detalle, tipo: 'esquema-desconocido' }
  if (v.estado === 'invalido') return { problema: v.detalle }
  const s = v.snapshot
  const casoId = casoIdDe(s.contexto)
  if (raw.casoId !== casoId || raw.id !== `${casoId}#v${raw.version}`) return { problema: 'La identidad del registro no corresponde a su contenido.' }
  if (raw.naturaleza !== s.naturaleza) return { problema: 'La naturaleza del registro no coincide con la del snapshot.' }
  const c = raw.contexto
  if (
    !esObjeto(c) ||
    c.naturaleza !== s.contexto.naturaleza ||
    c.creditoId !== s.contexto.creditoId ||
    c.identidadDocumentalId !== s.contexto.identidadDocumentalId ||
    c.disposicion !== s.contexto.disposicion ||
    c.periodoOperativo !== s.contexto.periodoOperativo ||
    Object.keys(c).length !== 5
  )
    return { problema: 'El contexto del registro no coincide con el del snapshot.' }
  if (raw.estadoCalculo !== s.resultadoEstado.estado) return { problema: 'El estado del cálculo del registro no coincide con el snapshot.' }
  if (raw.estadoComparacion !== s.comparacion.estado) return { problema: 'El estado de la comparación del registro no coincide con el snapshot.' }
  if (raw.contenidoCanonico !== canonicoSnapshot(s)) return { problema: 'El contenido canónico no coincide con el snapshot.' }
  if (raw.huellaCalculo !== s.huellaCalculo || raw.huellaComparativo !== s.huellaComparativo) return { problema: 'Las huellas del registro no coinciden con el snapshot.' }
  if (!esFechaIso(raw.creadoEn)) return { problema: 'Fecha de creación no válida.' }
  if (raw.versionAnteriorId !== null && typeof raw.versionAnteriorId !== 'string') return { problema: 'Versión anterior no válida.' }
  if (raw.versionAnteriorId === raw.id) return { problema: 'La versión se referencia a sí misma como anterior (relación circular).', tipo: 'relacion-invalida' }
  if (raw.motivoCambio !== null && (typeof raw.motivoCambio !== 'string' || !raw.motivoCambio.trim() || raw.motivoCambio.length > 2000)) return { problema: 'Motivo de cambio no válido.' }
  if (!Array.isArray(raw.referenciasEvidencia)) return { problema: 'Referencias de evidencia no válidas.' }
  for (const e of raw.referenciasEvidencia) {
    const p = problemaEvidencia(e)
    if (p) return { problema: `Evidencia de la versión no válida: ${p}` }
  }
  return { ok: congelar({ ...(structuredClone(raw) as unknown as VersionTecnica), snapshot: s }) }
}

/**
 * Metadatos que admite cada tipo de evento (true = obligatorio, false = debe ser null). referenciaEvidencia
 * es opcional donde se admite. La evidencia estructurada solo existe en 'evidencia-referenciada'.
 */
const INVARIANTES_EVENTO: Record<TipoEvento, { versionId: boolean; versionAnteriorId: boolean; tipoObservacion: boolean; referenciaEvidencia: boolean }> = {
  'version-guardada': { versionId: true, versionAnteriorId: false, tipoObservacion: false, referenciaEvidencia: false },
  'nueva-version': { versionId: true, versionAnteriorId: true, tipoObservacion: false, referenciaEvidencia: false },
  observacion: { versionId: true, versionAnteriorId: false, tipoObservacion: true, referenciaEvidencia: true },
  'seguimiento-sin-calculo': { versionId: false, versionAnteriorId: false, tipoObservacion: true, referenciaEvidencia: true },
  'evidencia-referenciada': { versionId: true, versionAnteriorId: false, tipoObservacion: false, referenciaEvidencia: false },
}

function validarEvento(raw: unknown): Validacion<EventoRevision> {
  if (!esObjeto(raw)) return { problema: 'El evento no es un objeto.' }
  if (!(ESQUEMAS_EVENTO_LEGIBLES as readonly unknown[]).includes(raw.schemaVersion)) return { problema: `Esquema de evento ${String(raw.schemaVersion)} no reconocido.`, tipo: 'esquema-desconocido' }
  if (typeof raw.casoId !== 'string' || typeof raw.id !== 'string' || !new RegExp(`^${escapar(raw.casoId)}#e\\d+$`).test(raw.id)) return { problema: 'Identidad del evento no válida.' }
  if (!TIPOS_EVENTO.includes(raw.tipo as never)) return { problema: 'Tipo de evento no reconocido.' }
  if (raw.autor !== AUTOR_LOCAL) return { problema: 'Autoría del evento no admitida (solo usuario local no autenticado).' }
  if (!esFechaIso(raw.creadoEn)) return { problema: 'Fecha del evento no válida.' }
  if (typeof raw.descripcion !== 'string' || !raw.descripcion.trim() || raw.descripcion.length > 2000) return { problema: 'Descripción del evento no válida.' }
  if (raw.versionId !== null && typeof raw.versionId !== 'string') return { problema: 'Versión del evento no válida.' }
  if (raw.versionAnteriorId !== null && typeof raw.versionAnteriorId !== 'string') return { problema: 'Versión anterior del evento no válida.' }
  if (raw.tipoObservacion !== null && !((raw.tipoObservacion as string) in ETIQUETA_OBSERVACION)) return { problema: 'Tipo de observación no reconocido.' }
  if (raw.referenciaEvidencia !== null && (typeof raw.referenciaEvidencia !== 'string' || raw.referenciaEvidencia.length > 500)) return { problema: 'Referencia de evidencia del evento no válida.' }
  // Invariantes por tipo (IT05, P2 heredado): cada tipo admite solo los metadatos que le corresponden.
  const regla = INVARIANTES_EVENTO[raw.tipo as TipoEvento]
  if ((raw.versionId !== null) !== regla.versionId) return { problema: `Un evento «${raw.tipo}» ${regla.versionId ? 'debe' : 'no puede'} ligarse a una versión.` }
  if ((raw.versionAnteriorId !== null) !== regla.versionAnteriorId) return { problema: `Un evento «${raw.tipo}» ${regla.versionAnteriorId ? 'debe' : 'no puede'} indicar versión anterior.` }
  if ((raw.tipoObservacion !== null) !== regla.tipoObservacion) return { problema: 'El tipo de observación no corresponde al tipo de evento.' }
  if (raw.referenciaEvidencia !== null && !regla.referenciaEvidencia) return { problema: `Un evento «${raw.tipo}» no lleva referencia de evidencia en texto.` }
  if (raw.schemaVersion === 1) {
    if ('evidencia' in raw || raw.tipo === 'evidencia-referenciada') return { problema: 'Un evento de esquema 1 no puede llevar evidencia.' }
  } else {
    if (!('evidencia' in raw)) return { problema: 'Falta el campo evidencia (esquema 2).' }
    if (raw.tipo === 'evidencia-referenciada') {
      const p = problemaEvidencia(raw.evidencia)
      if (p) return { problema: `Evidencia del evento no válida: ${p}` }
    } else if (raw.evidencia !== null) return { problema: 'Solo los eventos de evidencia llevan evidencia.' }
  }
  return { ok: congelar(structuredClone(raw) as unknown as EventoRevision) }
}

interface Carga extends EstadoHistorial {
  texto: string | null
  crudo: { versiones: unknown[]; eventos: unknown[] }
  ocupadosVersion: Set<string>
  ocupadosEvento: Set<string>
}

/**
 * Naturalezas que admite cada historial. El historial técnico de IT04 (documental y operación) y el de la
 * simulación DEMO (IT07) viven en claves distintas y cada uno rechaza las versiones del otro universo: una
 * versión de simulación nunca aparece en el historial ni en los reportes documentales, y viceversa.
 */
export const NATURALEZAS_HISTORIAL_TECNICO: readonly Naturaleza[] = ['documental', 'operacion']

export function crearRepositorioHistorial(
  almacen: Almacen | null,
  reloj: () => Date = () => new Date(),
  naturalezas: readonly Naturaleza[] = NATURALEZAS_HISTORIAL_TECNICO,
): RepositorioHistorial {
  let enMemoria = ''
  const io: Almacen = almacen ?? { leer: () => enMemoria || null, escribir: (t) => (enMemoria = t) }
  const persistente = almacen !== null

  function cargar(): Carga {
    const vacio: Carga = {
      versiones: [],
      eventos: [],
      problemas: [],
      persistente,
      bloqueado: null,
      casosBloqueados: [],
      versionesNoAtribuibles: false,
      texto: null,
      crudo: { versiones: [], eventos: [] },
      ocupadosVersion: new Set(),
      ocupadosEvento: new Set(),
    }
    let texto: string | null
    try {
      texto = io.leer()
    } catch {
      return { ...vacio, bloqueado: 'No se puede leer el almacenamiento local del navegador.' }
    }
    if (!texto) return vacio
    const danado = (detalle: string, bloqueado: string): Carga => ({
      ...vacio,
      texto,
      problemas: [{ tipo: 'almacenamiento-danado', detalle, id: null, casoId: null, registro: 'almacen' }],
      bloqueado,
    })
    let datos: unknown
    try {
      datos = JSON.parse(texto)
    } catch {
      return danado('El historial local no es JSON válido.', 'El historial local está dañado; no se sobrescribe. Revisa o respalda el almacenamiento del navegador.')
    }
    if (!esObjeto(datos) || datos.formato !== FORMATO || !Array.isArray(datos.versiones) || !Array.isArray(datos.eventos))
      return danado('El historial local no tiene el formato esperado.', 'El historial local tiene un formato desconocido; no se sobrescribe.')

    const problemas: ProblemaHistorial[] = []
    // IDs ocupados: todos los presentes en el almacén, válidos o no. Nunca se liberan.
    const cuenta = (lista: unknown[]) => {
      const m = new Map<string, number>()
      for (const r of lista) if (esObjeto(r) && typeof r.id === 'string') m.set(r.id, (m.get(r.id) ?? 0) + 1)
      return m
    }
    const cuentaV = cuenta(datos.versiones)
    const cuentaE = cuenta(datos.eventos)

    // Versiones: campos y contenido.
    const validas = new Map<string, VersionTecnica>()
    const casosBloqueados = new Set<string>()
    let versionesNoAtribuibles = false
    const problemaVersion = (raw: unknown, detalle: string, tipo: ProblemaHistorial['tipo']) => {
      const casoId = atribuir(raw, 'v')
      if (casoId) casosBloqueados.add(casoId)
      else versionesNoAtribuibles = true
      problemas.push({ tipo, detalle, id: esObjeto(raw) && typeof raw.id === 'string' ? raw.id : null, casoId, registro: 'version' })
    }
    for (const raw of datos.versiones) {
      if (esObjeto(raw) && typeof raw.id === 'string' && (cuentaV.get(raw.id) ?? 0) > 1) {
        problemaVersion(raw, `El ID ${raw.id} aparece más de una vez: ninguno de esos registros se usa.`, 'id-duplicado')
        continue
      }
      const v = validarVersion(raw)
      if ('ok' in v && !naturalezas.includes(v.ok.naturaleza)) problemaVersion(raw, `Versión de naturaleza «${v.ok.naturaleza}» en un historial que no la admite: no se usa.`, 'registro-invalido')
      else if ('ok' in v) validas.set(v.ok.id, v.ok)
      else problemaVersion(raw, v.problema, v.tipo ?? 'registro-invalido')
    }
    // Versiones: relaciones (hasta estabilizar: excluir una versión puede invalidar a la siguiente).
    let cambio = true
    while (cambio) {
      cambio = false
      for (const v of [...validas.values()]) {
        const ant = v.versionAnteriorId ? validas.get(v.versionAnteriorId) : null
        const motivo =
          v.version === 1
            ? v.versionAnteriorId !== null
              ? 'La v1 no puede tener versión anterior.'
              : null
            : !v.versionAnteriorId
              ? `La v${v.version} no indica versión anterior.`
              : !ant
                ? 'La versión anterior no existe o no es válida.'
                : ant.casoId !== v.casoId
                  ? 'La versión anterior pertenece a otro caso.'
                  : ant.version >= v.version
                    ? 'La versión anterior no es anterior en número.'
                    : ant.creadoEn > v.creadoEn
                      ? 'La versión anterior es posterior en fecha.'
                      : null
        if (motivo) {
          validas.delete(v.id)
          problemaVersion(v, motivo, 'relacion-invalida')
          cambio = true
        }
      }
    }

    // Eventos: campos y relación con versiones válidas del mismo caso.
    const eventos: EventoRevision[] = []
    for (const raw of datos.eventos) {
      const id = esObjeto(raw) && typeof raw.id === 'string' ? raw.id : null
      const casoId = atribuir(raw, 'e')
      const problema = (detalle: string, tipo: ProblemaHistorial['tipo']) => problemas.push({ tipo, detalle, id, casoId, registro: 'evento' })
      if (id && (cuentaE.get(id) ?? 0) > 1) {
        problema(`El ID ${id} aparece más de una vez: ninguno de esos eventos se usa.`, 'id-duplicado')
        continue
      }
      const e = validarEvento(raw)
      if (!('ok' in e)) {
        problema(e.problema, e.tipo ?? 'registro-invalido')
        continue
      }
      const ev = e.ok
      const version = ev.versionId ? validas.get(ev.versionId) : null
      const rel =
        ev.tipo === 'seguimiento-sin-calculo'
          ? ev.versionId !== null
            ? 'Un seguimiento sin cálculo no se liga a una versión.'
            : null
          : !ev.versionId
            ? 'El evento no indica su versión.'
            : !version
              ? 'El evento se refiere a una versión inexistente o no válida.'
              : version.casoId !== ev.casoId
                ? 'El evento se refiere a una versión de otro caso.'
                : ev.tipo === 'version-guardada' && version.version !== 1
                  ? 'El evento de primera versión no corresponde a una v1.'
                  : ev.tipo === 'nueva-version' && (version.version === 1 || ev.versionAnteriorId !== version.versionAnteriorId)
                    ? 'El evento de nueva versión no corresponde a la relación de la versión.'
                    : null
      if (rel) problema(rel, 'relacion-invalida')
      else eventos.push(ev)
    }

    return {
      versiones: [...validas.values()],
      eventos,
      problemas,
      persistente,
      bloqueado: null,
      casosBloqueados: [...casosBloqueados],
      versionesNoAtribuibles,
      texto,
      crudo: { versiones: datos.versiones, eventos: datos.eventos },
      ocupadosVersion: new Set(cuentaV.keys()),
      ocupadosEvento: new Set(cuentaE.keys()),
    }
  }

  const versionesDeCarga = (c: Carga, casoId: string) => c.versiones.filter((v) => v.casoId === casoId).sort((a, b) => a.version - b.version)
  const bloqueoDeCarga = (c: Carga, casoId: string): string | null =>
    c.bloqueado ?? (c.versionesNoAtribuibles ? MENSAJE_NO_ATRIBUIBLES : c.casosBloqueados.includes(casoId) ? MENSAJE_CASO_BLOQUEADO : null)

  /** Siguiente número de versión: mayor que cualquier versión del caso presente en el almacén (válida o no). */
  function siguienteVersion(c: Carga, casoId: string): number {
    const re = new RegExp(`^${escapar(casoId)}#v(\\d+)$`)
    let max = 0
    for (const id of c.ocupadosVersion) {
      const m = re.exec(id)
      if (m) max = Math.max(max, Number(m[1]))
    }
    return max + 1
  }

  /** Reserva IDs de evento del caso sin reutilizar ninguno presente en el almacén. */
  function reservarEventos(c: Carga, casoId: string, cantidad: number): string[] {
    const re = new RegExp(`^${escapar(casoId)}#e(\\d+)$`)
    let max = 0
    for (const id of c.ocupadosEvento) {
      const m = re.exec(id)
      if (m) max = Math.max(max, Number(m[1]))
    }
    return Array.from({ length: cantidad }, (_, i) => `${casoId}#e${max + i + 1}`)
  }

  const evento = (id: string, casoId: string, datos: Omit<EventoRevision, 'id' | 'schemaVersion' | 'casoId' | 'creadoEn' | 'autor'>): EventoRevision => ({
    id,
    schemaVersion: SCHEMA_EVENTO,
    casoId,
    creadoEn: reloj().toISOString(),
    autor: AUTOR_LOCAL,
    ...datos,
  })

  /**
   * Escribe en una sola actualización todo lo nuevo de una operación, conservando los registros existentes
   * (también los dañados). No escribe si el almacén cambió desde la lectura o si algún ID ya existe.
   */
  function escribir(c: Carga, nuevas: { versiones?: VersionTecnica[]; eventos?: EventoRevision[] }): ResultadoGuardado | null {
    if (c.bloqueado) return { estado: 'historial-inconsistente', motivo: c.bloqueado }
    const ids = [...(nuevas.versiones ?? []).map((v) => v.id), ...(nuevas.eventos ?? []).map((e) => e.id)]
    if (new Set(ids).size !== ids.length || (nuevas.versiones ?? []).some((v) => c.ocupadosVersion.has(v.id)) || (nuevas.eventos ?? []).some((e) => c.ocupadosEvento.has(e.id)))
      return { estado: 'historial-inconsistente', motivo: 'El identificador generado ya existe en el historial: no se guardó.' }
    try {
      if (io.leer() !== c.texto) return { estado: 'conflicto', motivo: 'El historial local cambió durante la operación (posiblemente en otra pestaña). No se guardó; vuelve a intentarlo.' }
      io.escribir(JSON.stringify({ formato: FORMATO, versiones: [...c.crudo.versiones, ...(nuevas.versiones ?? [])], eventos: [...c.crudo.eventos, ...(nuevas.eventos ?? [])] }))
      return null
    } catch (e) {
      const cuota = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)
      return { estado: 'error', motivo: cuota ? 'El almacenamiento local está lleno: no se guardó.' : 'No se pudo escribir en el almacenamiento local: no se guardó.' }
    }
  }

  function evidenciasDeCarga(c: Carga, versionId: string): EvidenciasVersion | null {
    const v = c.versiones.find((x) => x.id === versionId)
    if (!v) return null
    return {
      iniciales: v.referenciasEvidencia,
      posteriores: c.eventos.filter((e) => e.versionId === versionId && e.tipo === 'evidencia-referenciada' && e.evidencia).map((e) => ({ evento: e, evidencia: e.evidencia! })),
    }
  }

  /** Evidencias válidas y aún no registradas en la versión (sin duplicar dentro de la misma lista). */
  function evidenciasNuevas(c: Carga, versionId: string, lista: ReferenciaEvidencia[]): ReferenciaEvidencia[] {
    const ev = evidenciasDeCarga(c, versionId)!
    const vistas = new Set([...ev.iniciales, ...ev.posteriores.map((p) => p.evidencia)].map(claveEvidencia))
    const nuevas: ReferenciaEvidencia[] = []
    for (const e of lista) {
      const k = claveEvidencia(e)
      if (!vistas.has(k)) {
        vistas.add(k)
        nuevas.push(e)
      }
    }
    return nuevas
  }

  const eventosEvidencia = (c: Carga, version: VersionTecnica, lista: ReferenciaEvidencia[]) =>
    reservarEventos(c, version.casoId, lista.length).map((id, i) =>
      evento(id, version.casoId, {
        versionId: version.id,
        tipo: 'evidencia-referenciada',
        descripcion: `Referencia de evidencia agregada a v${version.version}: ${lista[i].descripcion}`,
        tipoObservacion: null,
        referenciaEvidencia: null,
        versionAnteriorId: null,
        evidencia: structuredClone(lista[i]),
      }),
    )

  const validarLista = (lista: ReferenciaEvidencia[]): string | null => {
    for (const e of lista) {
      const p = problemaEvidencia(e)
      if (p) return p
    }
    return null
  }

  return {
    estado: () => {
      const { texto: _t, crudo: _c, ocupadosVersion: _ov, ocupadosEvento: _oe, ...estado } = cargar()
      return estado
    },
    versionesDe: (casoId) => versionesDeCarga(cargar(), casoId),
    version: (id) => cargar().versiones.find((v) => v.id === id) ?? null,
    ultima: (casoId) => versionesDeCarga(cargar(), casoId).at(-1) ?? null,
    eventosDe: (casoId) => cargar().eventos.filter((e) => e.casoId === casoId),
    evidenciasDe: (versionId) => evidenciasDeCarga(cargar(), versionId),
    bloqueoVersiones: (casoId) => bloqueoDeCarga(cargar(), casoId),

    guardarVersion(snapshot, opciones = {}) {
      const noGuardable = motivoNoGuardable(snapshot)
      if (noGuardable) return { estado: 'rechazada', motivo: noGuardable }
      const verificado = verificarSnapshot(snapshot)
      if (verificado.estado !== 'valido') return { estado: 'rechazada', motivo: `Snapshot no válido: ${verificado.detalle}` }
      const referencias = opciones.referenciasEvidencia ?? []
      const evidenciaInvalida = validarLista(referencias)
      if (evidenciaInvalida) return { estado: 'rechazada', motivo: `Evidencia no válida: ${evidenciaInvalida}` }
      const s = verificado.snapshot
      if (!naturalezas.includes(s.naturaleza)) return { estado: 'rechazada', motivo: `Este historial no admite versiones de naturaleza «${s.naturaleza}».` }
      const casoId = casoIdDe(s.contexto)
      const contenidoCanonico = canonicoSnapshot(s)
      const c = cargar()
      if (c.bloqueado) return { estado: 'historial-inconsistente', motivo: c.bloqueado }
      const previas = versionesDeCarga(c, casoId)
      // Idempotencia: misma huella Y mismo contenido canónico. La evidencia nueva se registra en la versión existente.
      const igual = previas.find((v) => v.huellaComparativo === s.huellaComparativo && v.contenidoCanonico === contenidoCanonico)
      if (igual) {
        const nuevas = evidenciasNuevas(c, igual.id, referencias)
        if (nuevas.length === 0) {
          notificarPrueba('version-duplicada', { casoId, version: igual.version })
          return { estado: 'duplicada', version: igual, evidenciasRegistradas: 0 }
        }
        const error = escribir(c, { eventos: eventosEvidencia(c, igual, nuevas) })
        return error ?? { estado: 'duplicada', version: igual, evidenciasRegistradas: nuevas.length }
      }
      const bloqueo = bloqueoDeCarga(c, casoId)
      if (bloqueo) return { estado: 'historial-inconsistente', motivo: bloqueo }
      const anterior = previas.at(-1) ?? null
      const motivo = opciones.motivo?.trim() || null
      if (anterior && !motivo) {
        notificarPrueba('version-rechazada-sin-motivo', { casoId })
        return { estado: 'rechazada', motivo: `Indica el motivo del cambio respecto de v${anterior.version}.` }
      }
      const numero = siguienteVersion(c, casoId)
      // Sin versiones dañadas en el caso, el número siguiente es el consecutivo de la última válida.
      if (numero !== (anterior?.version ?? 0) + 1) return { estado: 'historial-inconsistente', motivo: MENSAJE_CASO_BLOQUEADO }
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
        referenciasEvidencia: structuredClone([...new Map(referencias.map((e) => [claveEvidencia(e), e])).values()]),
      }
      const [idEvento] = reservarEventos(c, casoId, 1)
      const ev = evento(idEvento, casoId, {
        versionId: version.id,
        tipo: anterior ? 'nueva-version' : 'version-guardada',
        descripcion: anterior ? `Nueva versión v${numero} respecto de v${anterior.version}. Motivo: ${motivo}` : 'Versión técnica v1 guardada.',
        tipoObservacion: null,
        referenciaEvidencia: null,
        versionAnteriorId: anterior?.id ?? null,
        evidencia: null,
      })
      const error = escribir(c, { versiones: [version], eventos: [ev] })
      if (!error) notificarPrueba(anterior ? 'nueva-version-tecnica' : 'version-tecnica-guardada', { casoId, version: numero, conMotivo: !!motivo })
      return error ?? { estado: 'creada', version: congelar(version) }
    },

    registrarObservacion(o) {
      if (!naturalezas.some((n) => o.casoId.startsWith(`${n}|`))) return { estado: 'rechazada', motivo: 'El caso no pertenece a este historial.' }
      const descripcion = o.descripcion.trim()
      if (descripcion.length < 3) return { estado: 'rechazada', motivo: 'Escribe una descripción de la observación.' }
      if (descripcion.length > 2000) return { estado: 'rechazada', motivo: 'La observación supera 2000 caracteres.' }
      if (!(o.tipo in ETIQUETA_OBSERVACION)) return { estado: 'rechazada', motivo: 'Tipo de observación no reconocido.' }
      const referencia = o.referenciaEvidencia?.trim() || null
      if (referencia && referencia.length > 500) return { estado: 'rechazada', motivo: 'La referencia supera 500 caracteres.' }
      const c = cargar()
      if (o.versionId !== null && !versionesDeCarga(c, o.casoId).some((x) => x.id === o.versionId))
        return { estado: 'rechazada', motivo: 'La versión no existe o no es válida en este caso: no se registra la observación.' }
      const [id] = reservarEventos(c, o.casoId, 1)
      const ev = evento(id, o.casoId, {
        versionId: o.versionId,
        tipo: o.versionId === null ? 'seguimiento-sin-calculo' : 'observacion',
        descripcion,
        tipoObservacion: o.tipo,
        referenciaEvidencia: referencia,
        versionAnteriorId: null,
        evidencia: null,
      })
      const error = escribir(c, { eventos: [ev] })
      if (!error) notificarPrueba('observacion-registrada', { casoId: o.casoId, conVersion: o.versionId !== null, tipo: o.tipo })
      return error ?? { estado: 'evento-registrado', evento: congelar(ev) }
    },

    registrarEvidencia(o) {
      const p = problemaEvidencia(o.evidencia)
      if (p) return { estado: 'rechazada', motivo: p }
      const c = cargar()
      const version = versionesDeCarga(c, o.casoId).find((x) => x.id === o.versionId)
      if (!version) return { estado: 'rechazada', motivo: 'La versión no existe o no es válida en este caso: no se agrega la evidencia.' }
      const nuevas = evidenciasNuevas(c, version.id, [o.evidencia])
      if (nuevas.length === 0) return { estado: 'evidencia-duplicada', version }
      const [ev] = eventosEvidencia(c, version, nuevas)
      const error = escribir(c, { eventos: [ev] })
      return error ?? { estado: 'evento-registrado', evento: congelar(ev) }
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
