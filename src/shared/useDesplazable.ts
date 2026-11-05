import { useEffect, useRef, useState } from 'react'

/**
 * Contenedor con desplazamiento horizontal accesible (WCAG 2.1.1): solo cuando de verdad se desplaza,
 * se vuelve enfocable con teclado y se anuncia como región con nombre. Sin desplazamiento no añade
 * paradas de tabulación.
 */
export function useDesplazable<T extends HTMLElement = HTMLDivElement>(etiqueta: string) {
  const ref = useRef<T>(null)
  const [desplaza, setDesplaza] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const medir = () => setDesplaza(el.scrollWidth > el.clientWidth + 1)
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    medir()
    return () => ro.disconnect()
  }, [])
  return { ref, ...(desplaza ? { tabIndex: 0, role: 'region' as const, 'aria-label': etiqueta } : {}) }
}
