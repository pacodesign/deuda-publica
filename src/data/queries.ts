/** Funciones de agregación sobre los datos generados: saldos, composición, histórico. */
import type { Credito, CategoriaAcreedor } from '@/types'
import { CREDITOS, CORTES, saldoCreditoEnCorte, estatusCreditoEnCorte, PAGOS_FLAT } from './generate'
import { CORTE_ACTUAL, INICIO_ADMINISTRACION } from './seed'
import { monthKey, monthRange } from '@/utils/dates'
import {
  cierreAnioAnterior,
  mesesAnioAnterior,
  resolverPeriodo,
  type Disponibilidad,
  type Periodo,
  type PeriodoResuelto,
} from '@/utils/periodos'

export function totalSaldoEnCorte(corteKey: string): number {
  return CREDITOS.reduce((s, c) => s + saldoCreditoEnCorte(c, corteKey), 0)
}

export function creditosActivosEnCorte(corteKey: string): number {
  return CREDITOS.filter((c) => estatusCreditoEnCorte(c, corteKey) !== 'Liquidado').length
}

export interface DesgloseItem {
  clave: string
  saldo: number
  porcentaje: number
}

export function composicionPorCategoria(corteKey: string): DesgloseItem[] {
  const total = totalSaldoEnCorte(corteKey) || 1
  const categorias: CategoriaAcreedor[] = ['Banca comercial', 'Banca de desarrollo']
  return categorias.map((cat) => {
    const saldo = CREDITOS.filter((c) => c.categoria === cat).reduce(
      (s, c) => s + saldoCreditoEnCorte(c, corteKey),
      0,
    )
    return { clave: cat, saldo, porcentaje: (saldo / total) * 100 }
  })
}

export function composicionPorAcreedor(corteKey: string): DesgloseItem[] {
  const total = totalSaldoEnCorte(corteKey) || 1
  const acreedores = Array.from(new Set(CREDITOS.map((c) => c.acreedor)))
  return acreedores
    .map((acreedor) => {
      const saldo = CREDITOS.filter((c) => c.acreedor === acreedor).reduce(
        (s, c) => s + saldoCreditoEnCorte(c, corteKey),
        0,
      )
      return { clave: acreedor, saldo, porcentaje: (saldo / total) * 100 }
    })
    .sort((a, b) => b.saldo - a.saldo)
}

function enEjercicio(fechaPago: string, corteKey: string): boolean {
  const anioCorte = corteKey.slice(0, 4)
  return fechaPago.startsWith(anioCorte) && monthKey(fechaPago) <= corteKey
}

export function capitalPagadoEnEjercicio(corteKey: string): number {
  return PAGOS_FLAT.filter((p) => enEjercicio(p.fecha, corteKey)).reduce((s, p) => s + p.capital, 0)
}

export function interesesPagadosEnEjercicio(corteKey: string): number {
  return PAGOS_FLAT.filter((p) => enEjercicio(p.fecha, corteKey)).reduce((s, p) => s + p.intereses, 0)
}

export interface PuntoEvolucion {
  mes: string
  saldo: number
}

export function evolucionSaldoTotal(desdeKey: string, hastaKey: string): PuntoEvolucion[] {
  return monthRange(desdeKey, hastaKey).map((mk) => ({ mes: mk, saldo: totalSaldoEnCorte(mk) }))
}

export function evolucionSaldoCredito(credito: Credito, desdeKey: string, hastaKey: string): PuntoEvolucion[] {
  return monthRange(desdeKey, hastaKey).map((mk) => ({ mes: mk, saldo: saldoCreditoEnCorte(credito, mk) }))
}

export interface FotografiaCorte {
  corteKey: string
  saldoTotal: number
  capitalAcumulado: number
  interesesAcumulado: number
  porBanco: DesgloseItem[]
  porCredito: DesgloseItem[]
  porTipo: DesgloseItem[]
}

