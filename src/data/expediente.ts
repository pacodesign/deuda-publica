/**
 * Expediente contractual de cada crédito. Lo que el prototipo no tiene se marca
 * como pendiente: no se inventan cuentas, fuentes de pago ni ligas a documentos.
 */
import type { Credito, Disposicion } from '@/types'

/**
 * Disposiciones registradas en los archivos fuente del área (nombres de hoja de cada
 * Excel, revisados el 21 oct 2026). Solo estructura: no se tomaron importes.
 */
const DISPOSICIONES_EN_ARCHIVO: Record<string, { archivo: string; hojas: string[] }> = {
  'bbva-806': {
    archivo: 'Crédito BBVA.xlsm',
    hojas: ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena'],
  },
  'santander-800': {
    archivo: 'Crédito Santander.xlsm',
    hojas: ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena'],
  },
  'bx-537': { archivo: 'Crédito BX.xlsm', hojas: ['Primera', 'Segunda', 'Tercera'] },
  'bx-254': { archivo: 'Crédito BX.xlsm', hojas: ['Única'] },
  'bx-120': { archivo: 'Crédito BX.xlsm', hojas: ['Primera', 'Segunda'] },
}

export interface DocumentoContractual {
  tipo: string
  descripcion: string
}

/** Tipos de documento del expediente (fuente F9 del handover). Ninguno está cargado en el prototipo. */
export const DOCUMENTOS_EXPEDIENTE: DocumentoContractual[] = [
  { tipo: 'Contrato de crédito', descripcion: 'Contrato original firmado con el acreedor.' },
  { tipo: 'Convenios modificatorios', descripcion: 'Cambios a tasa, plazo u otras condiciones.' },
  { tipo: 'Decreto de autorización', descripcion: 'Autorización del Congreso del Estado.' },
  { tipo: 'Constancia de inscripción RPU', descripcion: 'Registro Público Único de financiamientos.' },
  { tipo: 'Tabla de amortización', descripcion: 'Calendario de pagos pactado.' },
  { tipo: 'Contrato de fideicomiso / fuente de pago', descripcion: 'Mecanismo de pago, si aplica.' },
]

export interface ExpedienteCredito {
  claveRpu: string
  banco: string
  /** null = pendiente de captura (dato restringido). */
  cuentaPago: string | null
  fuentePago: string | null
  porcentajeAfectado: number | null
  fechaPrimeraDisposicion: string
  periodicidadAmortizacion: string
  /** true si la periodicidad es un supuesto del prototipo y no viene del contrato. */
  periodicidadEsSupuesto: boolean
}

export function expedienteDe(credito: Credito): ExpedienteCredito {
  const fechas = credito.disposiciones.map((d) => d.fechaDisposicion).sort()
  const cuponCero = credito.tipoFinanciamiento === 'Bono cupón cero'
  return {
    claveRpu: credito.srpu,
    banco: credito.acreedor,
    cuentaPago: null,
    fuentePago: null,
    porcentajeAfectado: null,
    fechaPrimeraDisposicion: fechas[0],
    periodicidadAmortizacion: cuponCero ? 'Pago único al vencimiento' : 'Mensual',
    periodicidadEsSupuesto: true,
  }
}

export interface FilaDisposicionExpediente {
  numero: string
  /** Disposición con datos en el prototipo; null si solo existe en el archivo fuente. */
  disposicion: Disposicion | null
  enArchivo: boolean
}

export interface RegistroDisposiciones {
  archivo: string | null
  filas: FilaDisposicionExpediente[]
  /** true si las disposiciones del prototipo no coinciden con las hojas del archivo fuente. */
  difiereDelArchivo: boolean
}

/**
 * Cruza las disposiciones del prototipo con las registradas en el archivo fuente.
 * Las que solo están en el archivo aparecen sin importes; las que solo están en el
 * prototipo se señalan para revisión.
 */
export function disposicionesConRegistro(credito: Credito): RegistroDisposiciones {
  const registro = DISPOSICIONES_EN_ARCHIVO[credito.id]
  if (!registro) {
    return {
      archivo: null,
      filas: credito.disposiciones.map((d) => ({ numero: d.numero, disposicion: d, enArchivo: false })),
      difiereDelArchivo: false,
    }
  }
  const porNumero = new Map(credito.disposiciones.map((d) => [d.numero, d]))
  const filas: FilaDisposicionExpediente[] = registro.hojas.map((hoja) => ({
    numero: hoja,
    disposicion: porNumero.get(hoja) ?? null,
    enArchivo: true,
  }))
  const soloPrototipo = credito.disposiciones.filter((d) => !registro.hojas.includes(d.numero))
  filas.push(...soloPrototipo.map((d) => ({ numero: d.numero, disposicion: d, enArchivo: false })))
  const difiereDelArchivo = soloPrototipo.length > 0 || filas.some((f) => f.disposicion === null)
  return { archivo: registro.archivo, filas, difiereDelArchivo }
}
