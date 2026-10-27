/** Descarga de gráficas como imagen (PNG o SVG) a partir del nodo DOM que las contiene. */
import { toPng, toSvg } from 'html-to-image'
import iconos from '@ds/components/Icon/Icon.module.css'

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

const FUENTE_OUTFIT = 'https://fonts.googleapis.com/css2?family=Outfit:wght@300..700&display=swap'

/**
 * CSS de la fuente Outfit con los archivos incrustados (data URL), para que la imagen use la
 * misma tipografía que la pantalla. Solo los subconjuntos latinos. Si falla (sin red), la
 * imagen sale con la fuente del sistema.
 */
let fuentesIncrustadas: Promise<string> | null = null
function cssFuentes(): Promise<string> {
  fuentesIncrustadas ??= (async () => {
    try {
      const css = await (await fetch(FUENTE_OUTFIT)).text()
      const bloques = css.split('/* ').filter((b) => b.startsWith('latin'))
      const conDatos = await Promise.all(
        bloques.map(async (b) => {
          const url = b.match(/url\((https:[^)]+)\)/)?.[1]
          if (!url) return ''
          const archivo = await (await fetch(url)).blob()
          const dataUrl = await new Promise<string>((r) => {
            const lector = new FileReader()
            lector.onload = () => r(String(lector.result))
            lector.readAsDataURL(archivo)
          })
          return b.slice(b.indexOf('@font-face')).replace(url, dataUrl)
        }),
      )
      return conDatos.join('\n')
    } catch {
      return ''
    }
  })()
  return fuentesIncrustadas
}

/** Los iconos (fuente Material Symbols) y los controles no salen en la imagen. */
const exportable = (n: HTMLElement) =>
  !(n instanceof HTMLElement && (n.hasAttribute(ATRIBUTO_NO_EXPORTAR) || n.classList.contains(iconos.icon)))

async function opcionesImagen() {
  const fontEmbedCSS = await cssFuentes()
  // El fondo es el del papel (tema claro); el nodo se captura con la clase ds-papel.
  return { backgroundColor: '#ffffff', pixelRatio: 2, filter: exportable, ...(fontEmbedCSS ? { fontEmbedCSS } : { skipFonts: true }) }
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
  const opciones = await opcionesImagen()
  const dataUrl = await enPapel(nodo, () => toPng(nodo, opciones))
  return { dataUrl, ancho: nodo.offsetWidth, alto: nodo.offsetHeight }
}

export async function exportarNodoComoImagen(nodo: HTMLElement, formato: FormatoImagen, nombre: string): Promise<void> {
  const opciones = await opcionesImagen()
  const dataUrl = await enPapel(nodo, () => (formato === 'png' ? toPng(nodo, opciones) : toSvg(nodo, opciones)))
  const enlace = document.createElement('a')
  enlace.href = dataUrl
  enlace.download = `${nombre}.${formato}`
  enlace.click()
}