export function fotografiaEnCorte(corteKey: string): FotografiaCorte {
  const pagosHastaCorte = PAGOS_FLAT.filter((p) => monthKey(p.fecha) <= corteKey)
  const capitalAcumulado = pagosHastaCorte.reduce((s, p) => s + p.capital, 0)
  const interesesAcumulado = pagosHastaCorte.reduce((s, p) => s + p.intereses, 0)
  const saldoTotal = totalSaldoEnCorte(corteKey)

  const porBanco = composicionPorAcreedor(corteKey)
  const porTipo = composicionPorCategoria(corteKey)
  const porCredito: DesgloseItem[] = CREDITOS.map((c) => ({
    clave: c.nombre,
    saldo: saldoCreditoEnCorte(c, corteKey),
    porcentaje: 0,
  }))
    .sort((a, b) => b.saldo - a.saldo)
    .map((item) => ({ ...item, porcentaje: (item.saldo / (saldoTotal || 1)) * 100 }))

  return { corteKey, saldoTotal, capitalAcumulado, interesesAcumulado, porBanco, porCredito, porTipo }
}

export function pagadoDuranteAdministracion(): { capital: number; intereses: number; total: number } {
  const pagos = PAGOS_FLAT.filter((p) => p.fecha >= INICIO_ADMINISTRACION)
  const capital = pagos.reduce((s, p) => s + p.capital, 0)
  const intereses = pagos.reduce((s, p) => s + p.intereses, 0)
  return { capital, intereses, total: capital + intereses }
}

export function creditoPorId(id: string): Credito | undefined {
  return CREDITOS.find((c) => c.id === id)
}

export function disposicionPorId(creditoId: string, disposicionId: string) {
  const credito = creditoPorId(creditoId)
  const disposicion = credito?.disposiciones.find((d) => d.id === disposicionId)
  return { credito, disposicion }
}

export const CORTES_DISPONIBLES = CORTES

/** Rango de cortes cerrados con datos en el prototipo. */
export const DISPONIBILIDAD: Disponibilidad = { primero: CORTES[0].id, ultimo: CORTE_ACTUAL }

export interface FlujosPeriodo {
  capital: number
  intereses: number
}

/** Suma de flujos (amortizaciones e intereses) pagados en los meses dados. */
export function flujosEnMeses(meses: string[]): FlujosPeriodo {
  const set = new Set(meses)
  return PAGOS_FLAT.filter((p) => set.has(monthKey(p.fecha))).reduce(
    (acc, p) => ({ capital: acc.capital + p.capital, intereses: acc.intereses + p.intereses }),
    { capital: 0, intereses: 0 },
  )
}

export interface ComparativoAnioAnterior {
  /** Saldo al cierre de diciembre del año anterior; null si ese corte no existe. */
  saldoReferencia: { corte: string; saldo: number } | null
  /** Flujos de los mismos meses del año anterior; null si alguno de esos meses no tiene corte. */
  flujosReferencia: { meses: string[]; flujos: FlujosPeriodo } | null
}

export interface ResumenPeriodo {
  resuelto: PeriodoResuelto
  /** Existencia al corte de saldo; null si el periodo no tiene cortes. */
  saldoAlCierre: number | null
  flujos: FlujosPeriodo
  creditosActivos: number | null
  comparativo: ComparativoAnioAnterior
}

function corteDisponible(mes: string): boolean {
  return mes >= DISPONIBILIDAD.primero && mes <= DISPONIBILIDAD.ultimo
}

export function resumenPeriodo(periodo: Periodo): ResumenPeriodo {
  const resuelto = resolverPeriodo(periodo, DISPONIBILIDAD)
  const { corteSaldo, mesesFlujo } = resuelto

  let saldoReferencia: ComparativoAnioAnterior['saldoReferencia'] = null
  if (corteSaldo) {
    const corteRef = cierreAnioAnterior(corteSaldo)
    if (corteDisponible(corteRef)) saldoReferencia = { corte: corteRef, saldo: totalSaldoEnCorte(corteRef) }
  }

  const mesesRef = mesesAnioAnterior(mesesFlujo)
  const flujosReferencia =
    mesesRef.length > 0 && mesesRef.every(corteDisponible) ? { meses: mesesRef, flujos: flujosEnMeses(mesesRef) } : null

  return {
    resuelto,
    saldoAlCierre: corteSaldo ? totalSaldoEnCorte(corteSaldo) : null,
    flujos: flujosEnMeses(mesesFlujo),
    creditosActivos: corteSaldo ? creditosActivosEnCorte(corteSaldo) : null,
    comparativo: { saldoReferencia, flujosReferencia },
  }
}
