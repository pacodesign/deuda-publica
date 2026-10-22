export type CategoriaAcreedor = 'Banca comercial' | 'Banca de desarrollo'

export type EstatusCredito = 'Vigente' | 'Próximo a vencer' | 'Liquidado'

export interface Pago {
  id: string
  fecha: string // ISO date
  capital: number
  intereses: number
  saldoPosterior: number
  tiieAplicada: number // % anual
  sobretasa: number // % anual
  tasaIntegrada: number // % anual
  archivoOrigen: string
  hojaOrigen: string
  corteCarga: string // corte id, e.g. '2026-08'
}

export interface Disposicion {
  id: string
  numero: string // "Primera", "Segunda", ...
  fechaDisposicion: string
  montoDispuesto: number
  saldoInicial: number
  pagos: Pago[]
  esCuponCero?: boolean
}

/** Versión de la sobretasa con su periodo de vigencia (diccionario: valido_desde / valido_hasta). */
export interface VersionSobretasa {
  desde: string // ISO date
  hasta: string | null // ISO date; null si sigue vigente
  sobretasa: number // puntos porcentuales
  nota: string
  esDemo: boolean // cambio ilustrativo del prototipo, no tomado de un contrato
}

export interface Credito {
  id: string
  nombre: string // "BBVA 806"
  acreedor: string // "BBVA"
  categoria: CategoriaAcreedor
  tipoFinanciamiento: string // "Crédito simple", "Bono cupón cero", etc.
  srpu: string
  montoContratado: number
  fechaContratacion: string
  fechaVencimiento: string
  tasaReferenciaNombre: string // "TIIE 28"
  sobretasa: number // % pactada en el contrato (primera versión del historial)
  historialSobretasa: VersionSobretasa[]
  disposiciones: Disposicion[]
}

export interface Corte {
  id: string // '2026-08'
  label: string // 'Agosto 2026'
  fecha: string // ISO end-of-month date
}

export interface ReporteDef {
  id: string
  nombre: string
  formato: string
  periodicidad: string
  descripcion: string
}
