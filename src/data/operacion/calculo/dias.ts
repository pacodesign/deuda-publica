/**
 * Conteo de días entre fechas ISO con aritmética entera (sin Date: sin zona horaria). La convención
 * no es universal: cada regla declara la suya con la fórmula del Excel que la respalda.
 */

/** Días desde 1970-01-01 para una fecha 'YYYY-MM-DD' del calendario gregoriano. */
export function diaAbsoluto(iso: string): number {
  const [a, m, d] = iso.split('-').map(Number)
  const y = m <= 2 ? a - 1 : a
  const era = Math.floor(y / 400)
  const yoe = y - era * 400
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy
  return era * 146097 + doe - 719468
}

/**
 * Convenciones de conteo encontradas en el Excel:
 * - 'fin-menos-inicio-mas-uno': H − (G − 1). 120_Primera!I158 y 120_Segunda!I155.
 * - 'fin-menos-inicio': H − G. 120_Primera!I18 (primera fila del calendario) y T (días del banco).
 * Conviven en el mismo libro: no se elige una por defecto.
 */
export type ConvencionDias = 'fin-menos-inicio-mas-uno' | 'fin-menos-inicio'

export function contarDias(inicio: string, fin: string, convencion: ConvencionDias): number {
  const base = diaAbsoluto(fin) - diaAbsoluto(inicio)
  return convencion === 'fin-menos-inicio-mas-uno' ? base + 1 : base
}
