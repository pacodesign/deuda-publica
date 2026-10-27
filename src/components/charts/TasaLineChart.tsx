import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { monthShortLabel } from '@/utils/dates'
import type { TasaEnCorte } from '@/data'
import { EJE_COLOR, REJILLA, SERIE_1, SERIE_2 } from './paleta'

const fmt = (v: number) => `${v.toFixed(2)} %`

function TooltipContent({ active, payload }: { active?: boolean; payload?: { payload: TasaEnCorte }[] }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-md border border-outline-variant bg-tile px-3 py-2 text-xs shadow-panel">
      <div className="font-medium text-on-surface">{monthShortLabel(p.corte)}</div>
      <div className="mt-0.5 tabular-nums text-on-surface">Tasa integrada: {fmt(p.tasaIntegrada)}</div>
      <div className="tabular-nums text-on-surface-variant">
        TIIE {fmt(p.tiie)} + sobretasa {fmt(p.sobretasa)}
      </div>
    </div>
  )
}

/** Tasa integrada y TIIE por mes; escalonada porque la tasa cambia por periodo. */
export function TasaLineChart({ data, height = 240 }: { data: TasaEnCorte[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={REJILLA} />
        <XAxis
          dataKey="corte"
          tickFormatter={(v) => monthShortLabel(v)}
          tick={{ fontSize: 11, fill: EJE_COLOR }}
          axisLine={{ stroke: REJILLA }}
          tickLine={false}
          minTickGap={28}
        />
        <YAxis tickFormatter={(v) => `${v} %`} tick={{ fontSize: 11, fill: EJE_COLOR }} axisLine={false} tickLine={false} width={48} domain={[0, 'auto']} />
        <Tooltip content={<TooltipContent />} cursor={{ stroke: REJILLA, strokeWidth: 1 }} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: EJE_COLOR }} />
        <Line type="stepAfter" dataKey="tasaIntegrada" name="Tasa integrada" stroke={SERIE_1} strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line type="stepAfter" dataKey="tiie" name="TIIE 28 (simulada)" stroke={SERIE_2} strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
