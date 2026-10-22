/**
 * Comparativo entre entidades con los valores publicados por SHCP.
 * Solo compara entidades de una misma medición (mismo trimestre y mismo archivo):
 * misma definición y mismo corte. La mediana la calcula el prototipo.
 * El orden es de menor a mayor valor y no implica una calificación.
 */
import { ENTIDAD_PROPIA, fuenteMedicion, medicionesPublicadas, type MedicionPublicada } from '.'

export type NumeroIndicador = 1 | 2 | 3

/** Las 32 entidades federativas; las que no aparecen en una medición quedan "sin dato". */
export const ENTIDADES_FEDERATIVAS = [
  'Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Coahuila', 'Colima', 'Chiapas', 'Chihuahua',
  'Ciudad de México', 'Durango', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'México', 'Michoacán', 'Morelos',
  'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora',
  'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas',
]

/** Selección inicial (vecinos regionales); el usuario la puede cambiar. */
export const ENTIDADES_INICIALES = ['Yucatán', 'Quintana Roo', 'Tabasco']
export const MAX_ENTIDADES_COMPARADAS = 5

export interface PuntoEntidad {
  entidad: string
  valor: number
  rango: number | null
}

export interface ComparativoIndicador {
  periodo: string
  numero: NumeroIndicador
  /** Ordenados de menor a mayor valor; empates por nombre. */
  puntos: PuntoEntidad[]
  mediana: number
  total: number
  /** Entidades del catálogo sin valor en la medición (no se cuentan como cero). */
  sinDato: string[]
}

export interface PosicionEntidad {
  entidad: string
  valor: number
  /** Entidades con valor estrictamente menor y mayor. */
  menores: number
  mayores: number
  /** Lugar de menor a mayor (empates comparten lugar). */
  lugar: number
  total: number
}

export function mediana(xs: number[]): number {
  if (xs.length === 0) return NaN
  const o = [...xs].sort((a, b) => a - b)
  const m = Math.floor(o.length / 2)
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2
}

function valorDe(m: MedicionPublicada, n: NumeroIndicador): number | null {
  return n === 1 ? m.ind1 : n === 2 ? m.ind2 : m.ind3
}

function rangoDe(m: MedicionPublicada, n: NumeroIndicador): number | null {
  return n === 1 ? m.rango1 : n === 2 ? m.rango2 : m.rango3
}

export function comparativoIndicador(periodo: string, numero: NumeroIndicador): ComparativoIndicador | null {
  const mediciones = medicionesPublicadas(periodo)
  if (mediciones.length === 0) return null
  const puntos = mediciones
    .map((m) => ({ entidad: m.entidad, valor: valorDe(m, numero), rango: rangoDe(m, numero) }))
    .filter((p): p is PuntoEntidad => p.valor !== null)
    .sort((a, b) => a.valor - b.valor || a.entidad.localeCompare(b.entidad, 'es'))
  const conDato = new Set(puntos.map((p) => p.entidad))
  return {
    periodo,
    numero,
    puntos,
    mediana: mediana(puntos.map((p) => p.valor)),
    total: puntos.length,
    sinDato: ENTIDADES_FEDERATIVAS.filter((e) => !conDato.has(e)),
  }
}

export function posicionDe(c: ComparativoIndicador, entidad: string): PosicionEntidad | null {
  const p = c.puntos.find((x) => x.entidad === entidad)
  if (!p) return null
  const menores = c.puntos.filter((x) => x.valor < p.valor).length
  const mayores = c.puntos.filter((x) => x.valor > p.valor).length
  return { entidad, valor: p.valor, menores, mayores, lugar: menores + 1, total: c.total }
}

/** Dos mediciones son comparables solo si vienen del mismo archivo de SHCP (mismo trimestre y definición). */
export function sonComparables(periodoA: string, periodoB: string): boolean {
  const a = fuenteMedicion(periodoA)
  const b = fuenteMedicion(periodoB)
  return a !== null && b !== null && a.sha256 === b.sha256
}

const pct = (v: number) => `${v.toFixed(1)} %`
const conteo = (n: number) => (n === 0 ? 'ninguna' : n === 1 ? '1' : String(n))

/** Texto relativo y neutro: valor, mediana y cuántas entidades quedan por debajo y por encima. */
export function explicacionRelativa(c: ComparativoIndicador, entidad: string = ENTIDAD_PROPIA): string {
  const pos = posicionDe(c, entidad)
  if (!pos) return `${entidad}: sin dato en esta medición.`
  const respecto =
    pos.valor < c.mediana ? 'por debajo de la mediana' : pos.valor > c.mediana ? 'por encima de la mediana' : 'igual a la mediana'
  return (
    `${entidad}: ${pct(pos.valor)}, ${respecto} nacional (${pct(c.mediana)}). ` +
    `De ${pos.total} entidades, ${conteo(pos.menores)} con valor menor y ${conteo(pos.mayores)} con valor mayor; ` +
    `lugar ${pos.lugar} de ${pos.total} ordenando de menor a mayor.`
  )
}

/** Codifica la selección en el id del bloque para el reporte: 'sda-comparativo-ind1|Yucatán|Tabasco'. */
export function idBloqueComparativo(numero: NumeroIndicador, entidades: string[]): string {
  return [`sda-comparativo-ind${numero}`, ...entidades].join('|')
}

export function leerIdBloqueComparativo(id: string): { numero: NumeroIndicador; entidades: string[] } | null {
  const [base, ...entidades] = id.split('|')
  const m = /^sda-comparativo-ind([123])$/.exec(base)
  if (!m) return null
  return { numero: Number(m[1]) as NumeroIndicador, entidades: entidades.filter((e) => ENTIDADES_FEDERATIVAS.includes(e)) }
}
