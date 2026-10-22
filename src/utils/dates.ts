/** Helpers de fechas basados en claves 'YYYY-MM' para evitar líos de zona horaria. */

export function monthKey(iso: string): string {
  return iso.slice(0, 7)
}

export function addMonths(monthKeyStr: string, months: number): string {
  const [y, m] = monthKeyStr.split('-').map(Number)
  const total = y * 12 + (m - 1) + months
  const newY = Math.floor(total / 12)
  const newM = (total % 12) + 1
  return `${newY}-${String(newM).padStart(2, '0')}`
}

export function monthDiff(fromKey: string, toKey: string): number {
  const [y1, m1] = fromKey.split('-').map(Number)
  const [y2, m2] = toKey.split('-').map(Number)
  return (y2 - y1) * 12 + (m2 - m1)
}

export function lastDayOfMonth(monthKeyStr: string): string {
  const [y, m] = monthKeyStr.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${monthKeyStr}-${String(last).padStart(2, '0')}`
}

export function monthLabel(monthKeyStr: string): string {
  const [y, m] = monthKeyStr.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  const label = d.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function monthShortLabel(monthKeyStr: string): string {
  const [y, m] = monthKeyStr.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  return d.toLocaleDateString('es-MX', { month: 'short', year: '2-digit' })
}

export function monthRange(startKey: string, endKey: string): string[] {
  const out: string[] = []
  let cur = startKey
  while (cur <= endKey) {
    out.push(cur)
    cur = addMonths(cur, 1)
  }
  return out
}

export function isBeforeOrEqual(a: string, b: string): boolean {
  return a <= b
}

const NOMBRE_TRIMESTRE = ['Primer', 'Segundo', 'Tercer', 'Cuarto']

export interface Trimestre {
  key: string // '2026-Q2'
  label: string // 'Segundo trimestre 2026'
  inicio: string // 'YYYY-MM'
  fin: string // 'YYYY-MM'
}

export function trimestresEnRango(startKey: string, endKey: string): Trimestre[] {
  const out: Trimestre[] = []
  const [y0] = startKey.split('-').map(Number)
  const [y1] = endKey.split('-').map(Number)
  for (let y = y0; y <= y1; y++) {
    for (let q = 0; q < 4; q++) {
      const inicio = `${y}-${String(q * 3 + 1).padStart(2, '0')}`
      const fin = `${y}-${String(q * 3 + 3).padStart(2, '0')}`
      if (fin <= endKey && fin >= startKey) {
        out.push({ key: `${y}-Q${q + 1}`, label: `${NOMBRE_TRIMESTRE[q]} trimestre ${y}`, inicio, fin })
      }
    }
  }
  return out
}
