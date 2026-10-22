/**
 * Costo financiero descriptivo por periodo y por crédito.
 *
 * - Observado: capital e intereses pagados (suma de pagos), saldos y tasas vigentes.
 * - Estimación: tasa implícita anualizada = intereses pagados / saldo promedio,
 *   llevada a base anual con los meses que tiene el periodo. Siempre se etiqueta.
 * Regla de promedios ponderados: 07_reglas_de_calculo.md §8.
 */
import type { Credito, VersionSobretasa } from '@/types'
import { CREDITOS, PAGOS_FLAT, saldoCreditoEnCorte } from './generate'
import { DISPONIBILIDAD } from './queries'
import { tasaVigenteEnCorte } from './tasas'
import { monthKey } from '@/utils/dates'
import {
  etiquetaPeriodo,
  periodoAnio,
  periodoTrimestre,
  resolverPeriodo,
  serializarPeriodo,
  type Periodo,
} from '@/utils/periodos'

export type Granularidad = 'trimestre' | 'anio'

const esVariable = (c: Credito) => c.tipoFinanciamiento !== 'Bono cupón cero'

export interface FilaCostoPeriodo {
  clave: string
  etiqueta: string
  parcial: boolean
  meses: string[]
  corteCierre: string
  capital: number
  intereses: number
  /** Sin dato en el prototipo: null, nunca cero. */
  comisiones: null
  pagos: number
  saldoCierre: number
  /** Σ(saldo × tasa vigente) / Σ saldo de créditos a tasa variable al cierre; null si no hay saldo o falta TIIE. */
  tasaPromedioPonderada: number | null
  sobretasaPromedioPonderada: number | null
  /** Estimación: intereses / saldo promedio × 12 / meses × 100. */
  tasaImplicitaAnualizada: number | null
}

/** Periodos (trimestres o años) con al menos un corte disponible, en orden cronológico. */
export function periodosDisponibles(granularidad: Granularidad): Periodo[] {
  const a0 = Number(DISPONIBILIDAD.primero.slice(0, 4))
  const a1 = Number(DISPONIBILIDAD.ultimo.slice(0, 4))
  const out: Periodo[] = []
  for (let a = a0; a <= a1; a++) {
    if (granularidad === 'anio') out.push(periodoAnio(a))
    else for (let q = 1; q <= 4; q++) out.push(periodoTrimestre(a, q))
  }
  return out.filter((p) => resolverPeriodo(p, DISPONIBILIDAD).estado !== 'no-disponible')
}

function promediosPonderados(creditos: Credito[], corte: string) {
  let saldo = 0
  let sumaTasa = 0
  let sumaSobretasa = 0
  let faltaTiie = false
  for (const c of creditos.filter(esVariable)) {
    const s = saldoCreditoEnCorte(c, corte)
    if (s <= 0) continue
    const t = tasaVigenteEnCorte(c, corte)
    if (!t.tiieDisponible) faltaTiie = true
    saldo += s
    sumaTasa += s * t.tasaIntegrada
    sumaSobretasa += s * t.sobretasa
  }
  if (saldo === 0) return { tasa: null, sobretasa: null }
  return { tasa: faltaTiie ? null : sumaTasa / saldo, sobretasa: sumaSobretasa / saldo }
}

function tasaImplicita(creditos: Credito[], meses: string[], intereses: number): number | null {
  const variables = creditos.filter(esVariable)
  const ids = new Set(variables.map((c) => c.id))
  // Saldo al inicio de cada mes = saldo al cierre del mes + capital pagado en el mes.
  const saldosInicio = meses.map((m) => {
    const capitalMes = PAGOS_FLAT.filter((p) => ids.has(p.creditoId) && monthKey(p.fecha) === m).reduce((s, p) => s + p.capital, 0)
    return variables.reduce((s, c) => s + saldoCreditoEnCorte(c, m), 0) + capitalMes
  })
  const promedio = saldosInicio.reduce((s, x) => s + x, 0) / (saldosInicio.length || 1)
  if (promedio <= 0 || meses.length === 0) return null
  return (intereses / promedio) * (12 / meses.length) * 100
}

