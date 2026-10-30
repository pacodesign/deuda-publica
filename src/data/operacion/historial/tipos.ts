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

/** Esquema del registro (versiones y eventos). Distinto del esquema del snapshot que contiene. */
export const SCHEMA_REGISTRO = 1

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

export type TipoEvento = 'version-guardada' | 'nueva-version' | 'observacion' | 'seguimiento-sin-calculo'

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
}

/**
 * Identidad del caso: naturaleza + crédito (operación) o identidad documental (documental) + disposición +
 * periodo + concepto. El caso documental Banamex 120 y el crédito de demostración bx-120 nunca comparten caso.
 */
export function casoIdDe(c: ContextoFinanciero): string {
  const quien = c.naturaleza === 'documental' ? `doc:${c.identidadDocumentalId}` : `credito:${c.creditoId}`
  return [c.naturaleza, quien, c.disposicion, c.periodoOperativo, 'intereses-ordinarios'].join('|')
}

export type ProblemaHistorial = { tipo: 'almacenamiento-danado' | 'esquema-desconocido' | 'registro-invalido'; detalle: string; id: string | null }
