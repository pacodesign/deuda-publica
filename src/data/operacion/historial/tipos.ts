/**
 * Historial técnico local (IT04). Tres conceptos que no se mezclan:
 * - Borrador de captura (IT02, sessionStorage): editable, nunca se convierte solo en versión.
 * - Versión técnica: fotografía guardada explícitamente de una previsualización (snapshot). Inmutable.
 * - Validación institucional: NO existe en el prototipo. Siempre 'no-disponible'.
 *
 * Una versión técnica es un registro del PROTOTIPO en este navegador; no es un registro oficial de SAFIN.
 */
import type { SnapshotComparativo } from '../calculo/snapshot'
import type { ContextoFinanciero } from '../calculo/tipos'

/** Esquema de las versiones técnicas. Distinto del esquema del snapshot que contienen. */
export const SCHEMA_REGISTRO = 1

/**
 * Esquema de los eventos. 2 (correctivo IT04) agrega el campo `evidencia` y el tipo
 * 'evidencia-referenciada'. Los eventos de esquema 1 (IT04) se siguen leyendo tal cual: no tenían
 * evidencia (no se les inventa) y no pueden ser de ese tipo.
 */
export const SCHEMA_EVENTO = 2
export const ESQUEMAS_EVENTO_LEGIBLES = [1, 2] as const

/** Autoría local: no hay autenticación; no se atribuye a ninguna persona. */
export const AUTOR_LOCAL = 'Usuario local no autenticado'

export type EstadoValidacionInstitucional = 'no-disponible'

export type TipoObservacion =
  | 'dato-pendiente'
  | 'diferencia-por-revisar'
  | 'fuente-pendiente'
  | 'correccion-identificada'
  | 'aclaracion-operativa'
  | 'observacion-general'

/** Categorías organizativas: no implican reglas financieras. */
export const ETIQUETA_OBSERVACION: Record<TipoObservacion, string> = {
  'dato-pendiente': 'Dato pendiente',
  'diferencia-por-revisar': 'Diferencia por revisar',
  'fuente-pendiente': 'Fuente documental pendiente',
  'correccion-identificada': 'Corrección identificada',
  'aclaracion-operativa': 'Aclaración operativa',
  'observacion-general': 'Observación general',
}

/**
 * Referencia de evidencia de una versión. Un documento seleccionado en el navegador solo deja sus
 * metadatos: el archivo no se almacena ni se puede descargar.
 */
export interface ReferenciaEvidencia {
  tipo: 'referencia-documental' | 'documento-local'
  descripcion: string
  nombre: string | null
  tipoArchivo: string | null
  tamanoKb: number | null
  estado: 'referencia' | 'archivo-no-almacenado'
}

export interface VersionTecnica {
  /** `${casoId}#v${version}` */
  id: string
  schemaVersion: number
  tipoRegistro: 'version-tecnica'
  casoId: string
  naturaleza: ContextoFinanciero['naturaleza']
  contexto: ContextoFinanciero
  /** v1, v2…: contador propio del caso. */
  version: number
  estadoCalculo: SnapshotComparativo['resultadoEstado']['estado']
  estadoComparacion: SnapshotComparativo['comparacion']['estado']
  estadoValidacionInstitucional: EstadoValidacionInstitucional
  snapshot: SnapshotComparativo
  huellaCalculo: string
  huellaComparativo: string
  /** Texto canónico del snapshot: identidad exacta del contenido (la huella sola no basta). */
  contenidoCanonico: string
  /** Hora local del navegador al guardar. No es una fecha oficial. */
  creadoEn: string
  versionAnteriorId: string | null
  motivoCambio: string | null
  referenciasEvidencia: ReferenciaEvidencia[]
}

export type TipoEvento = 'version-guardada' | 'nueva-version' | 'observacion' | 'seguimiento-sin-calculo' | 'evidencia-referenciada'
export const TIPOS_EVENTO: readonly TipoEvento[] = ['version-guardada', 'nueva-version', 'observacion', 'seguimiento-sin-calculo', 'evidencia-referenciada']

