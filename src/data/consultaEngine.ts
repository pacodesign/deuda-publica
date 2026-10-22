/** Motor del generador de consultas personalizadas (pantalla "Pagos"). */
import { PAGOS_FLAT, CREDITOS, saldoCreditoEnCorte } from './generate'
import { totalSaldoEnCorte, DISPONIBILIDAD } from './queries'
import { CORTE_ACTUAL, INICIO_ADMINISTRACION } from './seed'
import { monthKey, monthLabel } from '@/utils/dates'
import { periodoAnio, periodoMes, periodoRango, resolverPeriodo, type Periodo, type PeriodoResuelto } from '@/utils/periodos'
import type { Credito } from '@/types'

export type TipoConsulta = 'Pagos' | 'Saldos' | 'Intereses' | 'Amortizaciones'
// "Saldo" no es una opción de pagos: es una existencia y se consulta con tipo 'Saldos'.
export type Mostrar = 'Capital' | 'Intereses' | 'Capital + intereses'
export type AgruparPor = 'Banco' | 'Crédito' | 'Tipo de deuda' | 'Año' | 'Mes'

export interface ConsultaParams {
  tipo: TipoConsulta
  mostrar: Mostrar
  agruparPor: AgruparPor
}

export interface FilaResultado {
  clave: string
  valor: number
  capital?: number
  intereses?: number
}

export interface ResultadoConsulta {
  total: number
  filas: FilaResultado[]
  etiquetaValor: string
  resuelto: PeriodoResuelto
}

function claveAgrupacion(p: (typeof PAGOS_FLAT)[number], agruparPor: AgruparPor): string {
  switch (agruparPor) {
    case 'Banco':
      return p.acreedor
    case 'Crédito':
      return p.creditoNombre
    case 'Tipo de deuda':
      return p.categoria
    case 'Año':
      return p.fecha.slice(0, 4)
    case 'Mes':
      return monthLabel(monthKey(p.fecha))
  }
}

function creditoClave(c: Credito, agruparPor: AgruparPor): string {
  switch (agruparPor) {
    case 'Banco':
      return c.acreedor
    case 'Tipo de deuda':
      return c.categoria
    case 'Crédito':
      return c.nombre
    default:
      return c.nombre
  }
}

/** Agrupaciones válidas para saldos: un saldo es una existencia al corte y no se reparte por año o mes. */
export function agrupacionesPermitidas(tipo: TipoConsulta): AgruparPor[] {
  return tipo === 'Saldos' ? ['Banco', 'Crédito', 'Tipo de deuda'] : ['Banco', 'Crédito', 'Tipo de deuda', 'Año', 'Mes']
}

export function ejecutarConsulta(params: ConsultaParams, periodo: Periodo): ResultadoConsulta {
  const { tipo, mostrar, agruparPor } = params
  const resuelto = resolverPeriodo(periodo, DISPONIBILIDAD)

  if (tipo === 'Saldos') {
    const corte = resuelto.corteSaldo
    if (!corte) return { total: 0, filas: [], etiquetaValor: 'Saldo al cierre', resuelto }
    const grupos = new Map<string, number>()
    CREDITOS.forEach((c) => {
      const clave = creditoClave(c, agruparPor)
      const saldo = saldoCreditoEnCorte(c, corte)
      grupos.set(clave, (grupos.get(clave) ?? 0) + saldo)
    })
    const filas = Array.from(grupos.entries())
      .map(([clave, valor]) => ({ clave, valor }))
      .sort((a, b) => b.valor - a.valor)
    return { total: totalSaldoEnCorte(corte), filas, etiquetaValor: 'Saldo al cierre', resuelto }
  }

  const meses = new Set(resuelto.mesesFlujo)
  const pagosFiltrados = PAGOS_FLAT.filter((p) => meses.has(monthKey(p.fecha)))

  const grupos = new Map<string, { capital: number; intereses: number }>()
  pagosFiltrados.forEach((p) => {
    const clave = claveAgrupacion(p, agruparPor)
    const acc = grupos.get(clave) ?? { capital: 0, intereses: 0 }
    acc.capital += p.capital
    acc.intereses += p.intereses
    grupos.set(clave, acc)
  })

  const calcularValor = (acc: { capital: number; intereses: number }): number => {
    if (tipo === 'Intereses') return acc.intereses
    if (tipo === 'Amortizaciones') return acc.capital
    if (mostrar === 'Capital') return acc.capital
    if (mostrar === 'Intereses') return acc.intereses
    return acc.capital + acc.intereses
  }

  const filas = Array.from(grupos.entries())
    .map(([clave, acc]) => ({ clave, valor: calcularValor(acc), capital: acc.capital, intereses: acc.intereses }))
    .sort((a, b) => b.valor - a.valor)

  const total = filas.reduce((s, f) => s + f.valor, 0)
  const etiquetaValor =
    tipo === 'Intereses' ? 'Intereses' : tipo === 'Amortizaciones' ? 'Capital amortizado' : mostrar

  return { total, filas, etiquetaValor, resuelto }
}

export interface Escenario {
  id: string
  nombre: string
  descripcion: string
  params: ConsultaParams
  periodo: Periodo
}

export const ESCENARIOS_RAPIDOS: Escenario[] = [
  {
    id: 'pagado-administracion',
    nombre: 'Pagado durante la administración',
    descripcion: 'Capital + intereses pagados desde octubre de 2024 al último corte, por banco.',
    params: { tipo: 'Pagos', mostrar: 'Capital + intereses', agruparPor: 'Banco' },
    periodo: periodoRango(monthKey(INICIO_ADMINISTRACION), CORTE_ACTUAL),
  },
  {
    id: 'intereses-2026',
    nombre: 'Intereses pagados en 2026',
    descripcion: 'Intereses pagados en 2026 hasta el último corte, por crédito.',
    params: { tipo: 'Intereses', mostrar: 'Intereses', agruparPor: 'Crédito' },
    periodo: periodoAnio(2026),
  },
  {
    id: 'saldo-por-banco',
    nombre: 'Saldo por banco',
    descripcion: 'Saldo vigente al corte más reciente, agrupado por banco.',
    params: { tipo: 'Saldos', mostrar: 'Capital + intereses', agruparPor: 'Banco' },
    periodo: periodoMes(CORTE_ACTUAL),
  },
  {
    id: 'creditos-por-saldo',
    nombre: 'Créditos ordenados por saldo',
    descripcion: 'Saldo vigente al corte más reciente, por crédito, de mayor a menor.',
    params: { tipo: 'Saldos', mostrar: 'Capital + intereses', agruparPor: 'Crédito' },
    periodo: periodoMes(CORTE_ACTUAL),
  },
]
