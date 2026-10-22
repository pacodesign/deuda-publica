import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { Card, CardHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/Table'
import { Badge, EstatusBadge } from '@/components/ui/Badge'
import { StatCard } from '@/components/ui/StatCard'
import { SimulatedDataNotice, EmptyState, InlineNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { SaldoLineChart } from '@/components/charts/SaldoLineChart'
import { TasaLineChart } from '@/components/charts/TasaLineChart'
import { TablaDatos, type ColumnaTabla } from '@/components/charts/ChartFrame'
import { IconArrowLeft, IconFileText } from '@/components/icons'
import { useAppState } from '@/context/AppStateContext'
import {
  creditoPorId,
  saldoCreditoEnCorte,
  saldoDisposicionEnCorte,
  estatusCreditoEnCorte,
  evolucionSaldoCredito,
  tasaVigenteEnCorte,
  serieTasaIntegrada,
  expedienteDe,
  disposicionesConRegistro,
  DOCUMENTOS_EXPEDIENTE,
  DISPONIBILIDAD,
  CORTES,
  serieCosto,
  type FilaDisposicionExpediente,
} from '@/data'
import { formatCurrency, formatDate, formatPercent } from '@/utils/format'
import { monthKey, monthLabel } from '@/utils/dates'
import { resolverPeriodo } from '@/utils/periodos'
import type { VersionSobretasa } from '@/types'

const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

export default function DetalleCredito() {
  const { creditoId } = useParams()
  const navigate = useNavigate()
  const { periodo } = useAppState()
  const credito = creditoId ? creditoPorId(creditoId) : undefined
  const resuelto = useMemo(() => resolverPeriodo(periodo, DISPONIBILIDAD), [periodo])
  const corte = resuelto.corteSaldo

  const alCorte = useMemo(() => {
    if (!credito || !corte) return null
    return {
      saldo: saldoCreditoEnCorte(credito, corte),
      estatus: estatusCreditoEnCorte(credito, corte),
      tasa: tasaVigenteEnCorte(credito, corte),
      evolucion: evolucionSaldoCredito(credito, CORTES[0].id, corte),
      serieTasa: serieTasaIntegrada(credito, CORTES[0].id, corte),
    }
  }, [credito, corte])

  if (!credito) {
    return <EmptyState title="Crédito no encontrado" description="El crédito solicitado no existe en los datos simulados." />
  }

  const expediente = expedienteDe(credito)
  const registro = disposicionesConRegistro(credito)
  const conDatos = registro.filas.filter((f) => f.disposicion !== null && f.enArchivo).length

  const columnasHistorial: ColumnaTabla<VersionSobretasa>[] = [
    { header: 'Vigente desde', render: (v) => formatDate(v.desde) },
    { header: 'Vigente hasta', render: (v) => (v.hasta ? formatDate(v.hasta) : 'A la fecha') },
    { header: 'Sobretasa', align: 'right', render: (v) => formatPercent(v.sobretasa, 2) },
    {
      header: 'Origen del cambio',
      render: (v) => (
        <span className="flex flex-wrap items-center gap-1.5">
          {v.nota}
          {v.esDemo && <Badge>Ilustrativo</Badge>}
          {alCorte?.tasa.version === v && <Badge tone="brand">Vigente al corte</Badge>}
        </span>
      ),
    },
  ]

  const columnasDisp: Column<FilaDisposicionExpediente>[] = [
    { key: 'numero', header: 'Disposición', render: (f) => f.numero },
    {
      key: 'estado',
      header: 'Estado en el prototipo',
      render: (f) =>
        f.disposicion === null ? (
          <span className="text-ink-500">Sin importes cargados</span>
        ) : !f.enArchivo && registro.archivo ? (
          <span className="text-amber-700">Solo en datos de ejemplo · revisar</span>
        ) : (
          'Con datos de ejemplo'
        ),
    },
    { key: 'fecha', header: 'Fecha', render: (f) => (f.disposicion ? formatDate(f.disposicion.fechaDisposicion) : '—') },
    { key: 'monto', header: 'Monto dispuesto', align: 'right', render: (f) => (f.disposicion ? formatCurrency(f.disposicion.montoDispuesto) : '—') },
    {
      key: 'saldo',
      header: corte ? `Saldo a ${mesMin(corte)}` : 'Saldo',
      align: 'right',
      render: (f) => (f.disposicion && corte ? formatCurrency(saldoDisposicionEnCorte(f.disposicion, corte)) : '—'),
    },
    {
      key: 'ultimoPago',
      header: 'Último pago al corte',
      render: (f) => {
        if (!f.disposicion || !corte) return '—'
        const pagos = f.disposicion.pagos.filter((p) => monthKey(p.fecha) <= corte)
        return pagos.length ? formatDate(pagos[pagos.length - 1].fecha) : 'Sin pagos registrados'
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
        {alCorte && <EstatusBadge estatus={alCorte.estatus} />}
      </div>

      <div className="flex flex-col gap-3">
        <PeriodoSelector mostrarComparacion={false} />
        <PeriodoEstadoNotice resuelto={resuelto} />
      </div>

      {alCorte && corte ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Saldo insoluto"
            value={formatCurrency(alCorte.saldo)}
            hint={`Al cierre de ${mesMin(corte)}`}
            icon={<FichaBoton fichaId="saldo-insoluto" />}
          />
          <StatCard
            label="Tasa integrada vigente"
            value={alCorte.tasa.aplica ? formatPercent(alCorte.tasa.tasaIntegrada, 2) : 'No aplica'}
            hint={
              alCorte.tasa.aplica
                ? `TIIE ${formatPercent(alCorte.tasa.tiie, 2)} + sobretasa ${formatPercent(alCorte.tasa.sobretasa, 2)} · ${mesMin(corte)}`
                : 'Bono cupón cero: sin tasa variable periódica'
            }
            icon={<FichaBoton fichaId="tasa-integrada" />}
          />
          <StatCard
            label="Sobretasa vigente"
            value={formatPercent(alCorte.tasa.sobretasa, 2)}
            hint={`Desde ${formatDate(alCorte.tasa.version.desde)}${alCorte.tasa.version.esDemo ? ' · cambio ilustrativo' : ''}`}
          />
          <StatCard label="Vencimiento" value={formatDate(credito.fechaVencimiento)} hint={`Contratado el ${formatDate(credito.fechaContratacion)}`} />
        </div>
      ) : (
        <EmptyState title="Sin información al corte" description="Elige un periodo con cortes disponibles para ver saldo y tasa." />
      )}

      <Card>
        <CardHeader title="Expediente del crédito" subtitle="Datos contractuales. Los campos sin fuente quedan pendientes de captura." />
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Acreedor" value={credito.acreedor} />
          <Field label="Banco" value={expediente.banco} />
          <Field label="Clave de inscripción RPU" value={expediente.claveRpu} nota="Clave simulada" />
          <Field label="Tipo de financiamiento" value={credito.tipoFinanciamiento} />
          <Field label="Monto contratado" value={formatCurrency(credito.montoContratado)} />
          <Field label="Fecha de contratación" value={formatDate(credito.fechaContratacion)} />
          <Field label="Primera disposición" value={formatDate(expediente.fechaPrimeraDisposicion)} />
          <Field
            label="Disposiciones"
            value={
              registro.archivo
                ? `${registro.filas.filter((f) => f.enArchivo).length} en el archivo fuente · ${conDatos} con datos en el prototipo`
                : `${credito.disposiciones.length}`
            }
          />
          <Field
            label="Periodicidad de amortización"
            value={expediente.periodicidadAmortizacion}
            nota={expediente.periodicidadEsSupuesto ? 'Supuesto del prototipo' : undefined}
          />
          <Field label="Tasa de referencia" value={credito.tasaReferenciaNombre} />
          <Field label="Sobretasa pactada" value={formatPercent(credito.sobretasa, 2)} />
          <Field label="Fecha de vencimiento" value={formatDate(credito.fechaVencimiento)} />
          <Field label="Estatus al corte" value={alCorte ? alCorte.estatus : null} />
          <Field label="Fuente de pago" value={expediente.fuentePago} />
          <Field label="Porcentaje afectado" value={expediente.porcentajeAfectado !== null ? formatPercent(expediente.porcentajeAfectado, 3) : null} />
          <Field label="Cuenta de pago" value={expediente.cuentaPago} pendiente="Restringido · pendiente de captura" />
        </dl>
      </Card>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Historial de sobretasa"
            subtitle="Cada versión con su periodo de vigencia; el corte usa la vigente en esa fecha"
          />
          <TablaDatos columnas={columnasHistorial} filas={credito.historialSobretasa} filaKey={(v) => v.desde} />
          {credito.historialSobretasa.length === 1 && (
            <p className="mt-3 text-xs text-ink-500">Sin modificaciones registradas en el prototipo.</p>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Tasa integrada por mes"
            subtitle={corte ? `TIIE 28 + sobretasa vigente, hasta ${mesMin(corte)}` : 'TIIE 28 + sobretasa vigente'}
            action={<FichaBoton fichaId="tasa-integrada" />}
          />
          {!alCorte ? (
            <EmptyState title="Sin cortes en el periodo" />
          ) : alCorte.tasa.aplica ? (
            <TasaLineChart data={alCorte.serieTasa} />
          ) : (
            <InlineNotice tone="info">Bono cupón cero: no tiene tasa variable periódica.</InlineNotice>
          )}
        </Card>
      </div>

      {alCorte && corte && (
        <Card>
          <CardHeader title="Evolución" subtitle={`Saldo insoluto al cierre de cada mes, hasta ${mesMin(corte)}`} />
          <SaldoLineChart data={alCorte.evolucion} />
        </Card>
      )}

      <Card>
        <CardHeader
          title="Costo financiero del crédito"
          subtitle="Por año: pagos observados, tasa vigente al cierre y tasa implícita anualizada (estimación)"
          action={
            <span className="flex items-center gap-2">
              <FichaBoton fichaId="tasa-implicita" />
              <Link to="/costo" className="whitespace-nowrap text-xs font-medium text-brand-800 hover:underline">
                Ver cartera
              </Link>
            </span>
          }
        />
        <TablaBloqueVista
          tabla={{
            columnas: [
              { header: 'Año', tipo: 'texto' },
              { header: 'Capital pagado (MXN)', tipo: 'moneda' },
              { header: 'Intereses pagados (MXN)', tipo: 'moneda' },
              { header: 'Comisiones (MXN)', tipo: 'moneda' },
              { header: 'Saldo al cierre (MXN)', tipo: 'moneda' },
              { header: 'Tasa vigente al cierre (%)', tipo: 'tasa' },
              { header: 'Tasa implícita · estimación (%)', tipo: 'tasa' },
            ],
            filas: serieCosto('anio', credito.id).map((f) => ({
              celdas: [
                `${f.etiqueta}${f.parcial ? ` (parcial, ${f.meses.length} meses)` : ''}`,
                f.capital,
                f.intereses,
                f.comisiones,
                f.saldoCierre,
                f.tasaPromedioPonderada ?? (credito.tipoFinanciamiento === 'Bono cupón cero' ? 'No aplica' : null),
                f.tasaImplicitaAnualizada ?? (credito.tipoFinanciamiento === 'Bono cupón cero' ? 'No aplica' : 'Sin pagos'),
              ],
            })),
          }}
        />
      </Card>

      <Card padded={false}>
        <div className="p-5 pb-0">
          <CardHeader title="Disposiciones" subtitle="Selecciona una disposición con datos para ver su historial de pagos" />
          {registro.archivo && (
            <div className="mb-4">
              <InlineNotice tone={registro.difiereDelArchivo ? 'warning' : 'info'}>
                El archivo fuente <strong>{registro.archivo}</strong> registra{' '}
                {registro.filas.filter((f) => f.enArchivo).length} disposición(es) para este crédito; el prototipo tiene datos de{' '}
                {conDatos}. Las que no tienen datos aparecen sin importes: no se inventan.
                {registro.filas.some((f) => !f.enArchivo) && ' Hay disposiciones de ejemplo que no coinciden con el archivo y deben revisarse.'}
              </InlineNotice>
            </div>
          )}
        </div>
        <DataTable
          columns={columnasDisp}
          rows={registro.filas}
          rowKey={(f) => `${f.numero}-${f.enArchivo}`}
          onRowClick={(f) => f.disposicion && navigate(`/deuda/${credito.id}/${f.disposicion.id}`)}
        />
      </Card>

      <Card>
        <CardHeader title="Documentos contractuales" subtitle="Expediente de contratos (fuente F9). Ningún documento está cargado en el prototipo." />
        <ul className="divide-y divide-ink-100">
          {DOCUMENTOS_EXPEDIENTE.map((d) => (
            <li key={d.tipo} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="flex items-start gap-2.5">
                <IconFileText width={16} height={16} className="mt-0.5 shrink-0 text-ink-400" />
                <div>
                  <div className="text-sm font-medium text-ink-800">{d.tipo}</div>
                  <div className="text-xs text-ink-500">{d.descripcion}</div>
                </div>
              </div>
              <Badge>Documento pendiente</Badge>
            </li>
          ))}
        </ul>
      </Card>

      <SimulatedDataNotice />
    </div>
  )
}

function Field({ label, value, nota, pendiente = 'Pendiente de captura' }: { label: string; value: ReactNode | null; nota?: string; pendiente?: string }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-400">{label}</dt>
      <dd className="mt-0.5 text-ink-800">
        {value === null ? <span className="italic text-ink-400">{pendiente}</span> : value}
        {nota && value !== null && <span className="ml-1.5 text-[11px] text-ink-400">({nota})</span>}
      </dd>
    </div>
  )
}
