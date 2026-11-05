import { useLayoutEffect, useRef, useState } from 'react'
import { formatCurrency } from '@/utils/format'
import styles from './ContadorMoneda.module.css'

const DURACION_MS = 800

/**
 * Cifra animada: al montarse cuenta desde 0 y, cuando cambia el valor (p. ej. al cambiar periodo o
 * corte), transita del valor anterior al nuevo. Lectores de pantalla, impresión y «reducir movimiento»
 * reciben siempre la cifra final. El ancho se reserva con la cifra final para evitar saltos.
 */
export function Contador({ valor, formato, className = '' }: { valor: number; formato: (v: number) => string; className?: string }) {
  const [mostrado, setMostrado] = useState(valor)
  const actual = useRef(0) // valor visible en este instante (desde 0 en la entrada)

  useLayoutEffect(() => {
    const desde = actual.current
    const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (desde === valor || movimientoReducido.matches || document.hidden) {
      actual.current = valor
      setMostrado(valor)
      return
    }

    let frame = 0
    let inicio: number | null = null
    let cancelada = false
    const finalizar = () => {
      cancelAnimationFrame(frame)
      actual.current = valor
      setMostrado(valor)
    }
    const avanzar = (instante: number) => {
      if (cancelada) return
      inicio ??= instante
      const avance = Math.min((instante - inicio) / DURACION_MS, 1)
      if (avance === 1) return finalizar()
      const v = desde + (valor - desde) * (1 - (1 - avance) ** 3)
      actual.current = v
      setMostrado(v)
      frame = requestAnimationFrame(avanzar)
    }
    const alOcultar = () => { if (document.hidden) finalizar() }

    setMostrado(desde)
    frame = requestAnimationFrame(avanzar)
    document.addEventListener('visibilitychange', alOcultar)
    window.addEventListener('beforeprint', finalizar)
    return () => {
      // StrictMode monta el efecto dos veces: al cancelar se conserva el punto de partida.
      cancelada = true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', alOcultar)
      window.removeEventListener('beforeprint', finalizar)
    }
  }, [valor])

  const final = formato(valor)
  return (
    <span className={`${styles.contador} ${className}`}>
      <span className="ds-visually-hidden">{final}</span>
      <span className={styles.final} aria-hidden="true">{final}</span>
      <span className={styles.animado} aria-hidden="true">{formato(mostrado)}</span>
    </span>
  )
}

/** Importe en pesos animado (KPIs, tarjetas de crédito y totales por tipo de banca). */
export function ContadorMoneda({ valor, className }: { valor: number; className?: string; periodoEntrada?: string; periodoActual?: string }) {
  return <Contador valor={valor} formato={formatCurrency} className={className} />
}

/** Porcentaje animado con un decimal (p. ej. «72.9 %»). */
export function ContadorPorcentaje({ valor, sufijo = '', className }: { valor: number; sufijo?: string; className?: string }) {
  return <Contador valor={valor} formato={(v) => `${v.toFixed(1)} %${sufijo}`} className={className} />
}
