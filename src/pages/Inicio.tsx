import { useMemo } from 'react'
import { BentoGrid, Button, Divider, Text, Tile } from '@ds/index'
import { StatCard } from '@/components/ui/StatCard'
import { RankedBarList } from '@/components/ui/RankedBarList'
import { SaldoLineChart } from '@/components/charts/SaldoLineChart'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { useAppState } from '@/context/AppStateContext'
import { CORTES, resumenPeriodo, composicionPorCategoria, composicionPorAcreedor, evolucionSaldoTotal } from '@/data'
import { formatCurrency } from '@/utils/format'
import { addMonths, monthLabel } from '@/utils/dates'

/** Variación nominal frente a una referencia; sin colores de juicio (subir o bajar no es bueno o malo por sí mismo). */
function Variacion({ actual, referencia, etiqueta }: { actual: number; referencia: number | null; etiqueta: string }) {
  if (referencia === null) return <span className="text-on-surface-variant">{etiqueta}: sin corte comparable</span>
  const diff = actual - referencia
  const pct = referencia !== 0 ? (diff / referencia) * 100 : null
  const signo = diff > 0 ? '+' : diff < 0 ? '−' : ''
  return (
    <span>
      {etiqueta}:{' '}
      <span className="whitespace-nowrap font-medium tabular-nums text-on-surface">
        {signo}
        {formatCurrency(Math.abs(diff))}
      </span>
      {pct !== null && (
        <span className="whitespace-nowrap tabular-nums">
          {' '}
          ({signo}
          {Math.abs(pct).toFixed(1)} %)
        </span>
      )}
    </span>
  )
}

const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

