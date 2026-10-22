/**
 * Periodos de consulta (mes, trimestre, año, rango) y su resolución contra los
 * cortes disponibles. Funciones puras, sin dependencia de los datos mock.
 *
 * Regla de semántica:
 * - Saldos son existencias: se toman del último corte cerrado dentro del periodo
 *   y nunca se suman entre meses.
 * - Flujos (amortizaciones, intereses) se suman sobre los meses del periodo que
 *   tienen corte disponible.
 */
import { addMonths, monthLabel, monthRange } from './dates'

export type TipoPeriodo = 'mes' | 'trimestre' | 'anio' | 'rango'

export interface Periodo {
  tipo: TipoPeriodo
  inicio: string // 'YYYY-MM'
  fin: string // 'YYYY-MM'
}

export interface Disponibilidad {
  primero: string // primer corte con datos, 'YYYY-MM'
  ultimo: string // último corte cerrado, 'YYYY-MM'
}

export type EstadoPeriodo = 'completo' | 'parcial' | 'no-disponible'

export interface PeriodoResuelto {
  periodo: Periodo
  etiqueta: string
  estado: EstadoPeriodo
  /** Meses del periodo con corte disponible: los que se suman en flujos. */
  mesesFlujo: string[]
  /** Meses del periodo sin corte (anteriores al inicio de datos o aún no cerrados). */
  mesesFaltantes: string[]
  /** Corte del que se toma el saldo; null si no hay ningún corte cerrado en el periodo. */
  corteSaldo: string | null
  /** true si el saldo corresponde al cierre del periodo y no a un corte anterior. */
  saldoEsCierreDelPeriodo: boolean
}

const MES_RE = /^(\d{4})-(0[1-9]|1[0-2])$/
const NOMBRE_TRIMESTRE = ['Primer', 'Segundo', 'Tercer', 'Cuarto']

export function esMesValido(key: string): boolean {
  return MES_RE.test(key)
}

export function periodoMes(mes: string): Periodo {
  return { tipo: 'mes', inicio: mes, fin: mes }
}

export function periodoTrimestre(anio: number, trimestre: number): Periodo {
  const mesInicio = (trimestre - 1) * 3 + 1
  return {
    tipo: 'trimestre',
    inicio: `${anio}-${String(mesInicio).padStart(2, '0')}`,
    fin: `${anio}-${String(mesInicio + 2).padStart(2, '0')}`,
  }
}

export function periodoAnio(anio: number): Periodo {
  return { tipo: 'anio', inicio: `${anio}-01`, fin: `${anio}-12` }
}

export function periodoRango(inicio: string, fin: string): Periodo {
  return { tipo: 'rango', inicio, fin }
}

/** Devuelve un mensaje de error si el periodo no es válido, o null. */
export function validarPeriodo(p: Periodo): string | null {
  if (!esMesValido(p.inicio) || !esMesValido(p.fin)) return 'La fecha no es válida. Usa el formato año-mes.'
  if (p.inicio > p.fin) return 'La fecha inicial es posterior a la fecha final.'
  return null
}

export function trimestreDeMes(mes: string): number {
  return Math.floor((Number(mes.slice(5, 7)) - 1) / 3) + 1
}

export function etiquetaPeriodo(p: Periodo): string {
  const anio = p.inicio.slice(0, 4)
  switch (p.tipo) {
    case 'mes':
      return monthLabel(p.inicio)
    case 'trimestre':
      return `${NOMBRE_TRIMESTRE[trimestreDeMes(p.inicio) - 1]} trimestre ${anio}`
    case 'anio':
      return `Año ${anio}`
    case 'rango':
      return p.inicio === p.fin ? monthLabel(p.inicio) : `${monthLabel(p.inicio)} – ${monthLabel(p.fin)}`
  }
}

/** Serializa para la URL: '2026-08', '2026-Q3', '2026', '2025-03_2026-02'. */
export function serializarPeriodo(p: Periodo): string {
  switch (p.tipo) {
    case 'mes':
      return p.inicio
    case 'trimestre':
      return `${p.inicio.slice(0, 4)}-Q${trimestreDeMes(p.inicio)}`
    case 'anio':
      return p.inicio.slice(0, 4)
    case 'rango':
      return `${p.inicio}_${p.fin}`
  }
}

/** Interpreta un periodo serializado. Devuelve null si el texto no es válido. */
export function parsePeriodo(texto: string | null | undefined): Periodo | null {
  if (!texto) return null
  let p: Periodo | null = null
  const trimestre = /^(\d{4})-Q([1-4])$/.exec(texto)
  if (esMesValido(texto)) p = periodoMes(texto)
  else if (trimestre) p = periodoTrimestre(Number(trimestre[1]), Number(trimestre[2]))
  else if (/^\d{4}$/.test(texto)) p = periodoAnio(Number(texto))
  else if (texto.includes('_')) {
    const [inicio, fin] = texto.split('_')
    p = periodoRango(inicio, fin)
  }
  return p && validarPeriodo(p) === null ? p : null
}

/** Cruza un periodo con los cortes disponibles. */
export function resolverPeriodo(p: Periodo, disp: Disponibilidad): PeriodoResuelto {
  const etiqueta = etiquetaPeriodo(p)
  if (validarPeriodo(p) !== null) {
    return {
      periodo: p,
      etiqueta,
      estado: 'no-disponible',
      mesesFlujo: [],
      mesesFaltantes: [],
      corteSaldo: null,
      saldoEsCierreDelPeriodo: false,
    }
  }
  const meses = monthRange(p.inicio, p.fin)
  const mesesFlujo = meses.filter((m) => m >= disp.primero && m <= disp.ultimo)
  const mesesFaltantes = meses.filter((m) => m < disp.primero || m > disp.ultimo)
  const corteSaldo = mesesFlujo.length > 0 ? mesesFlujo[mesesFlujo.length - 1] : null
  const estado: EstadoPeriodo =
    mesesFlujo.length === 0 ? 'no-disponible' : mesesFaltantes.length === 0 ? 'completo' : 'parcial'
  return {
    periodo: p,
    etiqueta,
    estado,
    mesesFlujo,
    mesesFaltantes,
    corteSaldo,
    saldoEsCierreDelPeriodo: corteSaldo === p.fin,
  }
}

/** Mismos meses desplazados un año atrás (para comparar flujos contra el año anterior). */
export function mesesAnioAnterior(meses: string[]): string[] {
  return meses.map((m) => addMonths(m, -12))
}

/** Corte de diciembre del año anterior al corte dado (referencia de saldo). */
export function cierreAnioAnterior(corte: string): string {
  return `${Number(corte.slice(0, 4)) - 1}-12`
}

/** Ajusta un periodo cualquiera al tipo pedido, usando su mes final como ancla. */
export function convertirPeriodo(p: Periodo, tipo: TipoPeriodo, disp: Disponibilidad): Periodo {
  const ancla = p.fin > disp.ultimo ? disp.ultimo : p.fin < disp.primero ? disp.primero : p.fin
  const anio = Number(ancla.slice(0, 4))
  switch (tipo) {
    case 'mes':
      return periodoMes(ancla)
    case 'trimestre':
      return periodoTrimestre(anio, trimestreDeMes(ancla))
    case 'anio':
      return periodoAnio(anio)
    case 'rango': {
      const inicio = p.inicio < disp.primero ? disp.primero : p.inicio > ancla ? ancla : p.inicio
      return periodoRango(inicio, ancla)
    }
  }
}
