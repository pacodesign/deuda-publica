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
