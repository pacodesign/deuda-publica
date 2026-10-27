import { EJE_COLOR, REJILLA, SERIE_1 } from '@/components/charts/paleta'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { monthShortLabel } from '@/utils/dates'
import { formatCurrencyCompact, formatCurrency } from '@/utils/format'
import type { PuntoEvolucion } from '@/data'

const BRAND = SERIE_1

function TooltipContent({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const point: PuntoEvolucion = payload[0].payload
  return (
    <div className="rounded-md border border-outline-variant bg-tile px-3 py-2 text-xs shadow-panel">
      <div className="font-medium text-on-surface">{monthShortLabel(point.mes)}</div>
      <div className="mt-0.5 tabular-nums text-on-surface">{formatCurrency(point.saldo)}</div>
    </div>
  )
}

export function SaldoLineChart({ data, height = 260 }: { data: PuntoEvolucion[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="saldoFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.16} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={REJILLA} strokeDasharray="3 3" />
        <XAxis
          dataKey="mes"
          tickFormatter={(v) => monthShortLabel(v)}
          tick={{ fontSize: 11, fill: EJE_COLOR }}
          axisLine={{ stroke: REJILLA }}
          tickLine={false}
          minTickGap={28}
        />
        <YAxis
          tickFormatter={(v) => formatCurrencyCompact(v)}
          tick={{ fontSize: 11, fill: EJE_COLOR }}
          axisLine={false}
          tickLine={false}
          width={64}
        />
        <Tooltip content={<TooltipContent />} cursor={{ stroke: REJILLA, strokeWidth: 1 }} />
        <Area
          type="monotone"
          dataKey="saldo"
          stroke={BRAND}
          strokeWidth={2}
          fill="url(#saldoFill)"
          dot={false}
          isAnimationActive={false}
          activeDot={{ r: 4, fill: BRAND, stroke: '#fff', strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
