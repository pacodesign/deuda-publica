import { useMemo, useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { Select } from '@/components/ui/Select'
import { InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { ProyeccionChart } from '@/components/charts/ProyeccionChart'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import {
  CHOQUES_PB,
  HORIZONTES,
  SUPUESTOS_FIJOS,
  SUPUESTOS_INICIALES,
  idBloqueProyeccion,
  observadoUltimosMeses,
  proyectar,
  type Horizonte,
  type SupuestosProyeccion,
} from '@/data'
import { construirBloque, describirSupuestos } from '@/data/reportes/bloques'
import { formatCurrency } from '@/utils/format'
import { monthLabel } from '@/utils/dates'
import { periodoMes, serializarPeriodo } from '@/utils/periodos'

const etiquetaHorizonte = (h: Horizonte) => (h === 'vencimiento' ? 'Hasta vencimiento' : `${h} meses`)
const etiquetaChoque = (pb: number) => (pb === 0 ? 'Sin choque (0 pb)' : `${pb > 0 ? '+' : ''}${pb} pb`)

export default function Proyeccion() {
  const [supuestos, setSupuestos] = useState<SupuestosProyeccion>(SUPUESTOS_INICIALES)
  const r = useMemo(() => proyectar(supuestos), [supuestos])
  const observado = useMemo(() => observadoUltimosMeses(12), [])
  const bloque = useMemo(() => construirBloque(idBloqueProyeccion(supuestos), periodoMes(r.corteBase))!, [supuestos, r.corteBase])
  const esInicial = supuestos.choquePb === SUPUESTOS_INICIALES.choquePb && supuestos.horizonte === SUPUESTOS_INICIALES.horizonte
  const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

  return (
    <div className="space-y-6">
      <div role="note" className="rounded-md border-2 border-dashed border-warning bg-warning-container px-4 py-3 text-sm text-on-warning-container">
        <strong className="tracking-wide">SIMULACIÓN · escenario hipotético.</strong> Pagos futuros calculados con supuestos
        declarados sobre datos de demostración. No es una obligación contractual ni un calendario confirmado.
      </div>

      <Card>
        <CardHeader
          title="Supuestos"
          subtitle={`Base: saldos al corte de ${mesMin(r.corteBase)} · simulación de ${mesMin(r.mesInicio)} a ${mesMin(r.mesFin)}`}
          action={
            <button
              type="button"
              onClick={() => setSupuestos(SUPUESTOS_INICIALES)}
              disabled={esInicial}
              className="rounded-md border border-outline-variant bg-tile px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-40"
            >
              Restablecer supuestos
            </button>
          }
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="text-xs">
            <span className="font-medium text-on-surface-variant">TIIE 28 base (último valor observado)</span>
            <p className="mt-1.5 text-sm tabular-nums text-on-surface">
              {r.tiieBase.toFixed(2)} % → supuesta {r.tiieSupuesta.toFixed(2)} %
            </p>
          </div>
          <Select
            label="Choque sobre la TIIE"
            value={supuestos.choquePb}
            onChange={(e) => setSupuestos((s) => ({ ...s, choquePb: Number(e.target.value) }))}
          >
            {CHOQUES_PB.map((pb) => (
              <option key={pb} value={pb}>
                {etiquetaChoque(pb)}
              </option>
            ))}
          </Select>
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-on-surface-variant" id="horizonte-label">
              Horizonte
            </span>
            <div role="radiogroup" aria-labelledby="horizonte-label" className="flex w-fit gap-1 rounded-md bg-surface-container-high p-0.5">
              {HORIZONTES.map((h) => (
                <button
                  key={String(h)}
                  type="button"
                  role="radio"
                  aria-checked={supuestos.horizonte === h}
                  onClick={() => setSupuestos((s) => ({ ...s, horizonte: h }))}
                  className={`rounded px-3 py-1.5 text-xs font-medium ${supuestos.horizonte === h ? 'bg-tile text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
                >
                  {etiquetaHorizonte(h)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 border-t border-outline-variant pt-3">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-on-surface-variant">Supuestos fijos</p>
          <ul className="space-y-1 text-xs text-on-surface-variant">
            {SUPUESTOS_FIJOS.map((t) => (
              <li key={t}>• {t}</li>
            ))}
          </ul>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Capital proyectado" value={formatCurrency(r.totales.capital)} hint={`Simulación · ${etiquetaHorizonte(supuestos.horizonte).toLowerCase()}`} />
        <StatCard label="Intereses proyectados" value={formatCurrency(r.totales.intereses)} hint={describirSupuestos(supuestos, r.tiieBase)} />
        <StatCard
          label="Créditos que liquidan en el horizonte"
          value={`${r.porCredito.filter((c) => c.liquidaEnHorizonte).length} de ${r.porCredito.length}`}
          hint="Según el calendario lineal supuesto"
        />
      </div>

      <ChartFrame
        graficaId={bloque.id}
        titulo={bloque.titulo}
        subtitulo={`${bloque.subtitulo} · pesos (MXN) por mes`}
        periodo={serializarPeriodo(periodoMes(r.corteBase))}
        etiquetaPeriodo={bloque.etiquetaPeriodo}
        origen={{ tipo: 'simulacion' }}
        ayuda="Barras sólidas: pagos observados. Barras claras: simulación."
        tabla={<TablaBloqueVista tabla={bloque.tabla} />}
      >
        <ProyeccionChart observado={observado} proyectado={r.porMes} />
      </ChartFrame>

      {r.exclusiones.length > 0 && (
        <InlineNotice tone="warning">
          <strong>Exclusiones y faltantes de la simulación:</strong>
          <ul className="mt-1 space-y-0.5">
            {r.exclusiones.map((e) => (
              <li key={e.credito + e.motivo}>
                {e.credito}: {e.motivo}
              </li>
            ))}
          </ul>
        </InlineNotice>
      )}

      <SimulatedDataNotice />
    </div>
  )
}
