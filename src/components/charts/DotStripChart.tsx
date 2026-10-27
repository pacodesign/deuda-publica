import { CONTEXTO } from '@/components/charts/paleta'
import { useEffect, useRef, useState } from 'react'

export interface PuntoFranja {
  id: string
  etiqueta: string
  valor: number
}

export interface Destacado {
  id: string
  color: string
}

interface Tooltip {
  x: number
  y: number
  texto: string
}

const GRIS = CONTEXTO

function ticksLimpios(min: number, max: number, cantidad = 5): number[] {
  const paso0 = (max - min) / cantidad
  const mag = 10 ** Math.floor(Math.log10(paso0))
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= paso0) ?? paso0
  const out: number[] = []
  for (let t = Math.ceil(min / paso) * paso; t <= max + 1e-9; t += paso) out.push(Math.round(t * 1000) / 1000)
  return out
}

/**
 * Franja de puntos: una entidad por punto sobre un eje. Las destacadas llevan color y
 * nombre; el resto va en gris. La línea vertical marca la mediana.
 */
export function DotStripChart({
  puntos,
  destacados,
  mediana,
  formato,
  etiquetaMediana = 'Mediana',
}: {
  puntos: PuntoFranja[]
  destacados: Destacado[]
  mediana: number
  formato: (v: number) => string
  etiquetaMediana?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [tooltip, setTooltip] = useState<Tooltip | null>(null)
  const [ancho, setAncho] = useState(800)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new ResizeObserver(() => setAncho(el.clientWidth))
    obs.observe(el)
    setAncho(el.clientWidth)
    return () => obs.disconnect()
  }, [])
  if (puntos.length === 0) return null

  const valores = puntos.map((p) => p.valor)
  const lo = Math.min(...valores, 0)
  const hi = Math.max(...valores, 0)
  const margen = (hi - lo) * 0.06 || 1
  const [dMin, dMax] = [lo - margen, hi + margen]
  const x = (v: number) => ((v - dMin) / (dMax - dMin)) * 100
  const ticks = ticksLimpios(dMin, dMax)
  const colorDe = new Map(destacados.map((d) => [d.id, d.color]))

  // Etiquetas de destacados en carriles para que no se encimen (≈ 7 px por carácter).
  const etiquetas = puntos
    .filter((p) => colorDe.has(p.id))
    .sort((a, b) => a.valor - b.valor)
    .map((p) => ({ p, izq: (x(p.valor) / 100) * ancho, largo: (p.etiqueta.length + 8) * 7 }))
  const finCarril: number[] = []
  const conCarril = etiquetas.map((e) => {
    let carril = finCarril.findIndex((fin) => e.izq - e.largo / 2 > fin + 6)
    if (carril < 0) carril = finCarril.length
    finCarril[carril] = e.izq + e.largo / 2
    return { ...e, carril }
  })
  const alturaEtiquetas = Math.max(finCarril.length, 1) * 18

  function mostrar(e: { clientX: number; clientY: number }, texto: string) {
    const r = ref.current?.getBoundingClientRect()
    if (r) setTooltip({ x: e.clientX - r.left, y: e.clientY - r.top, texto })
  }

  return (
    <div ref={ref} className="relative select-none" onMouseLeave={() => setTooltip(null)}>
      {/* Pista de puntos */}
      <div className="relative h-10">
        <div className="absolute inset-x-0 top-1/2 h-px bg-surface-container-highest" />
        {lo < 0 && hi > 0 && <div className="absolute inset-y-1 w-px bg-outline-variant" style={{ left: `${x(0)}%` }} aria-hidden />}
        <div className="absolute -top-1 bottom-0 w-px bg-on-surface-variant" style={{ left: `${x(mediana)}%` }} aria-hidden />
        {[...puntos]
          .sort((a, b) => Number(colorDe.has(a.id)) - Number(colorDe.has(b.id)))
          .map((p) => {
            const color = colorDe.get(p.id)
            const texto = `${p.etiqueta}: ${formato(p.valor)}`
            return (
              <span
                key={p.id}
                role="img"
                tabIndex={0}
                aria-label={texto}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full outline-none ring-2 ring-tile focus-visible:ring-on-surface"
                style={{ left: `${x(p.valor)}%`, width: color ? 12 : 9, height: color ? 12 : 9, backgroundColor: color ?? GRIS }}
                onMouseMove={(e) => mostrar(e, texto)}
                onFocus={(e) => {
                  const r = e.currentTarget.getBoundingClientRect()
                  mostrar({ clientX: r.left + r.width / 2, clientY: r.top }, texto)
                }}
                onBlur={() => setTooltip(null)}
              />
            )
          })}
      </div>

      {/* Eje */}
      <div className="relative h-5 text-[10.5px] tabular-nums text-on-surface-variant">
        {ticks.map((t) => (
          <span key={t} className="absolute -translate-x-1/2" style={{ left: `${x(t)}%` }}>
            {formato(t)}
          </span>
        ))}
      </div>

      {/* Mediana y nombres de destacados */}
      <div className="relative mt-1" style={{ height: alturaEtiquetas + 18 }}>
        <span
          className="absolute -translate-x-1/2 whitespace-nowrap text-[10.5px] font-medium text-on-surface"
          style={{ left: `${Math.min(Math.max(x(mediana), 8), 92)}%`, top: 0 }}
        >
          {etiquetaMediana}: {formato(mediana)}
        </span>
        {conCarril.map(({ p, carril }) => (
          <span
            key={p.id}
            className={`absolute flex items-center gap-1 whitespace-nowrap text-[11px] text-on-surface ${
              x(p.valor) > 85 ? '-translate-x-full' : x(p.valor) < 15 ? '' : '-translate-x-1/2'
            }`}
            style={{ left: `${x(p.valor)}%`, top: 18 + carril * 18 }}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colorDe.get(p.id) }} aria-hidden />
            {p.etiqueta} {formato(p.valor)}
          </span>
        ))}
      </div>

      {tooltip && (
        <div
          role="tooltip"
          data-export-ignore
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-outline-variant bg-tile px-2.5 py-1.5 text-xs shadow-panel"
          style={{ left: tooltip.x, top: tooltip.y - 8 }}
        >
          {tooltip.texto}
        </div>
      )}
    </div>
  )
}
