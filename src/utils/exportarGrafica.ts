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

const OPCIONES_IMAGEN = {
  backgroundColor: '#FFFFFF',
  pixelRatio: 2,
  skipFonts: true,
  filter: (n: HTMLElement) => !(n instanceof HTMLElement && n.hasAttribute(ATRIBUTO_NO_EXPORTAR)),
}

const siguienteCuadro = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))

/**
 * Las imágenes exportadas son "papel": se capturan con los roles del tema claro (clase `ds-papel`)
 * aunque la app esté en modo oscuro, para que PDF, Excel y descargas se vean igual.
 */
async function enPapel<T>(nodo: HTMLElement, capturar: () => Promise<T>): Promise<T> {
  const yaEnPapel = nodo.classList.contains('ds-papel') || nodo.closest('.ds-papel') !== null
  if (!yaEnPapel) {
    nodo.classList.add('ds-papel')
    await siguienteCuadro()
  }
  try {
    return await capturar()
  } finally {
    if (!yaEnPapel) nodo.classList.remove('ds-papel')
  }
}

/** Captura un nodo como PNG (para insertarlo en Excel). */
export async function capturarNodoPng(nodo: HTMLElement): Promise<{ dataUrl: string; ancho: number; alto: number }> {
  const dataUrl = await enPapel(nodo, () => toPng(nodo, OPCIONES_IMAGEN))
  return { dataUrl, ancho: nodo.offsetWidth, alto: nodo.offsetHeight }
}

export async function exportarNodoComoImagen(nodo: HTMLElement, formato: FormatoImagen, nombre: string): Promise<void> {
  const dataUrl = await enPapel(nodo, () => (formato === 'png' ? toPng(nodo, OPCIONES_IMAGEN) : toSvg(nodo, OPCIONES_IMAGEN)))
  const enlace = document.createElement('a')
  enlace.href = dataUrl
  enlace.download = `${nombre}.${formato}`
  enlace.click()
}
