/** Motor del generador de consultas personalizadas (pantalla "Pagos"). */
import { PAGOS_FLAT, CREDITOS, saldoCreditoEnCorte } from './generate'
import { totalSaldoEnCorte } from './queries'
import { monthKey, monthLabel } from '@/utils/dates'
import type { Credito } from '@/types'

export type TipoConsulta = 'Pagos' | 'Saldos' | 'Intereses' | 'Amortizaciones'
export type Mostrar = 'Capital' | 'Intereses' | 'Capital + intereses' | 'Saldo'
export type AgruparPor = 'Banco' | 'Crédito' | 'Tipo de deuda' | 'Año' | 'Mes'

export interface ConsultaParams {
  tipo: TipoConsulta
  mostrar: Mostrar
  anioInicio: number
  anioFin: number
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

export function ejecutarConsulta(params: ConsultaParams): ResultadoConsulta {
  const { tipo, mostrar, anioInicio, anioFin, agruparPor } = params
  const desde = `${anioInicio}-01-01`
  const hasta = `${anioFin}-12-31`

  if (tipo === 'Saldos') {
    const corteKey = `${anioFin}-12` <= '2026-08' ? `${anioFin}-12` : '2026-08'
    const corteAjustado = corteKey > '2026-08' ? '2026-08' : corteKey
    const grupos = new Map<string, number>()
    CREDITOS.forEach((c) => {
      const clave = creditoClave(c, agruparPor === 'Año' || agruparPor === 'Mes' ? 'Crédito' : agruparPor)
      const saldo = saldoCreditoEnCorte(c, corteAjustado)
      grupos.set(clave, (grupos.get(clave) ?? 0) + saldo)
    })
    const filas = Array.from(grupos.entries())
      .map(([clave, valor]) => ({ clave, valor }))
      .sort((a, b) => b.valor - a.valor)
    return { total: totalSaldoEnCorte(corteAjustado), filas, etiquetaValor: 'Saldo' }
  }

  const pagosFiltrados = PAGOS_FLAT.filter((p) => p.fecha >= desde && p.fecha <= hasta)
  const base = tipo === 'Intereses' ? pagosFiltrados : pagosFiltrados

  const grupos = new Map<string, { capital: number; intereses: number }>()
  base.forEach((p) => {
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
    if (mostrar === 'Saldo') return acc.capital + acc.intereses
    return acc.capital + acc.intereses
  }

  const filas = Array.from(grupos.entries())
    .map(([clave, acc]) => ({ clave, valor: calcularValor(acc), capital: acc.capital, intereses: acc.intereses }))
    .sort((a, b) => b.valor - a.valor)

  const total = filas.reduce((s, f) => s + f.valor, 0)
  const etiquetaValor =
    tipo === 'Intereses' ? 'Intereses' : tipo === 'Amortizaciones' ? 'Capital amortizado' : mostrar

  return { total, filas, etiquetaValor }
}

export interface Escenario {
  id: string
  nombre: string
  descripcion: string
  params: ConsultaParams
}

export const ESCENARIOS_RAPIDOS: Escenario[] = [
  {
    id: 'pagado-administracion',
    nombre: 'Pagado durante la administración',
    descripcion: 'Capital + intereses pagados desde octubre de 2024 a la fecha, por banco.',
    params: { tipo: 'Pagos', mostrar: 'Capital + intereses', anioInicio: 2024, anioFin: 2026, agruparPor: 'Banco' },
  },
  {
    id: 'intereses-2026',
    nombre: 'Intereses pagados en 2026',
    descripcion: 'Intereses pagados de enero a agosto de 2026, por crédito.',
    params: { tipo: 'Intereses', mostrar: 'Intereses', anioInicio: 2026, anioFin: 2026, agruparPor: 'Crédito' },
  },
  {
    id: 'saldo-por-banco',
    nombre: 'Saldo por banco',
    descripcion: 'Saldo vigente al corte más reciente, agrupado por banco.',
    params: { tipo: 'Saldos', mostrar: 'Saldo', anioInicio: 2026, anioFin: 2026, agruparPor: 'Banco' },
  },
  {
    id: 'creditos-por-saldo',
    nombre: 'Créditos ordenados por saldo',
    descripcion: 'Saldo vigente al corte más reciente, por crédito, de mayor a menor.',
    params: { tipo: 'Saldos', mostrar: 'Saldo', anioInicio: 2026, anioFin: 2026, agruparPor: 'Crédito' },
  },
]
