/**
 * Contexto de navegación de la operación mensual de un crédito: periodo operativo (mes y año) y
 * disposición seleccionada. Solo navegación: no calcula importes ni genera registros financieros.
 *
 * - Ruta: /deuda/:creditoId/operacion-mensual?mes=YYYY-MM&disposicion=<clave>
 * - `mes` es el periodo operativo de consulta; no equivale al periodo contractual de intereses ni al
 *   periodo compartido de consulta (?periodo=).
 * - Sin `disposicion`, el alcance es el crédito completo.
 */
import { disposicionesConRegistro } from '@/data'
import { estadoCorrespondencia, type EstadoCorrespondencia } from '@/data/operacion/correspondencia'
import type { Credito } from '@/types'
import { claveAlmacen } from '@/pruebas/espacio'

export const PARAM_MES = 'mes'
export const PARAM_DISPOSICION = 'disposicion'
export const SEGMENTO_OPERACION = 'operacion-mensual'

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

/** Periodo operativo 'YYYY-MM' válido (mes 01–12) o null. Sin Date: evita corrimientos por zona horaria. */
export function parseMesOperativo(valor: string | null | undefined): string | null {
  const m = valor ? /^(\d{4})-(0[1-9]|1[0-2])$/.exec(valor) : null
  return m ? valor! : null
}

export function mesOperativo(anio: number, mes: number): string {
  return `${anio}-${String(mes).padStart(2, '0')}`
}

/** "Junio 2026" a partir de 'YYYY-MM' (sin pasar por Date). */
export function etiquetaMesOperativo(mes: string): string {
  const [anio, m] = mes.split('-').map(Number)
  return `${MESES[m - 1]} ${anio}`
}

/**
 * Años que ofrece el selector: de la contratación al vencimiento registrados para el crédito. El
 * prototipo no define otro rango de meses disponibles para la operación.
 */
export function aniosOperativos(credito: Credito): number[] {
  const desde = Number(credito.fechaContratacion.slice(0, 4))
  const hasta = Number(credito.fechaVencimiento.slice(0, 4))
  return Array.from({ length: hasta - desde + 1 }, (_, i) => hasta - i)
}

/** true si el mes cae entre los meses de contratación y vencimiento registrados. */
export function dentroDeVigencia(credito: Credito, mes: string): boolean {
  return mes >= credito.fechaContratacion.slice(0, 7) && mes <= credito.fechaVencimiento.slice(0, 7)
}

export interface DisposicionOperativa {
  /** Identificador estable para la URL: id del modelo o, si solo existe en el archivo fuente, crédito + hoja. */
  clave: string
  numero: string
  /** Id de la disposición en los datos del prototipo; null si solo está registrada en el archivo fuente. */
  disposicionId: string | null
  enArchivo: boolean
  /** Fecha de disposición de los datos de demostración, si existe. */
  fechaDisposicion: string | null
  /** Correspondencia entre el archivo fuente y los datos del prototipo (solo es identificada si se validó). */
  correspondencia: EstadoCorrespondencia
}

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Disposiciones vinculadas al crédito (las del archivo fuente y las de los datos del prototipo). */
export function disposicionesOperativas(credito: Credito): { archivo: string | null; difiereDelArchivo: boolean; filas: DisposicionOperativa[] } {
  const registro = disposicionesConRegistro(credito)
  return {
    archivo: registro.archivo,
    difiereDelArchivo: registro.difiereDelArchivo,
    filas: registro.filas.map((f) => {
      const fila = { numero: f.numero, disposicionId: f.disposicion?.id ?? null, enArchivo: f.enArchivo }
      return {
        ...fila,
        clave: f.disposicion?.id ?? `${credito.id}-hoja-${sinAcentos(f.numero)}`,
        fechaDisposicion: f.disposicion?.fechaDisposicion ?? null,
        correspondencia: estadoCorrespondencia(credito.id, fila),
      }
    }),
  }
}

/** Enlace a la operación mensual conservando, si se indican, periodo y disposición. */
export function hrefOperacionMensual(creditoId: string, contexto: { mes?: string | null; disposicion?: string | null } = {}): string {
  const params = new URLSearchParams()
  if (contexto.mes) params.set(PARAM_MES, contexto.mes)
  if (contexto.disposicion) params.set(PARAM_DISPOSICION, contexto.disposicion)
  const q = params.toString()
  return `/deuda/${encodeURIComponent(creditoId)}/${SEGMENTO_OPERACION}${q ? `?${q}` : ''}`
}

/**
 * Último contexto usado por crédito (solo esta pestaña), para que "Operación mensual" desde el detalle
 * regrese al mismo periodo y disposición. Sin almacenamiento, queda en la memoria del módulo.
 */
const CLAVE = claveAlmacen('deuda-proto:operacion-mensual')
let enMemoria: Record<string, { mes: string | null; disposicion: string | null }> = {}

function leer(): typeof enMemoria {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE)
    return crudo ? (JSON.parse(crudo) as typeof enMemoria) : enMemoria
  } catch {
    return enMemoria
  }
}

export function recordarOperacion(creditoId: string, mes: string | null, disposicion: string | null) {
  enMemoria = { ...leer(), [creditoId]: { mes, disposicion } }
  try {
    window.sessionStorage.setItem(CLAVE, JSON.stringify(enMemoria))
  } catch {
    // sin almacenamiento: queda en memoria del módulo
  }
}

export function operacionRecordada(creditoId: string): { mes: string | null; disposicion: string | null } {
  const r = leer()[creditoId]
  return { mes: parseMesOperativo(r?.mes), disposicion: r?.disposicion ?? null }
}
