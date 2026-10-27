import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { BentoGrid, Button, Text, Tile } from '@ds/index'
import { StatCard } from '@/components/ui/StatCard'
import { DataTable, type Column } from '@/components/ui/Table'
import { Drawer } from '@/components/ui/Drawer'
import { SimulatedDataNotice, EmptyState, InlineNotice } from '@/components/ui/States'
import { disposicionPorId, CORTES } from '@/data'
import { formatCurrency, formatDate, formatPercent } from '@/utils/format'
import type { Pago } from '@/types'

export default function DetalleDisposicion() {
  const { creditoId, disposicionId } = useParams()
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Text variant="label-large" color="on-surface-variant">
            {credito.nombre} · Disposición
          </Text>
          <Text variant="headline-medium" as="h2">
            {disposicion.numero}
          </Text>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outlined" size="small" icon="folder_open" href={`/deuda/${credito.id}?seccion=expediente`}>
            Información contractual del crédito
          </Button>
          <Button variant="text" size="small" icon="account_tree" href={`/deuda/${credito.id}?seccion=disposiciones`}>
            Otras disposiciones
          </Button>
        </div>
      </div>

      <BentoGrid>
        <StatCard span={4} spanMedium={2} label="Monto dispuesto" value={formatCurrency(disposicion.montoDispuesto)} />
        <StatCard span={4} spanMedium={2} label="Saldo inicial" value={formatCurrency(disposicion.saldoInicial)} />
        <StatCard span={4} spanMedium={2} label="Saldo actual" value={formatCurrency(saldoActual)} />

        <Tile padding="none" title="Historial de pagos" icon="receipt_long" subtitle="Selecciona un pago para ver su detalle y trazabilidad">
          {disposicion.esCuponCero && disposicion.pagos.length === 0 ? (
            <div className="px-6 pb-6">
              <InlineNotice tone="info">
                Este instrumento es un bono cupón cero: no genera pagos periódicos de capital ni de intereses.
                El saldo se liquida íntegramente al vencimiento del crédito.
              </InlineNotice>
            </div>
          ) : (
            <DataTable
              caption="Historial de pagos"
              columns={columnas}
              rows={disposicion.pagos}
              rowKey={(p) => p.id}
              rowLabel="ver detalle del pago"
              activeRowKey={pagoSeleccionado?.id}
              onRowClick={(p) => setPagoSeleccionado(p)}
            />
          )}
        </Tile>
      </BentoGrid>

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
            <div className="grid grid-cols-2 gap-4">
              <DetailField label="Capital" value={formatCurrency(pagoSeleccionado.capital)} />
              <DetailField label="Interés" value={formatCurrency(pagoSeleccionado.intereses)} />
              <DetailField label="Saldo posterior" value={formatCurrency(pagoSeleccionado.saldoPosterior)} />
              <DetailField label="TIIE aplicada" value={formatPercent(pagoSeleccionado.tiieAplicada, 4)} />
              <DetailField label="Sobretasa" value={formatPercent(pagoSeleccionado.sobretasa, 2)} />
              <DetailField label="Tasa integrada" value={formatPercent(pagoSeleccionado.tasaIntegrada, 4)} />
            </div>

            <div className="border-t border-outline-variant pt-4">
              <Button variant="outlined" size="small" icon="source" aria-expanded={verOrigen} onClick={() => setVerOrigen((v) => !v)}>
                {verOrigen ? 'Ocultar origen' : 'Ver origen'}
              </Button>

              {verOrigen && (
                <div className="mt-3 space-y-2 rounded-nested bg-surface-container-high p-4 text-[13px]">
                  <Row label="Archivo de origen" value={pagoSeleccionado.archivoOrigen} />
                  <Row label="Hoja" value={pagoSeleccionado.hojaOrigen} />
                  <Row
                    label="Corte importado"
                    value={CORTES.find((c) => c.id === pagoSeleccionado.corteCarga)?.label ?? pagoSeleccionado.corteCarga}
                  />
                  <p className="pt-1 text-xs leading-relaxed text-on-surface-variant">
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
      <Text variant="label-medium" color="on-surface-variant">
        {label}
      </Text>
      <Text variant="title-medium" className="mt-0.5 tabular-nums">
        {value}
      </Text>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-on-surface-variant">{label}</span>
      <span className="font-medium text-on-surface">{value}</span>
    </div>
  )
}
