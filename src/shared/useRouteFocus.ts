import { useEffect, useRef, type RefObject } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Al cambiar de ruta (no en la carga inicial) mueve el foco al contenido principal
 * para que teclado y lectores de pantalla empiecen en la nueva página.
 * Compara contra la ruta anterior (no un indicador de "primera vez"), así el doble
 * montaje de StrictMode no roba el foco al cargar.
 */
export function useRouteFocus(mainRef: RefObject<HTMLElement | null>) {
  const { pathname } = useLocation()
  const anterior = useRef(pathname)
  useEffect(() => {
    if (anterior.current === pathname) return
    anterior.current = pathname
    mainRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [pathname, mainRef])
}
