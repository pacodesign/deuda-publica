import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/Table'
import { EstatusBadge } from '@/components/ui/Badge'
import { SimulatedDataNotice, EmptyState } from '@/components/ui/States'
import { SaldoLineChart } from '@/components/charts/SaldoLineChart'
import { IconArrowLeft } from '@/components/icons'
import {
  creditoPorId,
  saldoCreditoEnCorte,
  saldoDisposicionEnCorte,
  estatusCreditoEnCorte,
  ultimoPagoDisposicion,
  evolucionSaldoCredito,
  CORTE_ACTUAL,
  CORTES,
} from '@/data'
import { formatCurrency, formatDate, formatPercent } from '@/utils/format'
import type { Disposicion } from '@/types'

export default function DetalleCredito() {
  const { creditoId } = useParams()
  const navigate = useNavigate()
  const credito = creditoId ? creditoPorId(creditoId) : undefined

  const saldoActual = useMemo(() => (credito ? saldoCreditoEnCorte(credito, CORTE_ACTUAL) : 0), [credito])
  const estatus = useMemo(() => (credito ? estatusCreditoEnCorte(credito, CORTE_ACTUAL) : 'Vigente'), [credito])
  const evolucion = useMemo(
    () => (credito ? evolucionSaldoCredito(credito, CORTES[0].id, CORTE_ACTUAL) : []),
    [credito],
  )
  const corteActualLabel = CORTES.find((c) => c.id === CORTE_ACTUAL)?.label ?? ''

  if (!credito) {
    return (
      <EmptyState
        title="Crédito no encontrado"
        description="El crédito solicitado no existe en los datos simulados."
      />
    )
  }

  const columnas: Column<Disposicion>[] = [
    { key: 'numero', header: 'Disposición', render: (d) => d.numero },
    { key: 'monto', header: 'Monto', align: 'right', render: (d) => formatCurrency(d.montoDispuesto) },
    {
      key: 'saldo',
      header: 'Saldo',
      align: 'right',
      render: (d) => formatCurrency(saldoDisposicionEnCorte(d, CORTE_ACTUAL)),
    },
    {
      key: 'ultimoPago',
      header: 'Último pago',
      render: (d) => {
        const ultimo = ultimoPagoDisposicion(d)
        return ultimo ? formatDate(ultimo.fecha) : 'Sin pagos registrados'
      },
    },
  ]

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/deuda')}
        className="flex items-center gap-1.5 text-xs font-medium text-ink-500 hover:text-ink-800"
      >
        <IconArrowLeft width={14} height={14} />
        Volver al explorador de deuda
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{credito.acreedor}</p>
          <h2 className="text-xl font-semibold text-ink-900">{credito.nombre}</h2>
        </div>
        <EstatusBadge estatus={estatus} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Información contractual" />
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 text-sm">
            <Field label="Acreedor" value={credito.acreedor} />
            <Field label="SRPU" value={credito.srpu} />
            <Field label="Monto contratado" value={formatCurrency(credito.montoContratado)} />
            <Field label="Tipo de financiamiento" value={credito.tipoFinanciamiento} />
            <Field label="Fecha de contratación" value={formatDate(credito.fechaContratacion)} />
            <Field label="Fecha de vencimiento" value={formatDate(credito.fechaVencimiento)} />
            <Field label="Tasa de referencia" value={credito.tasaReferenciaNombre} />
            <Field label="Sobretasa" value={formatPercent(credito.sobretasa, 2)} />
          </dl>
        </Card>

        <Card>
          <CardHeader title="Saldo actual" />
          <div className="text-3xl font-semibold tabular-nums text-ink-900">{formatCurrency(saldoActual)}</div>
          <div className="mt-1 text-xs text-ink-500">Corte: {corteActualLabel}</div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Evolución" subtitle="Saldo insoluto por mes" />
        <SaldoLineChart data={evolucion} />
      </Card>

      <Card padded={false}>
        <div className="p-5 pb-0">
          <CardHeader title="Disposiciones" subtitle="Selecciona una disposición para ver su historial de pagos" />
        </div>
        <DataTable
          columns={columnas}
          rows={credito.disposiciones}
          rowKey={(d) => d.id}
          onRowClick={(d) => navigate(`/deuda/${credito.id}/${d.id}`)}
        />
      </Card>

      <SimulatedDataNotice />
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{label}</dt>
      <dd className="mt-0.5 text-ink-800">{value}</dd>
    </div>
  )
}
