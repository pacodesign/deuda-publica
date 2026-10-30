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
 * - pendiente: sin fuente.
 */
export type EstadoFuente = 'documental' | 'captura-local' | 'demostracion' | 'pendiente'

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
}

export interface ReglaFinanciera {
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

/** Insumos ya resueltos para una ejecución. naturaleza separa el caso documental de la operación. */
export interface ContextoCalculo {
  naturaleza: 'documental' | 'operacion'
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
      naturaleza: ContextoCalculo['naturaleza']
      /** Texto decimal a 2 decimales (MXN). */
      valor: string
      moneda: 'MXN'
      pasos: PasoCalculo[]
      insumos: InsumoFinanciero[]
      regla: ReglaFinanciera
      /** Huella de los insumos: si cambian, el resultado deja de estar vigente. */
      huella: string
      contexto: Pick<ContextoCalculo, 'creditoId' | 'identidadDocumentalId' | 'disposicion' | 'periodoOperativo'>
    }
  | { estado: 'bloqueado'; requisitos: Requisito[]; huella: string }
  | { estado: 'error'; mensaje: string; huella: string }

export type EstadoComparacion = 'disponible' | 'sin-resultado-propio' | 'pendiente-banco' | 'banco-invalido' | 'incompatible' | 'desactualizada'

export interface Comparacion {
  concepto: 'intereses-ordinarios'
  estado: EstadoComparacion
  estadoValor: string | null
  bancoValor: string | null
  /** Estado − Banco, texto decimal con signo. */
  diferencia: string | null
  signo: 'positiva' | 'negativa' | 'cero' | null
  lectura: string
  origenBanco: string | null
  limitaciones: string[]
}