export default function Inicio() {
  const { periodo, compararAnioAnterior } = useAppState()
  const resumen = useMemo(() => resumenPeriodo(periodo), [periodo])
  const { resuelto, comparativo } = resumen
  const corteSaldo = resuelto.corteSaldo

  const porCategoria = useMemo(() => (corteSaldo ? composicionPorCategoria(corteSaldo) : []), [corteSaldo])
  const porAcreedor = useMemo(() => (corteSaldo ? composicionPorAcreedor(corteSaldo) : []), [corteSaldo])
  const evolucion = useMemo(() => {
    if (!corteSaldo) return []
    const desde = addMonths(corteSaldo, -23)
    const inicioReal = desde < CORTES[0].id ? CORTES[0].id : desde
    return evolucionSaldoTotal(inicioReal, corteSaldo)
  }, [corteSaldo])

  const etiquetaFlujos =
    resuelto.mesesFlujo.length === 1
      ? mesMin(resuelto.mesesFlujo[0])
      : `${mesMin(resuelto.mesesFlujo[0] ?? periodo.inicio)} a ${mesMin(resuelto.mesesFlujo[resuelto.mesesFlujo.length - 1] ?? periodo.fin)}`
  const flujosRef = comparativo.flujosReferencia
  const etiquetaFlujosRef = flujosRef
    ? `vs ${flujosRef.meses.length === 1 ? mesMin(flujosRef.meses[0]) : `${mesMin(flujosRef.meses[0])} a ${mesMin(flujosRef.meses[flujosRef.meses.length - 1])}`}`
    : 'vs año anterior'
  const saldoRef = comparativo.saldoReferencia

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Text variant="body-medium" color="on-surface-variant">
          ¿Cuál es el estado de la deuda y desde qué corte estoy viendo la información?
        </Text>
        <PeriodoSelector />
        <PeriodoEstadoNotice resuelto={resuelto} />
      </div>

      {resuelto.estado === 'no-disponible' || corteSaldo === null || resumen.saldoAlCierre === null ? (
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
      ) : (
        <BentoGrid>
          <section aria-labelledby="titulo-existencias" className="col-span-full flex flex-col gap-3 xl:col-span-6">
            <Text variant="title-small" color="on-surface-variant" as="h2" id="titulo-existencias">
              Existencias al cierre · no se suman entre periodos
            </Text>
            <BentoGrid>
              <StatCard
                span={6}
                spanMedium={3}
                label="Saldo insoluto al cierre"
                accion={{ label: 'Ver composición', href: '/composicion' }}
                icon={<FichaBoton fichaId="saldo-insoluto" />}
                value={formatCurrency(resumen.saldoAlCierre)}
                hint={`${resuelto.saldoEsCierreDelPeriodo ? 'Cierre' : 'Último cierre disponible'}: ${mesMin(corteSaldo)}`}
                detail={
                  compararAnioAnterior ? (
                    <Variacion actual={resumen.saldoAlCierre} referencia={saldoRef?.saldo ?? null} etiqueta={saldoRef ? `vs ${mesMin(saldoRef.corte)}` : 'vs diciembre anterior'} />
                  ) : undefined
                }
              />
              <StatCard
                span={6}
                spanMedium={3}
                label="Créditos activos"
                accion={{ label: 'Ver créditos', href: '/deuda' }}
                icon={<FichaBoton fichaId="creditos-activos" />}
                value={String(resumen.creditosActivos ?? 0)}
                hint={`Vigentes o próximos a vencer · ${mesMin(corteSaldo)}`}
              />
            </BentoGrid>
          </section>

          <section aria-labelledby="titulo-flujos" className="col-span-full flex flex-col gap-3 xl:col-span-6">
            <Text variant="title-small" color="on-surface-variant" as="h2" id="titulo-flujos">
              Flujos del periodo · suma de pagos
            </Text>
            <BentoGrid>
              <StatCard
                span={6}
                spanMedium={3}
                label="Amortizaciones de capital"
                accion={{ label: 'Consultar pagos', href: '/pagos' }}
                icon={<FichaBoton fichaId="amortizaciones-periodo" />}
                value={formatCurrency(resumen.flujos.capital)}
                hint={`Pagado de ${etiquetaFlujos}`}
                detail={
                  compararAnioAnterior ? (
                    <Variacion actual={resumen.flujos.capital} referencia={flujosRef?.flujos.capital ?? null} etiqueta={etiquetaFlujosRef} />
                  ) : undefined
                }
              />
              <StatCard
                span={6}
                spanMedium={3}
                label="Intereses pagados"
                accion={{ label: 'Consultar pagos', href: '/pagos' }}
                icon={<FichaBoton fichaId="intereses-periodo" />}
                value={formatCurrency(resumen.flujos.intereses)}
                hint={`Pagado de ${etiquetaFlujos}`}
                detail={
                  compararAnioAnterior ? (
                    <Variacion actual={resumen.flujos.intereses} referencia={flujosRef?.flujos.intereses ?? null} etiqueta={etiquetaFlujosRef} />
                  ) : undefined
                }
              />
            </BentoGrid>
          </section>

          <Tile span={7} spanMedium={6} title="Evolución del saldo" subtitle={`Saldo total al cierre de cada mes, hasta ${mesMin(corteSaldo)}`} icon="show_chart">
            <SaldoLineChart data={evolucion} />
          </Tile>

          <Tile
            span={5}
            spanMedium={6}
            title="Composición de la deuda"
            subtitle={`Por tipo de acreedor · saldo al cierre de ${mesMin(corteSaldo)}`}
            icon="donut_large"
            actions={
              <Button variant="text" size="small" href="/composicion" trailingIcon="arrow_forward">
                Ver y exportar
              </Button>
            }
          >
            <RankedBarList items={porCategoria} enlace={(i) => `/deuda?tipo=${encodeURIComponent(i.clave)}`} />
            <Divider />
            <Text variant="label-large" color="on-surface-variant" as="h3">
              Desglose por acreedor
            </Text>
            <RankedBarList items={porAcreedor} enlace={(i) => `/deuda?banco=${encodeURIComponent(i.clave)}`} />
          </Tile>
        </BentoGrid>
      )}

      <BentoGrid>
        <Tile title="Accesos rápidos" icon="bolt">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Button variant="outlined" icon="account_balance" href="/deuda" fullWidth>
              Consultar deuda
            </Button>
            <Button variant="outlined" icon="payments" href="/pagos" fullWidth>
              Consultar pagos
            </Button>
            <Button variant="outlined" icon="description" href="/reportes" fullWidth>
              Generar reporte
            </Button>
          </div>
        </Tile>
      </BentoGrid>

      <SimulatedDataNotice />
    </div>
  )
}
