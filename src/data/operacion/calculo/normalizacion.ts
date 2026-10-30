/**
 * Normalización por unidad antes de serializar o calcular huellas (IT04). Solo unifica representaciones
 * matemáticamente equivalentes; nunca redondea ni completa datos:
 * - MXN: dos decimales exactos ("100", "100.0", "100.00" → "100.00"). Fracciones de centavo: inválido.
 * - Tasas (% anual, puntos porcentuales): sin ceros sobrantes ("6.79610" → "6.7961", "0.450" → "0.45");
 *   se conserva toda la precisión documentada.
 * - Días: entero sin ceros a la izquierda.
 * - Fechas: ISO YYYY-MM-DD tal cual (validada); sin conversión de zona horaria.
 * Si un valor no es válido para su unidad se devuelve null: quien llama decide cómo describirlo.
 */
import { importeMXN, validarFecha } from '@/utils/insumos'
import type { Unidad } from './tipos'

export function importeCanonico(texto: string | null | undefined): string | null {
  const v = importeMXN(texto)
  if (v === null) return null
  const [entero, decimales = ''] = v.split('.')
  return `${entero}.${decimales.padEnd(2, '0')}`
}

export function decimalCanonico(texto: string | null | undefined): string | null {
  if (typeof texto !== 'string' || !/^\d+(\.\d+)?$/.test(texto.trim())) return null
  const [entero, fraccion = ''] = texto.trim().split('.')
  const e = entero.replace(/^0+(?=\d)/, '')
  const f = fraccion.replace(/0+$/, '')
  return f ? `${e}.${f}` : e
}

/** Valor normalizado según su unidad, o null si no es válido para ella. */
export function normalizarValor(valor: string | null | undefined, unidad: Unidad): string | null {
  if (valor === null || valor === undefined) return null
  switch (unidad) {
    case 'MXN':
      return importeCanonico(valor)
    case 'porcentaje-anual':
    case 'puntos-porcentuales':
      return decimalCanonico(valor)
    case 'dias':
      return /^\d+$/.test(valor.trim()) ? String(Number(valor.trim())) : null
    case 'fecha':
      return validarFecha(valor).estado === 'valido' ? valor.trim() : null
  }
}
