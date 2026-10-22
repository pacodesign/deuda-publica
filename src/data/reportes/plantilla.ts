/**
 * Plantilla institucional de los reportes (A04): encabezados, leyenda, notas
 * metodológicas y firmantes configurables. Mientras no haya identidad gráfica,
 * firmas ni autorización, todo documento es BORRADOR / NO OFICIAL.
 */
import { FIRMANTES_PREDETERMINADOS } from '../reportes'

export const LEYENDA_BORRADOR = 'BORRADOR / NO OFICIAL'
export const ENCABEZADO_GOBIERNO = 'GOBIERNO DEL ESTADO DE CAMPECHE'
export const ENCABEZADO_SAFIN = 'SECRETARÍA DE ADMINISTRACIÓN Y FINANZAS (SAFIN)'
export const ESPACIOS_LOGOTIPO = ['Logotipo del Gobierno del Estado', 'Logotipo de SAFIN'] as const

/** Notas que aplican a cualquier reporte; cada bloque agrega las suyas. */
export const NOTAS_METODOLOGICAS_BASE = [
  'Saldos: existencia al cierre del corte indicado; no se suman entre periodos.',
  'Flujos (amortizaciones e intereses): suma de los pagos de los meses del periodo; se presentan por separado y no como servicio de la deuda.',
  'Periodo parcial: si el periodo no tiene todos sus cortes, el saldo corresponde al último cierre disponible y se indica.',
  'Importes en pesos (MXN) con dos decimales; participaciones en % con un decimal; tasas en % con dos decimales.',
  'Origen de los datos: demostración (no oficiales) salvo donde se indica fuente oficial publicada (SHCP).',
]

export interface Firmante {
  id: string
  cargo: string
  /** Vacío = "Nombre pendiente de autorización". Nunca se captura ni se dibuja una firma. */
  nombre: string
  incluir: boolean
}

export const NOMBRE_PENDIENTE = 'Nombre pendiente de autorización'
export const FIRMA_PENDIENTE = 'Firma pendiente de autorización'

export const FIRMANTES_INICIALES: Firmante[] = FIRMANTES_PREDETERMINADOS.map((cargo, i) => ({ id: `f${i + 1}`, cargo, nombre: '', incluir: true }))

/** Firmantes que van en el documento, en el orden configurado. */
export function firmantesDelDocumento(fs: Firmante[]): { cargo: string; nombre: string }[] {
  return fs.filter((f) => f.incluir && f.cargo.trim()).map((f) => ({ cargo: f.cargo.trim(), nombre: f.nombre.trim() || NOMBRE_PENDIENTE }))
}

/** Une notas base y de los bloques sin repetir, en orden de aparición. */
export function notasMetodologicas(...grupos: string[][]): string[] {
  return Array.from(new Set(grupos.flat().map((n) => n.trim()).filter(Boolean)))
}
