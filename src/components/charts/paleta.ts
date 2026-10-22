/**
 * Paleta de gráficas: guinda institucional + verde, validada con el verificador de
 * paletas (banda de luminosidad, croma, daltonismo y contraste sobre blanco).
 * El orden es fijo: la serie 1 siempre es guinda y la 2 siempre verde.
 */
import type { CategoriaAcreedor } from '@/types'

export const SERIE_1 = '#9F2241'
export const SERIE_2 = '#0F8A70'

export const COLOR_CATEGORIA: Record<CategoriaAcreedor, string> = {
  'Banca comercial': SERIE_1,
  'Banca de desarrollo': SERIE_2,
}

/**
 * Paleta categórica para gráficas circulares (validada: luminosidad, croma, daltonismo,
 * incluido el par que cierra el círculo). Los tonos 4 y 6 quedan bajo 3:1 de contraste:
 * por eso las donas llevan leyenda con valores y vista de tabla.
 */
export const CATEGORICA = [SERIE_1, SERIE_2, '#2a78d6', '#c98500', '#6250d6', '#e87ba4']

/**
 * Color estable por entidad: depende de su lugar en el universo completo (orden alfabético),
 * no de su posición en la gráfica, así un filtro o corte distinto no lo repinta.
 * Más de 6 entidades: el resto se agrupa visualmente con el último tono (no se generan tonos nuevos).
 */
export function colorEntidad(nombre: string, universo: string[]): string {
  const orden = [...new Set(universo)].sort((a, b) => a.localeCompare(b, 'es'))
  const i = Math.max(orden.indexOf(nombre), 0)
  return CATEGORICA[Math.min(i, CATEGORICA.length - 1)]
}
