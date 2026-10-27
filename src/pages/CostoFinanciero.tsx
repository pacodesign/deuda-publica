import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BentoGrid, SegmentedButton, Text } from '@ds/index'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { HBarChart } from '@/components/charts/HBarChart'
import { SERIE_1 } from '@/components/charts/paleta'
import { GraficaCostoCartera } from '@/components/reportes/GraficaDeBloque'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { EmptyState, InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { useAppState } from '@/context/AppStateContext'
import { DISPONIBILIDAD, costoPorCredito, serieCosto, type Granularidad } from '@/data'
import { construirBloque } from '@/data/reportes/bloques'
import { formatCurrency, formatMillones } from '@/utils/format'
import { resolverPeriodo, serializarPeriodo } from '@/utils/periodos'

export default function CostoFinanciero() {
  const { periodo } = useAppState()
  const [granularidad, setGranularidad] = useState<Granularidad>('trimestre')
  const resuelto = useMemo(() => resolverPeriodo(periodo, DISPONIBILIDAD), [periodo])
  const periodoId = serializarPeriodo(periodo)
  const bloqueCartera = useMemo(() => construirBloque(`costo-cartera-${granularidad}`, periodo), [granularidad, periodo])
  const bloqueCreditos = useMemo(() => construirBloque('costo-creditos', periodo), [periodo])
  const creditos = useMemo(() => costoPorCredito(periodo), [periodo])
  const filasCartera = useMemo(
    () => (bloqueCartera ? serieCosto(granularidad).filter((f) => f.corteCierre <= bloqueCartera.corte) : []),
    [bloqueCartera, granularidad],
  )
  const totalIntereses = creditos.reduce((s, c) => s + c.intereses, 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Text variant="body-medium" color="on-surface-variant" className="max-w-3xl">
          Costo financiero descriptivo de la cartera y de cada crédito: lo pagado (capital e intereses), la tasa vigente al
          cierre y los cambios contractuales. La tasa implícita anualizada es una estimación y se señala como tal.
        </Text>
        <PeriodoSelector mostrarComparacion={false} />
        <PeriodoEstadoNotice resuelto={resuelto} />
      </div>

      <InlineNotice tone="info">
        <strong>Observado:</strong> pagos de capital e intereses, saldos, TIIE y sobretasas vigentes (datos de demostración).{' '}
        <strong>Estimación:</strong> tasa implícita anualizada = intereses pagados / saldo promedio × 12 / meses del periodo.
        Comisiones: sin dato en el prototipo.
      </InlineNotice>

      {!bloqueCartera || !bloqueCreditos ? (
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
      ) : (
        <>
          <div className="flex min-w-0 max-w-full flex-col gap-1.5">
            <Text variant="label-medium" color="on-surface-variant" id="granularidad-label">
              Serie de la cartera
            </Text>
            <SegmentedButton
              aria-labelledby="granularidad-label"
              options={[
                { value: 'trimestre', label: 'Trimestral' },
                { value: 'anio', label: 'Anual' },
              ]}
              value={granularidad}
              onChange={(g) => setGranularidad(g as Granularidad)}
            />
          </div>

          <BentoGrid>
          <ChartFrame
            graficaId={bloqueCartera.id}
            fichaId="tasa-promedio-ponderada"
            titulo={bloqueCartera.titulo}
            subtitulo={`${bloqueCartera.subtitulo} · ${bloqueCartera.etiquetaPeriodo}`}
            periodo={periodoId}
            etiquetaPeriodo={resuelto.etiqueta}
            tabla={<TablaBloqueVista tabla={bloqueCartera.tabla} />}
          >
            <GraficaCostoCartera filas={filasCartera} />
          </ChartFrame>

          <ChartFrame
            graficaId={bloqueCreditos.id}
            fichaId="tasa-implicita"
            titulo={bloqueCreditos.titulo}
            subtitulo={`${bloqueCreditos.subtitulo} · ${bloqueCreditos.etiquetaPeriodo}`}
            periodo={periodoId}
            etiquetaPeriodo={resuelto.etiqueta}
            tabla={<TablaBloqueVista tabla={bloqueCreditos.tabla} />}
          >
            <Text variant="body-small" color="on-surface-variant">
              Intereses pagados en el periodo por crédito · total {formatCurrency(totalIntereses)}
            </Text>
            <HBarChart
              anchoEtiqueta={170}
              filas={creditos
                .filter((c) => c.intereses > 0)
                .sort((a, b) => b.intereses - a.intereses)
                .map((c) => ({
                  clave: c.nombre,
                  segmentos: [{ id: c.creditoId, label: c.nombre, valor: c.intereses, color: SERIE_1, detalle: formatCurrency(c.intereses) }],
                  etiquetaValor: `${formatMillones(c.intereses)}${c.cambios.length ? ' · cambio de sobretasa en el periodo' : ''}`,
                }))}
              vacio={<p className="text-xs text-on-surface-variant">Sin intereses pagados en el periodo.</p>}
            />
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]" data-export-ignore>
              {creditos.map((c) => (
                <li key={c.creditoId}>
                  <Link to={`/deuda/${c.creditoId}`} className="text-primary hover:underline">
                    {c.nombre}
                  </Link>
                </li>
              ))}
            </ul>
          </ChartFrame>
          </BentoGrid>
        </>
      )}

      <SimulatedDataNotice />
    </div>
  )
}