function filaPeriodo(periodo: Periodo, creditos: Credito[]): FilaCostoPeriodo | null {
  const r = resolverPeriodo(periodo, DISPONIBILIDAD)
  if (!r.corteSaldo) return null
  const ids = new Set(creditos.map((c) => c.id))
  const meses = new Set(r.mesesFlujo)
  const pagos = PAGOS_FLAT.filter((p) => ids.has(p.creditoId) && meses.has(monthKey(p.fecha)))
  const intereses = pagos.reduce((s, p) => s + p.intereses, 0)
  const pp = promediosPonderados(creditos, r.corteSaldo)
  return {
    clave: serializarPeriodo(periodo),
    etiqueta: periodo.tipo === 'anio' ? periodo.inicio.slice(0, 4) : `${periodo.inicio.slice(0, 4)}-T${Math.ceil(Number(periodo.fin.slice(5)) / 3)}`,
    parcial: r.estado === 'parcial',
    meses: r.mesesFlujo,
    corteCierre: r.corteSaldo,
    capital: pagos.reduce((s, p) => s + p.capital, 0),
    intereses,
    comisiones: null,
    pagos: pagos.length,
    saldoCierre: creditos.reduce((s, c) => s + saldoCreditoEnCorte(c, r.corteSaldo!), 0),
    tasaPromedioPonderada: pp.tasa,
    sobretasaPromedioPonderada: pp.sobretasa,
    tasaImplicitaAnualizada: tasaImplicita(creditos, r.mesesFlujo, intereses),
  }
}

/** Serie por trimestre o año de la cartera completa o de un crédito. */
export function serieCosto(granularidad: Granularidad, creditoId?: string): FilaCostoPeriodo[] {
  const creditos = creditoId ? CREDITOS.filter((c) => c.id === creditoId) : CREDITOS
  return periodosDisponibles(granularidad)
    .map((p) => filaPeriodo(p, creditos))
    .filter((f): f is FilaCostoPeriodo => f !== null)
}

export interface CambioContractual {
  desde: string
  antes: number
  despues: number
  nota: string
  esDemo: boolean
}

export type EstadoTasa = 'vigente' | 'no-aplica' | 'sin-tiie'

export interface FilaCostoCredito {
  creditoId: string
  nombre: string
  acreedor: string
  disposiciones: number
  capital: number
  intereses: number
  comisiones: null
  pagos: number
  referencia: string
  estadoTasa: EstadoTasa
  tiie: number | null
  sobretasa: number | null
  tasaIntegrada: number | null
  tasaImplicitaAnualizada: number | null
  /** Cambios de sobretasa con vigencia que inicia dentro del periodo. */
  cambios: CambioContractual[]
}

function cambiosEnPeriodo(historial: VersionSobretasa[], inicio: string, fin: string): CambioContractual[] {
  return historial.flatMap((v, i) => {
    if (i === 0) return []
    const mk = monthKey(v.desde)
    if (mk < inicio || mk > fin) return []
    return [{ desde: v.desde, antes: historial[i - 1].sobretasa, despues: v.sobretasa, nota: v.nota, esDemo: v.esDemo }]
  })
}

export function costoPorCredito(periodo: Periodo): FilaCostoCredito[] {
  const r = resolverPeriodo(periodo, DISPONIBILIDAD)
  const corte = r.corteSaldo
  if (!corte) return []
  const meses = new Set(r.mesesFlujo)
  return CREDITOS.map((c) => {
    const pagos = PAGOS_FLAT.filter((p) => p.creditoId === c.id && meses.has(monthKey(p.fecha)))
    const intereses = pagos.reduce((s, p) => s + p.intereses, 0)
    const t = tasaVigenteEnCorte(c, corte)
    const estadoTasa: EstadoTasa = !t.aplica ? 'no-aplica' : !t.tiieDisponible ? 'sin-tiie' : 'vigente'
    return {
      creditoId: c.id,
      nombre: c.nombre,
      acreedor: c.acreedor,
      disposiciones: c.disposiciones.length,
      capital: pagos.reduce((s, p) => s + p.capital, 0),
      intereses,
      comisiones: null,
      pagos: pagos.length,
      referencia: t.aplica ? c.tasaReferenciaNombre : 'Tasa fija / cupón cero',
      estadoTasa,
      tiie: estadoTasa === 'vigente' ? t.tiie : null,
      sobretasa: t.aplica ? t.sobretasa : null,
      tasaIntegrada: estadoTasa === 'vigente' ? t.tasaIntegrada : null,
      tasaImplicitaAnualizada: t.aplica && pagos.length > 0 ? tasaImplicita([c], r.mesesFlujo, intereses) : null,
      cambios: cambiosEnPeriodo(c.historialSobretasa, periodo.inicio, periodo.fin),
    }
  })
}

export function etiquetaPeriodoCosto(p: Periodo): string {
  return etiquetaPeriodo(p)
}
