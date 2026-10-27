import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MesFlujo } from '@/data'
import { monthLabel, monthShortLabel } from '@/utils/dates'
import { formatCurrency, formatCurrencyCompact } from '@/utils/format'
import { Leyenda } from './ChartFrame'
import { CURSOR, EJE_COLOR, REJILLA, SERIE_1, SERIE_2, TEXTO } from './paleta'

const OPACIDAD_SIMULADA = 0.38
const EJE = { fontSize: 10.5, fill: EJE_COLOR }

interface Punto extends MesFlujo {
  eje: string
  simulado: boolean
}

function TooltipMes({ active, payload }: { active?: boolean; payload?: { payload: Punto }[] }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-md border border-outline-variant bg-tile px-3 py-2 text-xs shadow-panel">
      <div className="font-medium text-on-surface">
        {monthLabel(p.mes)} · {p.simulado ? 'SIMULACIÓN futura' : 'histórico simulado'}
      </div>
      <div className="tabular-nums">Capital: {formatCurrency(p.capital)}</div>
      <div className="tabular-nums">Intereses: {formatCurrency(p.intereses)}</div>
    </div>
  )
}

/** Pagos mensuales: últimos meses observados (sólido) y simulación (tono claro), separados por una línea. */
export function ProyeccionChart({ observado, proyectado, height = 280 }: { observado: MesFlujo[]; proyectado: MesFlujo[]; height?: number }) {
  const data: Punto[] = [
    ...observado.map((m) => ({ ...m, eje: monthShortLabel(m.mes), simulado: false })),
    ...proyectado.map((m) => ({ ...m, eje: monthShortLabel(m.mes), simulado: true })),
  ]
  const inicio = proyectado[0] ? monthShortLabel(proyectado[0].mes) : undefined
  return (
    <div>
      <div className="mb-2">
        <Leyenda
          items={[
            { color: SERIE_2, label: 'Capital · histórico simulado' },
            { color: SERIE_1, label: 'Intereses · histórico simulado' },
            { color: `${SERIE_2}61`, label: 'Capital · simulación' },
            { color: `${SERIE_1}61`, label: 'Intereses · simulación' },
          ]}
        />
      </div>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 18, right: 8, bottom: 0, left: 0 }} barCategoryGap="18%">
          <CartesianGrid vertical={false} stroke={REJILLA} />
          <XAxis dataKey="eje" tick={EJE} axisLine={{ stroke: REJILLA }} tickLine={false} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tickFormatter={(v) => formatCurrencyCompact(v)} tick={EJE} axisLine={false} tickLine={false} width={64} />
          <Tooltip content={<TooltipMes />} cursor={{ fill: CURSOR }} />
          {inicio && (
            <ReferenceLine
              x={inicio}
              stroke={TEXTO}
              strokeWidth={1}
              label={{ value: 'Inicio de la simulación', position: 'top', fontSize: 11, fill: TEXTO }}
            />
          )}
          <Bar dataKey="capital" stackId="pago" isAnimationActive={false} maxBarSize={24}>
            {data.map((d, i) => (
              <Cell key={i} fill={SERIE_2} fillOpacity={d.simulado ? OPACIDAD_SIMULADA : 1} />
            ))}
          </Bar>
          <Bar dataKey="intereses" stackId="pago" radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={24}>
            {data.map((d, i) => (
              <Cell key={i} fill={SERIE_1} fillOpacity={d.simulado ? OPACIDAD_SIMULADA : 1} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
