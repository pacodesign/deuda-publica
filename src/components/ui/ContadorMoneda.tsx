import { useLayoutEffect, useRef, useState } from 'react'
import { formatCurrency } from '@/utils/format'
import styles from './ContadorMoneda.module.css'

const DURACION_MS = 800

/** Bienvenida visual al entrar: los cambios de periodo muestran directamente la cifra final. */
export function ContadorMoneda({ valor, periodoEntrada, periodoActual, className = '' }: {
  valor: number
  periodoEntrada: string
  periodoActual: string
  className?: string
}) {
  // SSR y lectores de pantalla reciben siempre el importe final.
  const [progreso, setProgreso] = useState(1)
  const valorEntrada = useRef(valor)
  const terminada = useRef(false)

  useLayoutEffect(() => {
    const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (terminada.current || periodoActual !== periodoEntrada || valor !== valorEntrada.current || movimientoReducido.matches || valor === 0 || document.hidden) {
      terminada.current = true
      setProgreso(1)
      return
    }

    let frame = 0
    let inicio: number | null = null
    let cancelada = false

    function finalizar() {
      if (cancelada) return
      terminada.current = true
      cancelada = true
      cancelAnimationFrame(frame)
      setProgreso(1)
    }

    function avanzar(instante: number) {
      if (cancelada) return
      inicio ??= instante
      const avance = Math.min((instante - inicio) / DURACION_MS, 1)
      if (avance === 1) {
        finalizar()
        return
      }
      setProgreso(1 - (1 - avance) ** 3)
      frame = requestAnimationFrame(avanzar)
    }

    const alCambiarMovimiento = () => { if (movimientoReducido.matches) finalizar() }
    const alOcultarPagina = () => { if (document.hidden) finalizar() }

    setProgreso(0)
    frame = requestAnimationFrame(avanzar)
    movimientoReducido.addEventListener('change', alCambiarMovimiento)
    document.addEventListener('visibilitychange', alOcultarPagina)
    window.addEventListener('beforeprint', finalizar)

    return () => {
      // StrictMode puede montar el efecto dos veces: cancelar no consume la bienvenida.
      cancelada = true
      cancelAnimationFrame(frame)
      movimientoReducido.removeEventListener('change', alCambiarMovimiento)
      document.removeEventListener('visibilitychange', alOcultarPagina)
      window.removeEventListener('beforeprint', finalizar)
    }
  }, [valor, periodoEntrada, periodoActual])

  const importeFinal = formatCurrency(valor)
  const importeVisual = periodoActual === periodoEntrada && valor === valorEntrada.current ? valor * progreso : valor

  return (
    <span className={`${styles.contador} ${className}`}>
      <span className="ds-visually-hidden">{importeFinal}</span>
      <span className={styles.final} aria-hidden="true">{importeFinal}</span>
      <span className={styles.animado} aria-hidden="true">{formatCurrency(importeVisual)}</span>
    </span>
  )
}
