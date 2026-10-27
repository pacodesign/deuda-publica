import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { FilaCostoPeriodo } from '@/data'
import { formatCurrency, formatCurrencyCompact } from '@/utils/format'
import { CURSOR, EJE_COLOR, REJILLA, SERIE_1, SERIE_2 } from './paleta'

const EJE = { fontSize: 11, fill: EJE_COLOR }
const etiqueta = (f: FilaCostoPeriodo) => `${f.etiqueta}${f.parcial ? '*' : ''}`

function TooltipFlujos({ active, payload }: { active?: boolean; payload?: { payload: FilaCostoPeriodo }[] }) {
  if (!active || !payload?.length) return null
  const f = payload[0].payload
  return (
    <div className="rounded-md border border-outline-variant bg-tile px-3 py-2 text-xs shadow-panel">
      <div className="font-medium text-on-surface">
        {f.etiqueta}
        {f.parcial && ' (parcial)'}
      </div>
      <div className="tabular-nums">Capital: {formatCurrency(f.capital)}</div>
      <div className="tabular-nums">Intereses: {formatCurrency(f.intereses)}</div>
    </div>
  )
}

/** Capital e intereses pagados por periodo (flujos observados). */
export function CostoFlujosChart({ filas, height = 260 }: { filas: FilaCostoPeriodo[]; height?: number }) {
  const data = filas.map((f) => ({ ...f, eje: etiqueta(f) }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="24%">
        <CartesianGrid vertical={false} stroke={REJILLA} />
        <XAxis dataKey="eje" tick={EJE} axisLine={{ stroke: REJILLA }} tickLine={false} />
        <YAxis tickFormatter={(v) => formatCurrencyCompact(v)} tick={EJE} axisLine={false} tickLine={false} width={64} />
        <Tooltip content={<TooltipFlujos />} cursor={{ fill: CURSOR }} />
        <Legend iconType="square" wrapperStyle={{ fontSize: 12, color: EJE_COLOR }} />
        <Bar dataKey="capital" name="Capital pagado" fill={SERIE_2} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        <Bar dataKey="intereses" name="Intereses pagados" fill={SERIE_1} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}

function TooltipTasas({ active, payload }: { active?: boolean; payload?: { payload: FilaCostoPeriodo }[] }) {
  if (!active || !payload?.length) return null
  const f = payload[0].payload
  const pct = (v: number | null) => (v === null ? 'Sin dato' : `${v.toFixed(2)} %`)
  return (
    <div className="rounded-md border border-outline-variant bg-tile px-3 py-2 text-xs shadow-panel">
      <div className="font-medium text-on-surface">
        {f.etiqueta}
        {f.parcial && ' (parcial)'}
      </div>
      <div className="tabular-nums">Tasa promedio ponderada al cierre: {pct(f.tasaPromedioPonderada)}</div>
      <div className="tabular-nums">Tasa implícita (estimación): {pct(f.tasaImplicitaAnualizada)}</div>
    </div>
  )
}

/** Tasa promedio ponderada al cierre (observada) y tasa implícita anualizada (estimación, punteada). */
export function TasasCarteraChart({ filas, height = 240 }: { filas: FilaCostoPeriodo[]; height?: number }) {
  const data = filas.map((f) => ({ ...f, eje: etiqueta(f) }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={REJILLA} />
        <XAxis dataKey="eje" tick={EJE} axisLine={{ stroke: REJILLA }} tickLine={false} />
        <YAxis tickFormatter={(v) => `${v} %`} tick={EJE} axisLine={false} tickLine={false} width={48} domain={[0, 'auto']} />
        <Tooltip content={<TooltipTasas />} cursor={{ stroke: REJILLA }} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: EJE_COLOR }} />
        <Line dataKey="tasaPromedioPonderada" name="Tasa promedio ponderada al cierre" stroke={SERIE_1} strokeWidth={2} dot={{ r: 4, fill: SERIE_1, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} connectNulls={false} />
        <Line dataKey="tasaImplicitaAnualizada" name="Tasa implícita anualizada (estimación)" stroke={SERIE_2} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 4, fill: SERIE_2, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} connectNulls={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}
