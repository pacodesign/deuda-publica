import { useRef, useState, type ReactNode, type CSSProperties } from 'react'

export interface SegmentoBarra {
  id: string
  label: string
  valor: number
  color: string
  /** Texto del tooltip (valor formateado, porcentaje…). */
  detalle: string
}

export interface FilaBarra {
  clave: string
  segmentos: SegmentoBarra[]
  /** Texto al final de la barra (total formateado y porcentaje). */
  etiquetaValor: string
}

interface TooltipState {
  x: number
  y: number
  titulo: string
  detalle: string
}

/**
 * Barras horizontales con segmentos opcionales (p. ej. créditos dentro de un acreedor).
 * Barra ≤ 24 px, extremo redondeado de 4 px, 2 px de separación entre segmentos.
 * Segmentos en 0 no se dibujan; la fila conserva su etiqueta.
 */
export function HBarChart({
  filas,
  anchoEtiqueta = 140,
  vacio,
  maxEscala,
}: {
  filas: FilaBarra[]
  anchoEtiqueta?: number
  vacio?: ReactNode
  /** Escala común cuando varias gráficas se comparan entre sí (small multiples). */
  maxEscala?: number
}) {
  const contRef = useRef<HTMLDivElement>(null)
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const totalFila = (f: FilaBarra) => f.segmentos.reduce((s, x) => s + Math.max(x.valor, 0), 0)
  const max = maxEscala ?? Math.max(...filas.map(totalFila), 0)

  if (filas.length === 0 || max === 0) return <>{vacio}</>

  function mostrar(e: { clientX: number; clientY: number }, titulo: string, detalle: string) {
    const r = contRef.current?.getBoundingClientRect()
    if (!r) return
    setTooltip({ x: e.clientX - r.left, y: e.clientY - r.top, titulo, detalle })
  }

  function mostrarEnFoco(el: HTMLElement, titulo: string, detalle: string) {
    const r = el.getBoundingClientRect()
    mostrar({ clientX: r.left + r.width / 2, clientY: r.top }, titulo, detalle)
  }

  return (
    <div ref={contRef} className="relative" onMouseLeave={() => setTooltip(null)}>
      <ul className="space-y-2.5">
        {filas.map((f) => {
          const total = totalFila(f)
          const visibles = f.segmentos.filter((s) => s.valor > 0)
          return (
            <li key={f.clave} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <span
                className="shrink-0 truncate text-xs font-medium text-on-surface sm:w-[var(--ancho-etiqueta)]"
                style={{ '--ancho-etiqueta': `${anchoEtiqueta}px` } as CSSProperties}
                title={f.clave}
              >
                {f.clave}
              </span>
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {/* El 9.5rem reservado deja espacio a la etiqueta de valor en la barra más larga. */}
                <div className="flex h-5 shrink-0 gap-[2px]" style={{ width: `calc((100% - 9.5rem) * ${total / max})` }}>
                  {visibles.map((s, i) => (
                    <div
                      key={s.id}
                      tabIndex={0}
                      role="img"
                      aria-label={`${f.clave} · ${s.label}: ${s.detalle}`}
                      className={`h-full outline-none focus-visible:ring-2 focus-visible:ring-on-surface ${i === visibles.length - 1 ? 'rounded-r' : ''}`}
                      style={{ flexGrow: s.valor, flexBasis: 0, minWidth: 2, backgroundColor: s.color }}
                      onMouseMove={(e) => mostrar(e, s.label === f.clave ? f.clave : `${f.clave} · ${s.label}`, s.detalle)}
                      onFocus={(e) => mostrarEnFoco(e.currentTarget, s.label === f.clave ? f.clave : `${f.clave} · ${s.label}`, s.detalle)}
                      onBlur={() => setTooltip(null)}
                    />
                  ))}
                </div>
                <span className="text-xs tabular-nums text-on-surface-variant sm:whitespace-nowrap">{f.etiquetaValor}</span>
              </div>
            </li>
          )
        })}
      </ul>

      {tooltip && (
        <div
          role="tooltip"
          data-export-ignore
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-outline-variant bg-tile px-3 py-2 text-xs shadow-panel"
          style={{ left: tooltip.x, top: tooltip.y - 8 }}
        >
          <div className="font-medium text-on-surface">{tooltip.titulo}</div>
          <div className="mt-0.5 tabular-nums text-on-surface">{tooltip.detalle}</div>
        </div>
      )}
    </div>
  )
}
