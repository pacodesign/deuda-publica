/**
 * Tasas de interés: TIIE mensual, historial de sobretasa con vigencias y tasa
 * integrada vigente a un corte. Al consultar un corte histórico se usa el valor
 * vigente en esa fecha, nunca el actual para todos los años.
 */
import type { Credito, VersionSobretasa } from '@/types'
import { TIIE_MENSUAL } from './seed'
import { monthKey, monthRange } from '@/utils/dates'

/** true si la tabla de TIIE tiene el mes; fuera de ella no hay dato (no se repite el último). */
export function tiieDisponible(mk: string): boolean {
  return TIIE_MENSUAL[mk] !== undefined
}

export function tiieDelMes(mk: string): number {
  if (TIIE_MENSUAL[mk] !== undefined) return TIIE_MENSUAL[mk]
  // Fuera de la tabla mock: sostiene el último valor conocido.
  const keys = Object.keys(TIIE_MENSUAL).sort()
  return TIIE_MENSUAL[keys[keys.length - 1]]
}

function diaAnterior(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

/** Primera versión = sobretasa pactada en la contratación; cada cambio cierra la versión anterior. */
export function construirHistorialSobretasa(
  fechaContratacion: string,
  sobretasaInicial: number,
  cambios: { desde: string; sobretasa: number; nota: string }[] = [],
): VersionSobretasa[] {
  const ordenados = [...cambios].sort((a, b) => a.desde.localeCompare(b.desde))
  const versiones: VersionSobretasa[] = [
    { desde: fechaContratacion, hasta: null, sobretasa: sobretasaInicial, nota: 'Pactada en el contrato', esDemo: false },
    ...ordenados.map((c) => ({ desde: c.desde, hasta: null, sobretasa: c.sobretasa, nota: c.nota, esDemo: true })),
  ]
  return versiones.map((v, i) => (i < versiones.length - 1 ? { ...v, hasta: diaAnterior(versiones[i + 1].desde) } : v))
}

/** Versión vigente en el mes dado ('YYYY-MM'); antes de la contratación devuelve la primera. */
export function versionVigente(historial: VersionSobretasa[], mk: string): VersionSobretasa {
  let vigente = historial[0]
  for (const v of historial) {
    if (monthKey(v.desde) <= mk) vigente = v
  }
  return vigente
}

export function sobretasaVigente(historial: VersionSobretasa[], mk: string): number {
  return versionVigente(historial, mk).sobretasa
}

export interface TasaEnCorte {
  corte: string
  tiie: number
  sobretasa: number
  tasaIntegrada: number
  version: VersionSobretasa
  /** Los bonos cupón cero no pagan tasa variable periódica. */
  aplica: boolean
  /** false si el mes no tiene TIIE en la tabla: la tasa no debe mostrarse como dato. */
  tiieDisponible: boolean
}

export function tasaVigenteEnCorte(credito: Credito, corte: string): TasaEnCorte {
  const version = versionVigente(credito.historialSobretasa, corte)
  const aplica = credito.tipoFinanciamiento !== 'Bono cupón cero'
  const tiie = tiieDelMes(corte)
  return { corte, tiie, sobretasa: version.sobretasa, tasaIntegrada: tiie + version.sobretasa, version, aplica, tiieDisponible: tiieDisponible(corte) }
}

export function serieTasaIntegrada(credito: Credito, desde: string, hasta: string): TasaEnCorte[] {
  return monthRange(desde, hasta).map((mk) => tasaVigenteEnCorte(credito, mk))
}

export interface HistorialEnPeriodo {
  /** Versiones con vigencia iniciada hasta el corte (las posteriores no se muestran). */
  versiones: VersionSobretasa[]
  vigente: VersionSobretasa
  /** Cuántas modificaciones ocurren después del corte seleccionado. */
  posteriores: number
}

/** Historial de sobretasa tal como se conocía al corte: sin revelar cambios posteriores. */
export function historialHastaCorte(historial: VersionSobretasa[], corte: string): HistorialEnPeriodo {
  const versiones = historial.filter((v, i) => i === 0 || monthKey(v.desde) <= corte)
  return { versiones, vigente: versionVigente(historial, corte), posteriores: historial.length - versiones.length }
}
