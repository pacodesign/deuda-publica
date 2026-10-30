/**
 * Evidencia documental tomada de los archivos fuente del área (Excel operativos). Encontrado en un
 * archivo ≠ validado por SAFIN: cada valor conserva su celda de origen y se presenta como "archivo
 * fuente · no validado".
 *
 * Alcance de la lectura (29 oct 2026): solo el encabezado de las hojas 120_Primera y 120_Segunda de
 * `Crédito BX.xlsm` (filas 3–16). No se tomaron filas del calendario (17 en adelante) ni datos
 * restringidos (cuenta de depósito). Las fechas de Excel se convirtieron a ISO; los importes y
 * porcentajes se guardan como texto decimal, sin redondear.
 */

export interface EvidenciaHoja {
  creditoId: string
  /** Número de disposición tal como aparece en el registro de hojas (expediente.ts). */
  numero: string
  archivo: string
  hoja: string
  registroShcp: { valor: string; celda: string }
  montoContratado: { valor: string; celda: string }
  montoDispuesto: { valor: string; celda: string }
  fechaDisposicion: { valor: string; celda: string }
  fechaVencimiento: { valor: string; celda: string }
  tasaReferencia: { valor: string; celda: string }
  /** Puntos porcentuales anuales, como texto. */
  sobretasaOriginal: { valor: string; celda: string }
  /** "Nueva Sobretasa" del encabezado: el archivo no indica desde cuándo aplica. */
  sobretasaNueva: { valor: string; celda: string }
  amortizacion: { periodos: number; crecimiento: string; primera: string; ultima: string; celdas: string }
}

const BX = 'Crédito BX.xlsm'

export const EVIDENCIAS_HOJA: EvidenciaHoja[] = [
  {
    creditoId: 'bx-120',
    numero: 'Primera',
    archivo: BX,
    hoja: '120_Primera',
    registroShcp: { valor: 'P04-0814128', celda: 'G3' },
    montoContratado: { valor: '120000000', celda: 'G4' },
    montoDispuesto: { valor: '107752995.08', celda: 'D9' },
    fechaDisposicion: { valor: '2014-09-25', celda: 'G7' },
    fechaVencimiento: { valor: '2034-09-25', celda: 'G9' },
    tasaReferencia: { valor: 'TIIE', celda: 'D14' },
    sobretasaOriginal: { valor: '0.58', celda: 'D15' },
    sobretasaNueva: { valor: '0.45', celda: 'D16' },
    amortizacion: { periodos: 240, crecimiento: '1.1', primera: '2014-10-25', ultima: '2034-09-25', celdas: 'D10:D13' },
  },
  {
    creditoId: 'bx-120',
    numero: 'Segunda',
    archivo: BX,
    hoja: '120_Segunda',
    registroShcp: { valor: 'P04-0814128', celda: 'G3' },
    montoContratado: { valor: '120000000', celda: 'G4' },
    montoDispuesto: { valor: '1720103', celda: 'D9' },
    fechaDisposicion: { valor: '2014-12-26', celda: 'G7' },
    fechaVencimiento: { valor: '2034-09-25', celda: 'G9' },
    tasaReferencia: { valor: 'TIIE', celda: 'D14' },
    sobretasaOriginal: { valor: '0.58', celda: 'D15' },
    sobretasaNueva: { valor: '0.45', celda: 'D16' },
    amortizacion: { periodos: 237, crecimiento: '1.1', primera: '2015-01-25', ultima: '2034-09-25', celdas: 'D10:D13' },
  },
]

export function evidenciaDe(creditoId: string, numero: string): EvidenciaHoja | undefined {
  return EVIDENCIAS_HOJA.find((e) => e.creditoId === creditoId && e.numero === numero)
}

/**
 * Columnas del calendario de las hojas 120_Primera y 120_Segunda (encabezados de la fila 17, revisados en
 * las filas 158 y 155). NO son coordenadas universales: otros libros (p. ej. BBVA Segunda) tienen
 * columnas desplazadas. Solo se usan a través de mapeoEvidencia, por crédito y disposición.
 */
const COLUMNAS_CALENDARIO_BX120 = {
  fechaPago: 'C',
  amortizacionEstado: 'F (fórmula: toma la amortización del banco)',
  inicioEstado: 'G',
  finEstado: 'H',
  fechaTiieEstado: 'J',
  tiieEstado: 'K (búsqueda en la tabla TIIE_28_Banxico)',
  saldoInicialEstado: 'M',
  amortizacionBanco: 'Q (sin fórmula)',
  inicioBanco: 'R (sin fórmula)',
  finBanco: 'S (sin fórmula)',
  fechaTiieBanco: 'U (sin fórmula)',
  saldoInicialBanco: 'X (sin fórmula)',
  saldoFinalBanco: 'Y (sin fórmula)',
  interesesBanco: 'Z (sin fórmula)',
} as const

export type CampoCalendario = keyof typeof COLUMNAS_CALENDARIO_BX120

/** Hojas cuyo calendario se mapeó campo por campo, con la verificación que lo respalda. */
const MAPEOS_CALENDARIO: { creditoId: string; numero: string; archivo: string; hoja: string; columnas: Record<CampoCalendario, string>; verificado: string }[] = [
  { creditoId: 'bx-120', numero: 'Primera', archivo: BX, hoja: '120_Primera', columnas: COLUMNAS_CALENDARIO_BX120, verificado: 'Encabezados de la fila 17 y fórmulas de la fila 158' },
  { creditoId: 'bx-120', numero: 'Segunda', archivo: BX, hoja: '120_Segunda', columnas: COLUMNAS_CALENDARIO_BX120, verificado: 'Encabezados de la fila 17 y fórmulas de la fila 155' },
]

export type MapeoEvidencia =
  | { estado: 'mapeado'; archivo: string; hoja: string; columna: string; texto: string }
  | { estado: 'pendiente'; texto: string }

export const SIN_MAPEO = 'Referencia de origen pendiente de mapear.'

/** Columna de origen de un campo para el crédito y la disposición actuales; nunca la de otro crédito. */
export function mapeoEvidencia(creditoId: string, numero: string, campo: CampoCalendario): MapeoEvidencia {
  const m = MAPEOS_CALENDARIO.find((x) => x.creditoId === creditoId && x.numero === numero)
  if (!m) return { estado: 'pendiente', texto: SIN_MAPEO }
  const columna = m.columnas[campo]
  return { estado: 'mapeado', archivo: m.archivo, hoja: m.hoja, columna, texto: `${m.archivo} / ${m.hoja} / columna ${columna}` }
}
