import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { BentoGrid, Button, Icon, Text, Tile } from '@ds/index'
import { StatCard } from '@/components/ui/StatCard'
import { DataTable, type Column } from '@/components/ui/Table'
import { Drawer } from '@/components/ui/Drawer'
import { SimulatedDataNotice, EmptyState, InlineNotice } from '@/components/ui/States'
import { disposicionPorId, saldoDisposicionEnCorte, CORTES, DISPONIBILIDAD } from '@/data'
import { useAppState } from '@/context/AppStateContext'
import { NIVELES } from '@/navegacion/niveles'
import { hrefExplorador } from '@/navegacion/contexto'
import { monthKey, monthLabel } from '@/utils/dates'
import { resolverPeriodo } from '@/utils/periodos'
import { formatCurrency, formatDate, formatPercent } from '@/utils/format'
import type { Pago } from '@/types'

export default function DetalleDisposicion() {
  const { creditoId, disposicionId } = useParams()
  const [pagoSeleccionado, setPagoSeleccionado] = useState<Pago | null>(null)
  const [verOrigen, setVerOrigen] = useState(false)

  const { credito, disposicion } =
    creditoId && disposicionId ? disposicionPorId(creditoId, disposicionId) : { credito: undefined, disposicion: undefined }

  // Mismo corte que el resto de la plataforma (periodo compartido): saldo y movimientos hasta ese cierre.
  const { periodo } = useAppState()
  const corte = useMemo(() => resolverPeriodo(periodo, DISPONIBILIDAD).corteSaldo, [periodo])
  const saldoAlCorte = useMemo(() => (disposicion && corte ? saldoDisposicionEnCorte(disposicion, corte) : null), [disposicion, corte])
  const pagosAlCorte = useMemo(() => (disposicion && corte ? disposicion.pagos.filter((p) => monthKey(p.fecha) <= corte) : []), [disposicion, corte])

  if (!credito || !disposicion) {
    return <EmptyState title="Disposición no encontrada" description="Verifica el crédito y la disposición seleccionados." />
  }

  const columnas: Column<Pago>[] = [
    { key: 'fecha', header: 'Fecha', render: (p) => formatDate(p.fecha) },
    { key: 'capital', header: 'Capital', align: 'right', render: (p) => formatCurrency(p.capital) },
    { key: 'intereses', header: 'Intereses', align: 'right', render: (p) => formatCurrency(p.intereses) },
    { key: 'tasa', header: 'Tasa integrada', align: 'right', hideBelow: 'medium', render: (p) => formatPercent(p.tasaIntegrada, 2) },
    { key: 'saldo', header: 'Saldo posterior', align: 'right', render: (p) => formatCurrency(p.saldoPosterior) },
  ]
  const hermanas = credito.disposiciones
  const indice = hermanas.findIndex((d) => d.id === disposicion.id)
  const anterior = hermanas[indice - 1]
  const siguiente = hermanas[indice + 1]
  const posteriores = disposicion.pagos.length - pagosAlCorte.length
  const mesCorte = corte ? monthLabel(corte).toLowerCase() : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="-ml-3 flex flex-wrap">
            <Button variant="text" size="small" icon={NIVELES.banco.icono} href={hrefExplorador(credito.acreedor)}>
              {`Banco: ${credito.acreedor}`}
            </Button>
            <Button variant="text" size="small" icon={NIVELES.credito.icono} href={`/deuda/${credito.id}`}>
              {`Crédito: ${credito.nombre}`}
            </Button>
          </div>
          <Text variant="headline-medium" as="h2" className="flex items-center gap-2">
            <Icon name={NIVELES.disposicion.icono} className="text-primary" />
            Disposición {disposicion.numero}
          </Text>
          <Text variant="body-small" color="on-surface-variant">
            Disposición {indice + 1} de {hermanas.length} con datos en el prototipo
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
        <StatCard
          span={4}
          spanMedium={2}
          label={mesCorte ? `Saldo al cierre de ${mesCorte}` : 'Saldo al cierre'}
          value={saldoAlCorte === null ? 'Sin corte' : formatCurrency(saldoAlCorte)}
          hint="Existencia al cierre del periodo compartido"
        />

        <Tile
          padding="none"
          title="Movimientos: pagos de capital e intereses"
          icon="receipt_long"
          subtitle={`${pagosAlCorte.length} pagos hasta el cierre de ${mesCorte ?? '—'}${posteriores > 0 ? ` · ${posteriores} posteriores no se muestran` : ''} · selecciona uno para ver su trazabilidad`}
        >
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
              rows={pagosAlCorte}
              rowKey={(p) => p.id}
              rowLabel="ver detalle del pago"
              activeRowKey={pagoSeleccionado?.id}
              onRowClick={(p) => setPagoSeleccionado(p)}
            />
          )}
        </Tile>
      </BentoGrid>

      <nav aria-label="Otras disposiciones del crédito" className="flex flex-wrap justify-between gap-2">
        {anterior ? (
          <Button variant="outlined" icon="chevron_left" href={`/deuda/${credito.id}/${anterior.id}`}>
            {`Disposición ${anterior.numero}`}
          </Button>
        ) : (
          <span />
        )}
        {siguiente && (
          <Button variant="outlined" trailingIcon="chevron_right" href={`/deuda/${credito.id}/${siguiente.id}`}>
            {`Disposición ${siguiente.numero}`}
          </Button>
        )}
      </nav>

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
