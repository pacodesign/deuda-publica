import { EJE_COLOR, REJILLA, CURSOR, TEXTO, SERIE_1 } from '@/components/charts/paleta'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { formatCurrencyCompact, formatCurrency } from '@/utils/format'

const BRAND = SERIE_1

function TooltipContent({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-md border border-outline-variant bg-tile px-3 py-2 text-xs shadow-panel">
      <div className="font-medium text-on-surface">{row.clave}</div>
      <div className="mt-0.5 tabular-nums text-on-surface">{formatCurrency(row.valor)}</div>
    </div>
  )
}

export function ResultBarChart({ data, height = 280 }: { data: { clave: string; valor: number }[]; height?: number }) {
  const chartData = data.slice(0, 12)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 4 }} barCategoryGap={10}>
        <CartesianGrid horizontal={false} stroke={REJILLA} strokeDasharray="3 3" />
        <XAxis type="number" tickFormatter={(v) => formatCurrencyCompact(v)} tick={{ fontSize: 11, fill: EJE_COLOR }} axisLine={{ stroke: REJILLA }} tickLine={false} />
        <YAxis
          type="category"
          dataKey="clave"
          width={140}
          tick={{ fontSize: 11.5, fill: TEXTO }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<TooltipContent />} cursor={{ fill: CURSOR }} />
        <Bar dataKey="valor" radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false}>
          {chartData.map((_, i) => (
            <Cell key={i} fill={BRAND} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
