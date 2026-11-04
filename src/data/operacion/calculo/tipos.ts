/**
 * Modelo del motor de cálculo (IT03). Los importes, tasas y fechas viajan como texto decimal / ISO en la
 * frontera del motor; dentro se operan como racionales exactos (decimal.ts).
 */
import type { ConvencionDias } from './dias'

/**
 * De dónde viene un insumo:
 * - documental: celda identificada en un archivo del área (no validada por SAFIN).
 * - captura-local: escrito por el usuario en el borrador local (IT02).
 * - demostracion: seed del prototipo; nunca alimenta un cálculo.
 * - simulacion: configurado en un crédito DEMO (IT07) o en el catálogo de TIIE simuladas. Solo alimenta
 *   cálculos de naturaleza 'simulacion'; nunca un caso documental ni la operación del prototipo.
 * - pendiente: sin fuente.
 */
export type EstadoFuente = 'documental' | 'captura-local' | 'demostracion' | 'simulacion' | 'pendiente'

/**
 * Naturaleza de un cálculo o importe:
 * - documental: caso del archivo del área (Banamex 120).
 * - operacion: crédito precargado del prototipo (legacy; su cálculo sigue bloqueado).
 * - simulacion: crédito DEMO creado en la interfaz (IT07). Universo aislado: no se consolida con los demás.
 */
export type Naturaleza = 'documental' | 'operacion' | 'simulacion'

export type Unidad = 'MXN' | 'porcentaje-anual' | 'puntos-porcentuales' | 'dias' | 'fecha'

export interface InsumoFinanciero {
  id: string
  etiqueta: string
  /** Texto decimal o fecha ISO. null si no hay valor. */
  valor: string | null
  unidad: Unidad
  fuente: string
  referencia: string | null
  estadoFuente: EstadoFuente
  /** Fecha a la que corresponde el valor (p. ej. fecha de la TIIE), solo si la fuente la da; nunca se deduce del mes. */
  fechaReferencia?: string | null
}

/**
 * Contexto financiero: a qué operación pertenece un resultado o un importe. Documental se identifica por
 * identidad documental; operación, por crédito del prototipo. disposicion es la clave estable (hoja del
 * archivo o clave de IT01).
 */
export interface ContextoFinanciero {
  naturaleza: Naturaleza
  creditoId: string | null
  identidadDocumentalId: string | null
  disposicion: string
  periodoOperativo: string
}

/** Importe del banco: siempre lleva el contexto al que pertenece (obligatorio, no se infiere). */
export interface InsumoBancario extends InsumoFinanciero {
  unidad: 'MXN'
  concepto: 'intereses-ordinarios' | 'amortizacion'
  contexto: ContextoFinanciero
}

/** Regla leída en un archivo documental, con alcance cerrado (identidad, hoja y filas). */
export interface ReglaDocumental {
  id: string
  version: number
  tipo: 'intereses-ordinarios'
  descripcion: string
  /** Fórmula tal como está en el Excel (con nombres de columna). */
  formulaExcel: string
  baseDias: 360
  convencionDias: ConvencionDias
  /** Cómo se forma la tasa integrada (TIIE en % anual + sobretasa en puntos porcentuales). */
  tasaIntegrada: string
  redondeo: { funcion: 'ROUND'; decimales: 2; modo: 'mitad lejos de cero'; momento: string }
  /** Dónde está verificada: identidad documental, hojas y filas. Fuera de este alcance no se aplica. */
  alcance: { identidadDocumentalId: string; ubicaciones: { hoja: string; filas: number[] }[] }
  evidencia: string[]
  estadoVerificacion: 'verificada-en-archivo' | 'no-verificada'
}

/** Plantillas seguras de intereses para simulación (IT07). No hay fórmulas libres ni código evaluable. */
export type PlantillaIntereses = 'interes-simple-act-360' | 'interes-simple-act-365'

/**
 * Regla configurada en un contrato DEMO (IT07). La fórmula es una de las plantillas probadas; su alcance es
 * un único crédito DEMO. Nunca es «verificada en archivo»: su estado es 'simulada-para-demostracion' y solo
 * se ejecuta en contextos de naturaleza 'simulacion'.
 */
