/**
 * Proyección de pagos futuros: ESCENARIO HIPOTÉTICO, no obligación contractual.
 *
 * Base: saldo de cada crédito al último corte disponible.
 * Capital: lineal, saldo / meses restantes al vencimiento (no hay tablas contractuales).
 * Intereses: saldo al inicio del mes × (TIIE supuesta + choque + sobretasa vigente) / 12.
 * Regla de referencia: 07_reglas_de_calculo.md §9 (el handover usa días/360; el
 * prototipo usa tasa/12, igual que sus pagos observados).
 */
import { CREDITOS, PAGOS_FLAT, saldoCreditoEnCorte } from './generate'
import { DISPONIBILIDAD } from './queries'
import { disposicionesConRegistro } from './expediente'
import { tasaVigenteEnCorte } from './tasas'
import { addMonths, monthDiff, monthKey, monthRange } from '@/utils/dates'

export type Horizonte = 12 | 24 | 36 | 'vencimiento'

export interface SupuestosProyeccion {
  /** Choque sobre la TIIE en puntos base (−200 a +200, pasos de 25). */
  choquePb: number
  horizonte: Horizonte
}

export const SUPUESTOS_INICIALES: SupuestosProyeccion = { choquePb: 0, horizonte: 24 }
export const CHOQUES_PB = Array.from({ length: 17 }, (_, i) => -200 + i * 25)
export const HORIZONTES: Horizonte[] = [12, 24, 36, 'vencimiento']

/** Supuestos que el usuario no puede cambiar; se muestran siempre junto a la simulación. */
export const SUPUESTOS_FIJOS = [
  'Calendario de capital lineal: saldo al corte / meses restantes al vencimiento (no hay tablas de amortización contractuales en el prototipo).',
  'TIIE futura constante al último valor observado, más el choque elegido.',
  'Sobretasa vigente al corte, constante durante todo el horizonte.',
  'Intereses mensuales = saldo al inicio del mes × tasa anual / 12 (misma convención que los pagos del prototipo; el handover usa días/360).',
  'Sin nuevas disposiciones, refinanciamientos, prepagos ni coberturas.',
]

export interface MesFlujo {
  mes: string
  capital: number
  intereses: number
}

export interface CreditoProyectado {
  creditoId: string
  nombre: string
  acreedor: string
  saldoInicial: number
  capital: number
  intereses: number
  saldoFinal: number
  tasaSupuesta: number
  sobretasa: number
  vencimiento: string
  ultimoMesProyectado: string | null
  liquidaEnHorizonte: boolean
}

export interface Exclusion {
  credito: string
  motivo: string
}

export interface ResultadoProyeccion {
  supuestos: SupuestosProyeccion
  corteBase: string
  tiieBase: number
  tiieSupuesta: number
  mesInicio: string
  mesFin: string
  porMes: MesFlujo[]
  porCredito: CreditoProyectado[]
  totales: { capital: number; intereses: number }
  exclusiones: Exclusion[]
}

const esCuponCero = (tipo: string) => tipo === 'Bono cupón cero'

