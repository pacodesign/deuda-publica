import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/Table'
import { Drawer } from '@/components/ui/Drawer'
import { SimulatedDataNotice, EmptyState, InlineNotice } from '@/components/ui/States'
import { IconArrowLeft, IconFileText } from '@/components/icons'
import { disposicionPorId, CORTES } from '@/data'
import { formatCurrency, formatDate, formatPercent } from '@/utils/format'
import type { Pago } from '@/types'

export default function DetalleDisposicion() {
  const { creditoId, disposicionId } = useParams()
  const navigate = useNavigate()
  const [pagoSeleccionado, setPagoSeleccionado] = useState<Pago | null>(null)
  const [verOrigen, setVerOrigen] = useState(false)

  const { credito, disposicion } =
    creditoId && disposicionId ? disposicionPorId(creditoId, disposicionId) : { credito: undefined, disposicion: undefined }

  const saldoActual = useMemo(() => {
    if (!disposicion) return 0
    const ultimo = disposicion.pagos[disposicion.pagos.length - 1]
    return ultimo ? ultimo.saldoPosterior : disposicion.saldoInicial
  }, [disposicion])

  if (!credito || !disposicion) {
    return <EmptyState title="Disposición no encontrada" description="Verifica el crédito y la disposición seleccionados." />
  }

  const columnas: Column<Pago>[] = [
    { key: 'fecha', header: 'Fecha', render: (p) => formatDate(p.fecha) },
    { key: 'capital', header: 'Capital', align: 'right', render: (p) => formatCurrency(p.capital) },
    { key: 'intereses', header: 'Intereses', align: 'right', render: (p) => formatCurrency(p.intereses) },
    { key: 'saldo', header: 'Saldo posterior', align: 'right', render: (p) => formatCurrency(p.saldoPosterior) },
  ]

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate(`/deuda/${credito.id}`)}
        className="flex items-center gap-1.5 text-xs font-medium text-ink-500 hover:text-ink-800"
      >
        <IconArrowLeft width={14} height={14} />
        Volver a {credito.nombre}
      </button>

      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-500">
          {credito.nombre} · Disposición
        </p>
        <h2 className="text-xl font-semibold text-ink-900">{disposicion.numero}</h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <div className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Monto dispuesto</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-ink-900">{formatCurrency(disposicion.montoDispuesto)}</div>
        </Card>
        <Card>
          <div className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Saldo inicial</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-ink-900">{formatCurrency(disposicion.saldoInicial)}</div>
        </Card>
        <Card>
          <div className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Saldo actual</div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-ink-900">{formatCurrency(saldoActual)}</div>
        </Card>
      </div>

      <Card padded={false}>
        <div className="p-5 pb-0">
          <CardHeader title="Historial de pagos" subtitle="Selecciona un pago para ver su detalle y trazabilidad" />
        </div>
        {disposicion.esCuponCero && disposicion.pagos.length === 0 ? (
          <div className="px-5 pb-5">
            <InlineNotice tone="info">
              Este instrumento es un bono cupón cero: no genera pagos periódicos de capital ni de intereses.
              El saldo se liquida íntegramente al vencimiento del crédito.
            </InlineNotice>
          </div>
        ) : (
          <DataTable
            columns={columnas}
            rows={disposicion.pagos}
            rowKey={(p) => p.id}
            onRowClick={(p) => setPagoSeleccionado(p)}
          />
        )}
      </Card>

      <SimulatedDataNotice />

      <Drawer
        open={!!pagoSeleccionado}
        onClose={() => {
          setPagoSeleccionado(null)
          setVerOrigen(false)
        }}
        title={pagoSeleccionado ? `Pago — ${formatDate(pagoSeleccionado.fecha)}` : ''}
        subtitle={`${credito.nombre} · ${disposicion.numero}`}
      >
        {pagoSeleccionado && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <DetailField label="Capital" value={formatCurrency(pagoSeleccionado.capital)} />
              <DetailField label="Interés" value={formatCurrency(pagoSeleccionado.intereses)} />
              <DetailField label="Saldo posterior" value={formatCurrency(pagoSeleccionado.saldoPosterior)} />
              <DetailField label="TIIE aplicada" value={formatPercent(pagoSeleccionado.tiieAplicada, 4)} />
              <DetailField label="Sobretasa" value={formatPercent(pagoSeleccionado.sobretasa, 2)} />
              <DetailField label="Tasa integrada" value={formatPercent(pagoSeleccionado.tasaIntegrada, 4)} />
            </div>

            <div className="border-t border-ink-100 pt-4">
              <button
                onClick={() => setVerOrigen((v) => !v)}
                className="flex items-center gap-2 rounded-md border border-ink-200 px-3.5 py-2 text-xs font-medium text-ink-700 hover:bg-ink-50"
              >
                <IconFileText width={15} height={15} />
                Ver origen
              </button>

              {verOrigen && (
                <div className="mt-3 space-y-2 rounded-md bg-ink-50 p-3.5 text-xs">
                  <Row label="Archivo de origen" value={pagoSeleccionado.archivoOrigen} />
                  <Row label="Hoja" value={pagoSeleccionado.hojaOrigen} />
                  <Row
                    label="Corte importado"
                    value={CORTES.find((c) => c.id === pagoSeleccionado.corteCarga)?.label ?? pagoSeleccionado.corteCarga}
                  />
                  <p className="pt-1 text-[11px] leading-relaxed text-ink-500">
                    Este dato proviene del archivo operativo cargado por el área para el corte indicado. La
                    aplicación referencia el origen para dar trazabilidad; no reproduce el archivo Excel original.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  )
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{label}</div>
      <div className="mt-0.5 font-medium tabular-nums text-ink-900">{value}</div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-500">{label}</span>
      <span className="font-medium text-ink-800">{value}</span>
    </div>
  )
}