export interface ReglaSimulada {
  id: string
  /** Versión contractual DEMO en la que se registró esta configuración de intereses. */
  version: number
  tipo: 'intereses-ordinarios'
  descripcion: string
  plantilla: PlantillaIntereses
  /** Ecuación de la plantilla, en texto (documentación; no se evalúa). */
  formula: string
  baseDias: 360 | 365
  convencionDias: ConvencionDias
  tipoTasa: 'variable' | 'fija'
  tasaIntegrada: string
  redondeo: { funcion: 'ROUND'; decimales: 2; modo: 'mitad lejos de cero'; momento: string }
  alcance: { creditoDemoId: string }
  fuenteConfiguracion: string
  /** Fecha desde la que rige esta versión de la regla (fecha de contratación o de la modificación). */
  fechaEfectiva: string
  evidencia: string[]
  estadoVerificacion: 'simulada-para-demostracion'
}

export type ReglaFinanciera = ReglaDocumental | ReglaSimulada

export const esReglaSimulada = (r: ReglaFinanciera | null | undefined): r is ReglaSimulada => r?.estadoVerificacion === 'simulada-para-demostracion'

/** Insumos ya resueltos para una ejecución. naturaleza separa el caso documental de la operación. */
export interface ContextoCalculo {
  naturaleza: Naturaleza
  creditoId: string
  identidadDocumentalId: string | null
  disposicion: string
  periodoOperativo: string
  inicio: InsumoFinanciero
  fin: InsumoFinanciero
  saldoInicial: InsumoFinanciero
  tiie: InsumoFinanciero
  sobretasa: InsumoFinanciero
  /** Días que registra la fuente, si existen: el motor los contrasta con su conteo. */
  diasFuente: InsumoFinanciero | null
  regla: ReglaFinanciera | null
  /** Hoja y fila del archivo para los casos documentales; null en la operación. La regla se aplica solo dentro de su alcance. */
  ubicacionDocumental: { archivo: string; hoja: string; fila: number } | null
}

export interface Requisito {
  id: string
  etiqueta: string
  cumplido: boolean
  /** Por qué falta y qué parte del cálculo queda impedida. */
  motivo: string | null
  fuenteEsperada: string | null
  bloquea: boolean
}

export interface PasoCalculo {
  etiqueta: string
  valor: string
  detalle?: string
}

export type ResultadoCalculo =
  | {
      estado: 'calculado'
      concepto: 'intereses-ordinarios'
      naturaleza: Naturaleza
      /** Texto decimal a 2 decimales (MXN). */
      valor: string
      moneda: 'MXN'
      pasos: PasoCalculo[]
      insumos: InsumoFinanciero[]
      regla: ReglaFinanciera
      /** Huella de los insumos: si cambian, el resultado deja de estar vigente. */
      huella: string
      contexto: ContextoFinanciero
    }
  | { estado: 'bloqueado'; requisitos: Requisito[]; huella: string }
  | { estado: 'error'; mensaje: string; huella: string }

export type EstadoComparacion = 'disponible' | 'sin-resultado-propio' | 'pendiente-banco' | 'banco-invalido' | 'incompatible' | 'desactualizada'

/** Causa precisa por la que no se compara. */
export type MotivoNoComparable =
  | 'sin-resultado-propio'
  | 'desactualizada'
  | 'pendiente-banco'
  | 'banco-invalido'
  | 'sin-identidad'
  | 'credito'
  | 'identidad-documental'
  | 'disposicion'
  | 'periodo'
  | 'naturaleza'
  | 'concepto'

export interface Comparacion {
  concepto: 'intereses-ordinarios' | 'amortizacion'
  estado: EstadoComparacion
  estadoValor: string | null
  bancoValor: string | null
  /** Estado − Banco, texto decimal con signo. */
  diferencia: string | null
  signo: 'positiva' | 'negativa' | 'cero' | null
  lectura: string
  /** null si la comparación está disponible. */
  motivo: MotivoNoComparable | null
  origenBanco: string | null
  limitaciones: string[]
}
