/** Descarga de gráficas como imagen (PNG o SVG) a partir del nodo DOM que las contiene. */
import { toPng, toSvg } from 'html-to-image'

export type FormatoImagen = 'png' | 'svg'

/** Atributo para excluir controles (botones, conmutadores) de la imagen exportada. */
export const ATRIBUTO_NO_EXPORTAR = 'data-export-ignore'

export function nombreArchivo(...partes: string[]): string {
  return partes
    .join('-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export async function exportarNodoComoImagen(nodo: HTMLElement, formato: FormatoImagen, nombre: string): Promise<void> {
  const opciones = {
    backgroundColor: '#FFFFFF',
    pixelRatio: 2,
    skipFonts: true,
    filter: (n: HTMLElement) => !(n instanceof HTMLElement && n.hasAttribute(ATRIBUTO_NO_EXPORTAR)),
  }
  const dataUrl = formato === 'png' ? await toPng(nodo, opciones) : await toSvg(nodo, opciones)
  const enlace = document.createElement('a')
  enlace.href = dataUrl
  enlace.download = `${nombre}.${formato}`
  enlace.click()
}
