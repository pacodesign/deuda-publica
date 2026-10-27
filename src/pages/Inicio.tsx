import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { RankedBarList } from '@/components/ui/RankedBarList'
import { SaldoLineChart } from '@/components/charts/SaldoLineChart'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { IconLayers, IconCoins, IconFileText } from '@/components/icons'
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <p className="text-xs text-on-surface-variant">
          ¿Cuál es el estado de la deuda y desde qué corte estoy viendo la información?
        </p>
        <PeriodoSelector />
        <PeriodoEstadoNotice resuelto={resuelto} />
      </div>

      {resuelto.estado === 'no-disponible' || corteSaldo === null || resumen.saldoAlCierre === null ? (
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <section aria-labelledby="titulo-existencias">
              <h2 id="titulo-existencias" className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                Existencias al cierre · no se suman entre periodos
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <StatCard
                  label="Saldo insoluto al cierre"
                icon={<FichaBoton fichaId="saldo-insoluto" />}
                  value={formatCurrency(resumen.saldoAlCierre)}
                  hint={`${resuelto.saldoEsCierreDelPeriodo ? 'Cierre' : 'Último cierre disponible'}: ${mesMin(corteSaldo)}`}
                  detail={
                    compararAnioAnterior ? (
                      <Variacion actual={resumen.saldoAlCierre} referencia={saldoRef?.saldo ?? null} etiqueta={saldoRef ? `vs ${mesMin(saldoRef.corte)}` : 'vs diciembre anterior'} />
                    ) : undefined
                  }
                />
                <StatCard label="Créditos activos" icon={<FichaBoton fichaId="creditos-activos" />} value={String(resumen.creditosActivos ?? 0)} hint={`Vigentes o próximos a vencer · ${mesMin(corteSaldo)}`} />
              </div>
            </section>

            <section aria-labelledby="titulo-flujos">
              <h2 id="titulo-flujos" className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                Flujos del periodo · suma de pagos
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <StatCard
                  label="Amortizaciones de capital"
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
                  label="Intereses pagados"
                icon={<FichaBoton fichaId="intereses-periodo" />}
                  value={formatCurrency(resumen.flujos.intereses)}
                  hint={`Pagado de ${etiquetaFlujos}`}
                  detail={
                    compararAnioAnterior ? (
                      <Variacion actual={resumen.flujos.intereses} referencia={flujosRef?.flujos.intereses ?? null} etiqueta={etiquetaFlujosRef} />
                    ) : undefined
                  }
                />
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
            <Card className="xl:col-span-3">
              <CardHeader title="Evolución del saldo" subtitle={`Saldo total al cierre de cada mes, hasta ${mesMin(corteSaldo)}`} />
              <SaldoLineChart data={evolucion} />
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader
              title="Composición de la deuda"
              subtitle={`Por tipo de acreedor · saldo al cierre de ${mesMin(corteSaldo)}`}
              action={
                <Link to="/composicion" className="whitespace-nowrap text-xs font-medium text-primary hover:underline">
                  Ver composición y exportar
                </Link>
              }
            />
              <RankedBarList items={porCategoria} />
              <div className="my-4 border-t border-outline-variant" />
              <div className="mb-2 text-xs font-medium text-on-surface-variant">Desglose por acreedor</div>
              <RankedBarList items={porAcreedor} />
            </Card>
          </div>
        </>
      )}

      <Card>
        <CardHeader title="Accesos rápidos" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            to="/deuda"
            className="flex items-center gap-3 rounded-md border border-outline-variant px-4 py-3 text-sm font-medium text-on-surface transition-colors hover:border-outline-variant hover:bg-primary-container/60"
          >
            <IconLayers className="text-primary" />
            Consultar deuda
          </Link>
          <Link
            to="/pagos"
            className="flex items-center gap-3 rounded-md border border-outline-variant px-4 py-3 text-sm font-medium text-on-surface transition-colors hover:border-outline-variant hover:bg-primary-container/60"
          >
            <IconCoins className="text-primary" />
            Consultar pagos
          </Link>
          <Link
            to="/reportes"
            className="flex items-center gap-3 rounded-md border border-outline-variant px-4 py-3 text-sm font-medium text-on-surface transition-colors hover:border-outline-variant hover:bg-primary-container/60"
          >
            <IconFileText className="text-primary" />
            Generar reporte
          </Link>
        </div>
      </Card>

      <SimulatedDataNotice />
    </div>
  )
}
