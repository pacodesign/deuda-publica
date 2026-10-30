/**
 * Serialización canónica y huella determinista para resultados y snapshots del motor.
 *
 * - Solo admite: null, booleanos, enteros seguros, cadenas, arreglos y objetos planos. Los importes,
 *   tasas y fechas viajan como cadenas normalizadas, así que no hay números decimales que serializar.
 * - Las claves de los objetos se ordenan; el orden de los arreglos se conserva (es significativo).
 * - undefined, NaN, decimales binarios o funciones lanzan error: obliga a declarar explícitamente cada
 *   campo (null = ausente). Así null, cero y dato ausente nunca se confunden.
 *
 * La huella (FNV-1a de 64 bits sobre el texto canónico) sirve para detectar cambios e idempotencia.
 * NO es una firma digital ni evidencia criptográfica: IT04 puede sustituirla por SHA-256 si requiere
 * resistencia a manipulación; el texto canónico es la identidad exacta.
 */

export type Canonizable = null | boolean | number | string | Canonizable[] | { [clave: string]: Canonizable }

export function canonico(valor: unknown): string {
  if (valor === null) return 'null'
  switch (typeof valor) {
    case 'boolean':
      return valor ? 'true' : 'false'
    case 'number':
      if (!Number.isSafeInteger(valor)) throw new Error(`Número no canonizable: ${valor} (usa texto decimal)`)
      return String(valor)
    case 'string':
      return JSON.stringify(valor)
    case 'object': {
      if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`
      if (Object.getPrototypeOf(valor) !== Object.prototype) throw new Error('Solo se canonizan objetos planos')
      const o = valor as Record<string, unknown>
      return `{${Object.keys(o)
        .sort()
        .map((k) => {
          if (o[k] === undefined) throw new Error(`Campo sin valor declarado: ${k} (usa null)`)
          return `${JSON.stringify(k)}:${canonico(o[k])}`
        })
        .join(',')}}`
    }
    default:
      throw new Error(`Tipo no canonizable: ${typeof valor}`)
  }
}

const FNV_OFFSET = 0xcbf29ce484222325n
const FNV_PRIME = 0x100000001b3n
const MASK = 0xffffffffffffffffn

/** FNV-1a de 64 bits sobre los bytes UTF-8 del texto. */
export function fnv1a64(texto: string): string {
  let h = FNV_OFFSET
  for (const byte of new TextEncoder().encode(texto)) {
    h ^= BigInt(byte)
    h = (h * FNV_PRIME) & MASK
  }
  return h.toString(16).padStart(16, '0')
}

export function huella(prefijo: string, valor: unknown): string {
  return `${prefijo}:fnv1a64:${fnv1a64(canonico(valor))}`
}

/** Congela en profundidad (el snapshot no puede cambiar después de construido). */
export function congelar<T>(valor: T): T {
  if (valor && typeof valor === 'object' && !Object.isFrozen(valor)) {
    Object.freeze(valor)
    for (const v of Object.values(valor)) congelar(v)
  }
  return valor
}
