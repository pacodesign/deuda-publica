/**
 * Aritmética decimal exacta para el motor financiero: números racionales con BigInt (numerador /
 * denominador). No hay punto flotante en ningún paso intermedio; el único redondeo es el que declara
 * la regla (p. ej. ROUND(…, 2) de Excel) y ocurre al final.
 *
 * Excel calcula en binario de doble precisión y luego redondea; este motor calcula el valor exacto y
 * redondea igual (mitad lejos de cero). Solo podrían diferir si el valor exacto estuviera a menos de
 * ~1e-9 de un medio centavo: en ese caso la prueba documental lo detectaría.
 */

export interface Racional {
  n: bigint
  d: bigint // siempre > 0
}

const abs = (x: bigint) => (x < 0n ? -x : x)
function mcd(a: bigint, b: bigint): bigint {
  a = abs(a)
  b = abs(b)
  while (b) [a, b] = [b, a % b]
  return a || 1n
}
function normalizar(n: bigint, d: bigint): Racional {
  if (d === 0n) throw new Error('División entre cero')
  if (d < 0n) [n, d] = [-n, -d]
  const g = mcd(n, d)
  return { n: n / g, d: d / g }
}

/** Texto decimal ('77262681.62', '-1.5', '31') → racional exacto. Rechaza cualquier otro formato. */
export function decimal(texto: string): Racional {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(texto.trim())
  if (!m) throw new Error(`Decimal no válido: «${texto}»`)
  const fraccion = m[3] ?? ''
  const n = BigInt(m[2] + fraccion) * (m[1] ? -1n : 1n)
  return normalizar(n, 10n ** BigInt(fraccion.length))
}

export const entero = (x: number | bigint): Racional => ({ n: BigInt(x), d: 1n })
export const sumar = (a: Racional, b: Racional) => normalizar(a.n * b.d + b.n * a.d, a.d * b.d)
export const restar = (a: Racional, b: Racional) => normalizar(a.n * b.d - b.n * a.d, a.d * b.d)
export const multiplicar = (a: Racional, b: Racional) => normalizar(a.n * b.n, a.d * b.d)
export const dividir = (a: Racional, b: Racional) => normalizar(a.n * b.d, a.d * b.n)
export const comparar = (a: Racional, b: Racional) => {
  const x = a.n * b.d - b.n * a.d
  return x === 0n ? 0 : x > 0n ? 1 : -1
}

/** Excel ROUND(x, decimales): mitad lejos de cero. Devuelve el racional ya redondeado. */
export function redondearExcel(x: Racional, decimales: number): Racional {
  const escala = 10n ** BigInt(decimales)
  const num = abs(x.n) * escala
  let q = num / x.d
  if ((num % x.d) * 2n >= x.d) q += 1n
  return normalizar(x.n < 0n ? -q : q, escala)
}

/** Racional → texto decimal con exactamente `decimales` dígitos (exige que ya esté redondeado a esa escala). */
export function aTexto(x: Racional, decimales: number): string {
  const escala = 10n ** BigInt(decimales)
  if ((x.n * escala) % x.d !== 0n) throw new Error('El valor no está redondeado a la escala pedida')
  const v = (x.n * escala) / x.d
  const s = abs(v).toString().padStart(decimales + 1, '0')
  const cuerpo = decimales ? `${s.slice(0, -decimales)}.${s.slice(-decimales)}` : s
  return v < 0n ? `-${cuerpo}` : cuerpo
}

/** Representación exacta para explicar un valor intermedio (hasta `max` decimales, marcando si se truncó la vista). */
export function aTextoExplicativo(x: Racional, max = 10): string {
  const escala = 10n ** BigInt(max)
  const exacto = (x.n * escala) % x.d === 0n
  const v = (abs(x.n) * escala) / x.d
  const s = v.toString().padStart(max + 1, '0')
  const cuerpo = `${s.slice(0, -max)}.${s.slice(-max)}`.replace(/\.?0+$/, '')
  return `${x.n < 0n ? '-' : ''}${cuerpo}${exacto ? '' : '…'}`
}
