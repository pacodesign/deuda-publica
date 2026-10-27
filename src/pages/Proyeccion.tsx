import { useMemo, useState } from 'react'
import { BentoGrid, Button, Divider, MessageBanner, SegmentedButton, Text, Tile } from '@ds/index'
import { StatCard } from '@/components/ui/StatCard'
import { Select } from '@/components/ui/Select'
import { InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { ProyeccionChart } from '@/components/charts/ProyeccionChart'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import {
  DISPONIBILIDAD,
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
import { etiquetaPeriodo, periodoMes, resolverPeriodo, serializarPeriodo } from '@/utils/periodos'
import { useAppState } from '@/context/AppStateContext'

const etiquetaHorizonte = (h: Horizonte) => (h === 'vencimiento' ? 'Hasta vencimiento' : `${h} meses`)
const etiquetaChoque = (pb: number) => (pb === 0 ? 'Sin choque (0 pb)' : `${pb > 0 ? '+' : ''}${pb} pb`)

export default function Proyeccion() {
  const { periodo } = useAppState()
  const corteConsulta = resolverPeriodo(periodo, DISPONIBILIDAD).corteSaldo
  const [supuestos, setSupuestos] = useState<SupuestosProyeccion>(SUPUESTOS_INICIALES)
  const r = useMemo(() => proyectar(supuestos), [supuestos])
  const observado = useMemo(() => observadoUltimosMeses(12), [])
  const bloque = useMemo(() => construirBloque(idBloqueProyeccion(supuestos), periodoMes(r.corteBase))!, [supuestos, r.corteBase])
  const esInicial = supuestos.choquePb === SUPUESTOS_INICIALES.choquePb && supuestos.horizonte === SUPUESTOS_INICIALES.horizonte
  const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

  return (
    <div className="flex flex-col gap-6">
      {corteConsulta !== r.corteBase && (
        <InlineNotice tone="info">
          La simulación parte siempre del último corte cargado ({monthLabel(r.corteBase).toLowerCase()}). El periodo consultado (
          {etiquetaPeriodo(periodo)}) no se aplica aquí: proyectar desde un corte pasado mezclaría pagos ya observados con supuestos.
        </InlineNotice>
      )}

      <MessageBanner level="advertencia" title="Simulación · escenario hipotético">
        Pagos futuros calculados con supuestos declarados sobre datos de demostración. No es una obligación contractual ni un
        calendario confirmado.
      </MessageBanner>

      <BentoGrid>
      <Tile
        title="Supuestos"
        icon="tune"
        subtitle={`Base: saldos al corte de ${mesMin(r.corteBase)} · simulación de ${mesMin(r.mesInicio)} a ${mesMin(r.mesFin)}`}
        actions={
          <Button variant="text" size="small" icon="restart_alt" onClick={() => setSupuestos(SUPUESTOS_INICIALES)} disabled={esInicial}>
            Restablecer supuestos
          </Button>
        }
      >
        <div className="flex flex-wrap items-end gap-6">
          <div className="flex flex-col gap-1">
            <Text variant="label-medium" color="on-surface-variant">
              TIIE 28 base (último valor observado)
            </Text>
            <Text variant="body-large" className="tabular-nums">
              {r.tiieBase.toFixed(2)} % → supuesta {r.tiieSupuesta.toFixed(2)} %
            </Text>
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
          <div className="flex min-w-0 max-w-full flex-col gap-1.5">
            <Text variant="label-medium" color="on-surface-variant" id="horizonte-label">
              Horizonte
            </Text>
            <SegmentedButton
              aria-labelledby="horizonte-label"
              options={HORIZONTES.map((h) => ({ value: String(h), label: etiquetaHorizonte(h) }))}
              value={String(supuestos.horizonte)}
              onChange={(v) => setSupuestos((s) => ({ ...s, horizonte: HORIZONTES.find((h) => String(h) === v)! }))}
            />
          </div>
        </div>
        <Divider />
        <div>
          <Text variant="label-large" color="on-surface-variant" as="h3" className="mb-1.5">
            Supuestos fijos
          </Text>
          <ul className="list-disc space-y-1 pl-5 text-[13px] text-on-surface-variant">
            {SUPUESTOS_FIJOS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </Tile>

        <StatCard span={4} spanMedium={2} label="Capital proyectado" value={formatCurrency(r.totales.capital)} hint={`Simulación · ${etiquetaHorizonte(supuestos.horizonte).toLowerCase()}`} />
        <StatCard span={4} spanMedium={2} label="Intereses proyectados" value={formatCurrency(r.totales.intereses)} hint={describirSupuestos(supuestos, r.tiieBase)} />
        <StatCard
          span={4}
          spanMedium={2}
          label="Créditos que liquidan en el horizonte"
          value={`${r.porCredito.filter((c) => c.liquidaEnHorizonte).length} de ${r.porCredito.length}`}
          hint="Según el calendario lineal supuesto"
        />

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
      </BentoGrid>

      {r.exclusiones.length > 0 && (
        <InlineNotice tone="warning">
          <strong>Exclusiones y faltantes de la simulación:</strong>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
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