export interface EventoRevision {
  /** `${casoId}#e${n}` */
  id: string
  schemaVersion: number
  casoId: string
  versionId: string | null
  tipo: TipoEvento
  creadoEn: string
  descripcion: string
  tipoObservacion: TipoObservacion | null
  referenciaEvidencia: string | null
  versionAnteriorId: string | null
  autor: typeof AUTOR_LOCAL
  /** Solo en 'evidencia-referenciada' (esquema 2): la referencia agregada después de guardar la versión. */
  evidencia?: ReferenciaEvidencia | null
}

/**
 * Identidad del caso: naturaleza + crédito (operación) o identidad documental (documental) + disposición +
 * periodo + concepto. El caso documental Banamex 120 y el crédito de demostración bx-120 nunca comparten caso.
 */
export function casoIdDe(c: ContextoFinanciero): string {
  const quien = c.naturaleza === 'documental' ? `doc:${c.identidadDocumentalId}` : `credito:${c.creditoId}`
  return [c.naturaleza, quien, c.disposicion, c.periodoOperativo, 'intereses-ordinarios'].join('|')
}

export type ProblemaHistorial = {
  tipo: 'almacenamiento-danado' | 'esquema-desconocido' | 'registro-invalido' | 'relacion-invalida' | 'id-duplicado'
  detalle: string
  id: string | null
  /** Caso al que se puede atribuir el registro con seguridad; null si no se puede. */
  casoId: string | null
  registro: 'version' | 'evento' | 'almacen'
}

const KEYS_EVIDENCIA = ['descripcion', 'estado', 'nombre', 'tamanoKb', 'tipo', 'tipoArchivo']
const CONTROL = /[\u0000-\u001f\u007f]/

/**
 * Valida una referencia de evidencia (de la interfaz o del almacenamiento, no confiable). Exige el conjunto
 * exacto de campos, longitudes razonables y estado coherente con el tipo. Devuelve el motivo o null.
 */
export function problemaEvidencia(e: unknown): string | null {
  if (typeof e !== 'object' || e === null || Array.isArray(e)) return 'La evidencia no es un objeto.'
  const o = e as Record<string, unknown>
  if (Object.keys(o).sort().join() !== KEYS_EVIDENCIA.join()) return 'La evidencia tiene campos no reconocidos o faltantes.'
  if (o.tipo !== 'referencia-documental' && o.tipo !== 'documento-local') return 'Tipo de evidencia no reconocido.'
  if (typeof o.descripcion !== 'string' || o.descripcion.trim().length < 3 || o.descripcion.length > 300 || CONTROL.test(o.descripcion)) return 'La descripción de la evidencia no es válida (3 a 300 caracteres).'
  if (o.nombre !== null && (typeof o.nombre !== 'string' || !o.nombre.trim() || o.nombre.length > 255 || CONTROL.test(o.nombre))) return 'El nombre del documento no es válido.'
  if (o.tipoArchivo !== null && (typeof o.tipoArchivo !== 'string' || o.tipoArchivo.length > 100 || CONTROL.test(o.tipoArchivo))) return 'El tipo de archivo no es válido.'
  if (o.tamanoKb !== null && (typeof o.tamanoKb !== 'number' || !Number.isInteger(o.tamanoKb) || o.tamanoKb < 0 || o.tamanoKb > 10_000_000)) return 'El tamaño del archivo no es válido.'
  if (o.tipo === 'documento-local' && (o.estado !== 'archivo-no-almacenado' || o.nombre === null)) return 'Un documento local debe tener nombre y estado «archivo no almacenado».'
  if (o.tipo === 'referencia-documental' && o.estado !== 'referencia') return 'Una referencia documental debe tener estado «referencia».'
  return null
}

/** Clave para detectar la misma referencia (no un hash documental: no hay bytes del archivo). */
export function claveEvidencia(e: ReferenciaEvidencia): string {
  const n = (x: string | null) => (x === null ? '' : x.trim().replace(/\s+/g, ' ').toLowerCase())
  return [e.tipo, n(e.descripcion), n(e.nombre), n(e.tipoArchivo), e.tamanoKb ?? ''].join('|')
}
