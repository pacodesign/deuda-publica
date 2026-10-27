import { Button } from '@ds/index'
import { SUPERFICIE } from '@/components/charts/paleta'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatCurrency, formatMillones } from '@/utils/format'

export interface SegmentoDona {
  id: string
  label: string
  /** Saldo insoluto al corte (MXN). */
  valor: number
  /** % respecto al total de esta dona (lo calcula la capa de datos, no la gráfica). */
  porcentaje: number
  color: string
  /** Texto extra en la leyenda (p. ej. "3 créditos" o "liquidado"). */
  nota?: string
}

function TooltipDona({ active, payload }: { active?: boolean; payload?: { payload: SegmentoDona }[] }) {
  if (!active || !payload?.length) return null
  const s = payload[0].payload
  return (
    <div className="rounded-md border border-outline-variant bg-tile px-3 py-2 text-xs shadow-panel">
      <div className="font-medium text-on-surface">{s.label}</div>
      <div className="tabular-nums text-on-surface">
        {formatCurrency(s.valor)} · {s.porcentaje.toFixed(1)} %
      </div>
    </div>
  )
}

/**
 * Gráfica de dona con leyenda de valores. Los segmentos en cero no se dibujan, pero sí
 * aparecen en la leyenda. Si hay `onSeleccionar`, los segmentos marcados como
 * seleccionables abren su desglose (clic en el segmento o botón en la leyenda).
 */
export function DonutChart({
  segmentos,
  total,
  etiquetaCentro,
  onSeleccionar,
  seleccionables = [],
  alto = 230,
  compacta = false,
}: {
  segmentos: SegmentoDona[]
  total: number
  etiquetaCentro: string
  onSeleccionar?: (id: string) => void
  seleccionables?: string[]
  alto?: number
  compacta?: boolean
}) {
  const visibles = segmentos.filter((s) => s.valor > 0)
  if (visibles.length === 0) return <p className="text-xs text-on-surface-variant">Sin saldo al corte.</p>
  const puedeAbrir = (id: string) => Boolean(onSeleccionar) && seleccionables.includes(id)

  return (
    <div className={`flex gap-4 ${compacta ? 'flex-col' : 'flex-wrap items-center print:flex-nowrap'}`}>
      <div className="relative shrink-0" style={{ width: compacta ? '100%' : alto, height: alto }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={visibles}
              dataKey="valor"
              nameKey="label"
              innerRadius="62%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke={SUPERFICIE}
              strokeWidth={2}
              isAnimationActive={false}
              onClick={(d: SegmentoDona) => puedeAbrir(d.id) && onSeleccionar!(d.id)}
            >
              {visibles.map((s) => (
                <Cell key={s.id} fill={s.color} cursor={puedeAbrir(s.id) ? 'pointer' : 'default'} />
              ))}
            </Pie>
            <Tooltip content={<TooltipDona />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={`${compacta ? 'text-sm' : 'text-base'} font-semibold tabular-nums text-on-surface`}>{formatMillones(total)}</span>
          <span className="max-w-[60%] text-[10.5px] leading-tight text-on-surface-variant">{etiquetaCentro}</span>
        </div>
      </div>

      <ul className="min-w-[min(100%,280px)] flex-1 space-y-1.5 text-[13px] print:min-w-0 print:text-xs" aria-label="Leyenda">
        {segmentos.map((s) => (
          <li key={s.id} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.valor > 0 ? s.color : 'transparent', outline: `1px solid ${s.color}` }} aria-hidden />
            <span className="min-w-0 flex-1 truncate font-medium text-on-surface" title={s.label}>
              {s.label}
              {s.nota && <span className="font-normal text-on-surface-variant"> · {s.nota}</span>}
            </span>
            <span className="whitespace-nowrap tabular-nums text-on-surface">{formatCurrency(s.valor)}</span>
            <span className="w-14 whitespace-nowrap text-right tabular-nums text-on-surface-variant">{s.porcentaje.toFixed(1)} %</span>
            {puedeAbrir(s.id) && (
              <span data-export-ignore>
                <Button variant="text" size="small" trailingIcon="chevron_right" onClick={() => onSeleccionar!(s.id)}>
                  Ver créditos<span className="ds-visually-hidden"> de {s.label}</span>
                </Button>
              </span>
            )}
          </li>
        ))}
        <li className="flex items-center gap-2 border-t border-outline-variant pt-1.5 font-semibold text-on-surface">
          <span className="w-2.5" aria-hidden />
          <span className="flex-1">Total</span>
          <span className="tabular-nums">{formatCurrency(total)}</span>
          <span className="w-14 whitespace-nowrap text-right tabular-nums">{segmentos.reduce((a, s) => a + s.porcentaje, 0).toFixed(1)} %</span>
          {seleccionables.length > 0 && onSeleccionar && <span className="w-[124px]" aria-hidden />}
        </li>
      </ul>
    </div>
  )
}