export function proyectar(supuestos: SupuestosProyeccion = SUPUESTOS_INICIALES): ResultadoProyeccion {
  const corte = DISPONIBILIDAD.ultimo
  const mesInicio = addMonths(corte, 1)
  const exclusiones: Exclusion[] = []
  const variables = CREDITOS.filter((c) => !esCuponCero(c.tipoFinanciamiento))
  const ultimoVencimiento = variables.map((c) => monthKey(c.fechaVencimiento)).sort().pop() ?? mesInicio
  const mesFin = supuestos.horizonte === 'vencimiento' ? ultimoVencimiento : addMonths(corte, supuestos.horizonte)
  const tiieBase = tasaVigenteEnCorte(variables[0], corte).tiie
  const tiieSupuesta = tiieBase + supuestos.choquePb / 100

  const porMesMap = new Map(monthRange(mesInicio, mesFin).map((m) => [m, { mes: m, capital: 0, intereses: 0 }]))
  const porCredito: CreditoProyectado[] = []

  for (const c of CREDITOS) {
    if (esCuponCero(c.tipoFinanciamiento)) {
      exclusiones.push({ credito: c.nombre, motivo: 'Bono cupón cero: el capital lo cubre el Gobierno Federal; no genera pagos del Estado en el prototipo.' })
      continue
    }
    const sinImportes = disposicionesConRegistro(c).filas.filter((f) => f.disposicion === null)
    if (sinImportes.length) {
      exclusiones.push({
        credito: c.nombre,
        motivo: `el archivo fuente registra ${sinImportes.length} disposición(es) sin importes en el prototipo (${sinImportes.map((f) => f.numero).join(', ')}). La simulación usa solo los saldos cargados y puede subestimar los pagos.`,
      })
    }
    const saldo0 = saldoCreditoEnCorte(c, corte)
    const venc = monthKey(c.fechaVencimiento)
    const t = tasaVigenteEnCorte(c, corte)
    const tasa = tiieSupuesta + t.sobretasa
    if (saldo0 <= 0) {
      exclusiones.push({ credito: c.nombre, motivo: 'Liquidado al corte base: sin pagos futuros.' })
      continue
    }
    const restantes = monthDiff(corte, venc)
    if (restantes <= 0) {
      exclusiones.push({ credito: c.nombre, motivo: 'Vencido con saldo al corte base: requiere revisión, no se proyecta.' })
      continue
    }
    const cuota = saldo0 / restantes
    let saldo = saldo0
    let capitalTotal = 0
    let interesesTotal = 0
    let ultimo: string | null = null
    for (const m of monthRange(mesInicio, venc < mesFin ? venc : mesFin)) {
      const capital = m === venc ? saldo : Math.min(cuota, saldo)
      const intereses = (saldo * tasa) / 100 / 12
      saldo = Math.max(saldo - capital, 0)
      capitalTotal += capital
      interesesTotal += intereses
      ultimo = m
      const acc = porMesMap.get(m)!
      acc.capital += capital
      acc.intereses += intereses
    }
    porCredito.push({
      creditoId: c.id,
      nombre: c.nombre,
      acreedor: c.acreedor,
      saldoInicial: saldo0,
      capital: capitalTotal,
      intereses: interesesTotal,
      saldoFinal: saldo,
      tasaSupuesta: tasa,
      sobretasa: t.sobretasa,
      vencimiento: c.fechaVencimiento,
      ultimoMesProyectado: ultimo,
      liquidaEnHorizonte: saldo <= 0.005,
    })
  }

  const porMes = Array.from(porMesMap.values())
  return {
    supuestos,
    corteBase: corte,
    tiieBase,
    tiieSupuesta,
    mesInicio,
    mesFin,
    porMes,
    porCredito,
    totales: {
      capital: porCredito.reduce((s, c) => s + c.capital, 0),
      intereses: porCredito.reduce((s, c) => s + c.intereses, 0),
    },
    exclusiones,
  }
}

/** Pagos observados por mes de los últimos n meses hasta el corte base (para contrastar con la simulación). */
export function observadoUltimosMeses(n = 12): MesFlujo[] {
  const fin = DISPONIBILIDAD.ultimo
  return monthRange(addMonths(fin, -(n - 1)), fin).map((m) => {
    const pagos = PAGOS_FLAT.filter((p) => monthKey(p.fecha) === m)
    return { mes: m, capital: pagos.reduce((s, p) => s + p.capital, 0), intereses: pagos.reduce((s, p) => s + p.intereses, 0) }
  })
}

/** Id del bloque reportable con los supuestos: 'proyeccion|choque=50|h=24'. */
export function idBloqueProyeccion(s: SupuestosProyeccion): string {
  return `proyeccion|choque=${s.choquePb}|h=${s.horizonte}`
}

export function leerIdBloqueProyeccion(id: string): SupuestosProyeccion | null {
  const m = /^proyeccion\|choque=(-?\d+)\|h=(12|24|36|vencimiento)$/.exec(id)
  if (!m) return null
  const choque = Number(m[1])
  if (!CHOQUES_PB.includes(choque)) return null
  return { choquePb: choque, horizonte: m[2] === 'vencimiento' ? 'vencimiento' : (Number(m[2]) as Horizonte) }
}
