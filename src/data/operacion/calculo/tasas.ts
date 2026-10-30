/**
 * Resolución de tasas de referencia y sobretasas. Una tasa solo se usa si tiene fecha, valor y fuente
 * documental; la serie TIIE_MENSUAL del prototipo es ilustrativa y nunca se acepta. Sin scraping ni APIs.
 */
import { TIIE_MENSUAL } from '@/data/seed'
import { ID_BX120_DOCUMENTAL } from './identidades'
import { congelar } from './canonico'

export interface ReferenciaTasa {
  tasaId: 'TIIE28'
  /** Fecha de referencia exacta (ISO). */
  fecha: string
  /** Porcentaje anual, texto decimal. */
  valor: string
  fuente: string
  referencia: string
  estado: 'documental'
}

/**
 * Valores de la tabla TIIE_28_Banxico (hoja TIIE de Crédito BX.xlsm, A1:B3189) leídos para las fechas
 * que usan los casos documentales. No es la tabla completa: otras fechas quedan pendientes.
 */
export const TIIE_DOCUMENTAL: readonly ReferenciaTasa[] = congelar([
  {
    tasaId: 'TIIE28',
    fecha: '2026-05-25',
    valor: '6.7961',
    fuente: 'Crédito BX.xlsm, tabla TIIE_28_Banxico',
    referencia: 'Crédito BX.xlsm / TIIE / A3116:B3116',
    estado: 'documental',
  },
])

export type ResolucionTasa =
  | { estado: 'encontrada'; tasa: ReferenciaTasa }
  | { estado: 'fecha-no-disponible'; motivo: string }
  | { estado: 'pendiente'; motivo: string }
  | { estado: 'fuente-no-validada'; motivo: string }
  | { estado: 'demostrativa-no-permitida'; motivo: string }

export function resolverTiie(fecha: string | null, fuente: 'documental' | 'captura-local' | null = 'documental'): ResolucionTasa {
  if (!fecha) return { estado: 'fecha-no-disponible', motivo: 'No hay fecha de referencia de la TIIE para el periodo (regla temporal sin definir).' }
  if (fuente === 'captura-local') return { estado: 'fuente-no-validada', motivo: 'La TIIE capturada a mano no tiene fuente documental fechada.' }
  const tasa = TIIE_DOCUMENTAL.find((t) => t.fecha === fecha)
  if (tasa) return { estado: 'encontrada', tasa }
  if (TIIE_MENSUAL[fecha.slice(0, 7)] !== undefined)
    return { estado: 'demostrativa-no-permitida', motivo: 'Solo existe la serie mensual ilustrativa del prototipo; no se usa como referencia contractual.' }
  return { estado: 'pendiente', motivo: `No hay TIIE documental para el ${fecha}.` }
}

export interface ReferenciaSobretasa {
  identidadDocumentalId: string
  hoja: string
  filas: number[]
  /** Puntos porcentuales, texto decimal. */
  valor: string
  referencia: string
}

/**
 * Sobretasa aplicada en filas concretas, según la fórmula de esas filas. No es una vigencia: el archivo
 * no indica desde cuándo rige la nueva sobretasa (0.45) ni el convenio que la respalda (P1-06).
 */
export const SOBRETASAS_DOCUMENTALES: readonly ReferenciaSobretasa[] = congelar([
  { identidadDocumentalId: ID_BX120_DOCUMENTAL, hoja: '120_Primera', filas: [158], valor: '0.45', referencia: "L158 usa nuevasobretasa120 = '120_Primera'!D16 (0.0045)" },
  { identidadDocumentalId: ID_BX120_DOCUMENTAL, hoja: '120_Segunda', filas: [155], valor: '0.45', referencia: "L155 usa nuevasobretasa120 = '120_Primera'!D16 (0.0045)" },
])

export type ResolucionSobretasa = { estado: 'encontrada'; sobretasa: ReferenciaSobretasa } | { estado: 'pendiente'; motivo: string }

export function resolverSobretasa(identidadDocumentalId: string | null, hoja: string | null, fila: number | null): ResolucionSobretasa {
  const s = SOBRETASAS_DOCUMENTALES.find((x) => x.identidadDocumentalId === identidadDocumentalId && x.hoja === hoja && fila !== null && x.filas.includes(fila))
  return s
    ? { estado: 'encontrada', sobretasa: s }
    : { estado: 'pendiente', motivo: 'No se conoce la sobretasa aplicable a este periodo: falta la vigencia del cambio contractual (0.58 → 0.45) o su convenio.' }
}
