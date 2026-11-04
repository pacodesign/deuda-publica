/**
 * Calendario de periodos y amortización de capital para la simulación DEMO (IT07). Funciones puras sobre el
 * mismo motor decimal (racionales con BigInt) y el mismo conteo de días sin Date. No hay supuestos de días
 * inhábiles: las fechas se generan con una convención explícita y documentada, y se pueden ajustar a mano.
 *
 * Esquemas soportados (los únicos con fórmula definida y probada):
 * - lineal: capital = monto ÷ número de amortizaciones, truncado a centavos; el último periodo absorbe el
 *   residuo para que la suma sea exactamente el monto dispuesto.
 * - bullet: capital 0 en los periodos intermedios y el monto completo en el último.
 * Cualquier otro esquema (francés, creciente, irregular…) no existe aquí: no se calcula.
 */
import { importeMXN } from '@/utils/insumos'
import { aTexto, comparar, decimal, entero, multiplicar, restar, type Racional } from './decimal'
import { diaAbsoluto } from './dias'

export type EsquemaAmortizacion = 'lineal' | 'bullet'

/** Fecha ISO de un número de días desde 1970-01-01 (inverso exacto de diaAbsoluto, sin Date). */
export function fechaDeDia(z: number): string {
  const zz = z + 719468
  const era = Math.floor(zz / 146097)
  const doe = zz - era * 146097
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365)
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100))
  const mp = Math.floor((5 * doy + 2) / 153)
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1
  const m = mp + (mp < 10 ? 3 : -9)
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0)
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export const sumarDias = (iso: string, dias: number) => fechaDeDia(diaAbsoluto(iso) + dias)

export interface PeriodoGenerado {
  numero: number
  inicio: string
  fin: string
  /** Fecha prevista de pago = fin del periodo (convención DEMO; sin ajuste por días inhábiles). */
  fechaPago: string
  /** Fecha de referencia de la tasa. Por omisión, el día natural anterior al inicio; se puede ajustar por periodo. */
  fechaReferenciaTasa: string
}

/**
 * Convención DEMO de generación del calendario mensual:
 * - El primer periodo inicia en la fecha de inicio del calendario.
 * - Cada periodo termina en la primera fecha posterior a su inicio cuyo día del mes es el día de corte
 *   (1 a 28, para que exista en todos los meses).
 * - El siguiente periodo inicia el día natural siguiente al fin del anterior.
 * - Fecha de pago = fin del periodo. Fecha de referencia de la tasa = día natural anterior al inicio.
 * No se desplaza ninguna fecha por días inhábiles: no hay una regla configurada para ello.
 */
export function generarPeriodos(inicio: string, diaCorte: number, numeroPeriodos: number): PeriodoGenerado[] {
  if (!Number.isInteger(diaCorte) || diaCorte < 1 || diaCorte > 28) throw new Error('El día de corte debe estar entre 1 y 28.')
  if (!Number.isInteger(numeroPeriodos) || numeroPeriodos < 1 || numeroPeriodos > 480) throw new Error('El número de periodos debe estar entre 1 y 480.')
  const periodos: PeriodoGenerado[] = []
  let ini = inicio
  for (let n = 1; n <= numeroPeriodos; n++) {
    const [a, m, d] = ini.split('-').map(Number)
    // Primera fecha con día = corte estrictamente posterior al inicio.
    let anio = a
    let mes = d < diaCorte ? m : m + 1
    if (mes > 12) {
      mes = 1
      anio += 1
    }
    const fin = `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(diaCorte).padStart(2, '0')}`
    periodos.push({ numero: n, inicio: ini, fin, fechaPago: fin, fechaReferenciaTasa: sumarDias(ini, -1) })
    ini = sumarDias(fin, 1)
  }
  return periodos
}

/** Mes operativo (YYYY-MM) de un periodo: el mes de su fecha de fin. */
export const mesDePeriodo = (p: { fin: string }) => p.fin.slice(0, 7)

/**
 * Capital previsto de cada periodo (texto a centavos). `monto` debe ser un importe MXN válido y positivo.
 * Lineal: cuota truncada a centavos y residuo en el último periodo; la suma es exactamente el monto.
 */
export function capitalPrevisto(esquema: EsquemaAmortizacion, monto: string, numeroPeriodos: number): string[] {
  const m = importeMXN(monto)
  if (m === null || comparar(decimal(m), entero(0)) <= 0) throw new Error('El monto dispuesto debe ser un importe positivo.')
  if (!Number.isInteger(numeroPeriodos) || numeroPeriodos < 1) throw new Error('El número de amortizaciones debe ser un entero positivo.')
  const total = decimal(m)
  if (esquema === 'bullet') return Array.from({ length: numeroPeriodos }, (_, i) => (i === numeroPeriodos - 1 ? aTexto(total, 2) : '0.00'))
  // Centavos enteros: cuota = floor(centavos / n).
  const centavos = (total.n * 100n) / total.d
  const cuota: Racional = { n: centavos / BigInt(numeroPeriodos), d: 100n }
  const ultima = restar(total, multiplicar(cuota, entero(numeroPeriodos - 1)))
  return Array.from({ length: numeroPeriodos }, (_, i) => aTexto(i === numeroPeriodos - 1 ? ultima : cuota, 2))
}

/** Resta exacta a centavos (a − b); null si alguno no es importe a centavos. */
export function restarImportes(a: string, b: string): string | null {
  if (!/^-?\d+(\.\d{1,2})?$/.test(a) || !/^-?\d+(\.\d{1,2})?$/.test(b)) return null
  return aTexto(restar(decimal(a), decimal(b)), 2)
}

/** Compara dos importes a centavos: −1, 0 o 1. */
export const compararImportes = (a: string, b: string) => comparar(decimal(a), decimal(b))
