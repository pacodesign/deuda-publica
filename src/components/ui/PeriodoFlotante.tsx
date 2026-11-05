import { useEffect, useState, type RefObject } from 'react'
import { PeriodoSelector } from './PeriodoSelector'
import styles from './PeriodoFlotante.module.css'

/** Alto de la barra superior fija: el ancla deja de verse cuando pasa por debajo de ella. */
const ALTO_BARRA = 64

/**
 * Selector de periodo flotante: cuando el bloque de consulta (`ancla`) sale de la vista por arriba al
 * hacer scroll, aparece una copia compacta del selector (periodo, corte y comparación, sin el aviso)
 * fija al pie de la pantalla, alineada con el contenido. Comparte el estado global, así que ambas
 * copias siempre muestran la misma selección.
 */
export function PeriodoFlotante({ ancla }: { ancla: RefObject<HTMLElement | null> }) {
  const [caja, setCaja] = useState<{ left: number; width: number } | null>(null)

  useEffect(() => {
    const el = ancla.current
    if (!el) return
    const medir = () => {
      const r = el.getBoundingClientRect()
      return { left: r.left, width: r.width }
    }
    const obs = new IntersectionObserver(
      ([e]) => setCaja(!e.isIntersecting && e.boundingClientRect.top < ALTO_BARRA ? medir() : null),
      { rootMargin: `-${ALTO_BARRA}px 0px 0px 0px`, threshold: 0 },
    )
    obs.observe(el)
    const alRedimensionar = () => setCaja((c) => (c ? medir() : c))
    window.addEventListener('resize', alRedimensionar)
    return () => {
      obs.disconnect()
      window.removeEventListener('resize', alRedimensionar)
    }
  }, [ancla])

  if (!caja) return null
  return (
    // Capa fija del ancho del contenido; la barra se centra en ella y mide solo lo que contiene.
    <div className={`${styles.capa} ds-no-print`} data-no-imprimir style={{ left: caja.left, width: caja.width }}>
      <section aria-label="Periodo de consulta (barra flotante)" className={styles.flotante}>
        <PeriodoSelector />
      </section>
    </div>
  )
}
