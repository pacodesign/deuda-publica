/**
 * Logotipo de un banco acreedor, solo si existe en `src/assets/bancos` (copias de la carpeta Assets del
 * proyecto). Sin logo disponible no se muestra nada. Es decorativo: el nombre del acreedor siempre va en texto.
 */
import banamex from '@/assets/bancos/banamex.webp'
import banobras from '@/assets/bancos/banobras.svg'
import bbva from '@/assets/bancos/bbva.avif'
import fonrec from '@/assets/bancos/fonrec.png'
import santander from '@/assets/bancos/santander.webp'

const LOGOS: Record<string, string> = { banamex, banobras, bbva, fonrec, santander }

/** URL del logo del acreedor (por nombre, sin distinguir mayúsculas ni acentos), o null si no hay. */
export function logoDeBanco(acreedor: string): string | null {
  const clave = acreedor.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
  return LOGOS[clave] ?? null
}

export function LogoBanco({ acreedor }: { acreedor: string }) {
  const src = logoDeBanco(acreedor)
  if (!src) return null
  return (
    <span className="inline-flex h-7 w-12 shrink-0 items-center justify-center rounded-md bg-white px-1 ring-1 ring-inset ring-outline-variant" aria-hidden>
      <img src={src} alt="" className="max-h-5 max-w-full object-contain" loading="lazy" decoding="async" />
    </span>
  )
}
