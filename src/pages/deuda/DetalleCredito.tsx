import { useMemo } from 'react'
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
  disposicionesConRegistro,
  camposExpediente,
  documentosDe,
  historialHastaCorte,
  archivoOrigenPara,
  PENDIENTE,
  type CampoExpediente,
  type DocumentoExpediente,
  type OrigenDato,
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

  const registro = disposicionesConRegistro(credito)
  const conDatos = registro.filas.filter((f) => f.disposicion !== null && f.enArchivo).length
  // Capital amortizado = monto dispuesto − saldo al corte (concilia con el saldo; incluye lo pagado antes del inicio de los datos).
  const amortizadoDisposicion = (d: (typeof credito.disposiciones)[number]) =>
    corte && monthKey(d.fechaDisposicion) <= corte ? d.montoDispuesto - saldoDisposicionEnCorte(d, corte) : null
  // Historial tal como se conocía al corte: las modificaciones posteriores no se muestran.
  const historial = historialHastaCorte(credito.historialSobretasa, corte ?? DISPONIBILIDAD.ultimo)
  const archivoPagos = credito.disposiciones.flatMap((d) => d.pagos)[0]?.archivoOrigen ?? archivoOrigenPara(credito.acreedor)
  const campos = camposExpediente(credito, {
    corte,
    saldoAlCorte: alCorte?.saldo ?? null,
    capitalAmortizadoAlCorte: corte ? credito.disposiciones.reduce((s, d) => s + (amortizadoDisposicion(d) ?? 0), 0) : null,
    tasaAlCorte:
      alCorte && alCorte.tasa.aplica && alCorte.tasa.tiieDisponible
        ? { referencia: alCorte.tasa.tiie, sobretasa: alCorte.tasa.sobretasa, integrada: alCorte.tasa.tasaIntegrada, vigenteDesde: alCorte.tasa.version.desde }
        : null,
    formatoMoneda: formatCurrency,
    formatoFecha: formatDate,
    formatoTasa: (v) => formatPercent(v, 2),
  })
  const pendientes = campos.filter((c) => c.origen === 'pendiente').length
  const documentos = documentosDe(credito, archivoPagos)

  const columnasHistorial: ColumnaTabla<VersionSobretasa>[] = [
    { header: 'Vigente desde', render: (v) => formatDate(v.desde) },
    { header: 'Vigente hasta', render: (v) => (v === historial.vigente ? 'Vigente en el periodo' : v.hasta ? formatDate(v.hasta) : 'A la fecha') },
    { header: 'Sobretasa', align: 'right', render: (v) => formatPercent(v.sobretasa, 2) },
    {
      header: 'Origen del cambio',
      render: (v) => (
        <span className="flex flex-wrap items-center gap-1.5">
          {v.nota}
          {v.esDemo && <Badge>Ilustrativo</Badge>}
          {v === historial.vigente && <Badge tone="brand">Vigente en el periodo</Badge>}
        </span>
      ),
    },
    {
      header: 'Documento de respaldo',
      render: (v) => (
        <span className="text-on-surface-variant">
          {v === credito.historialSobretasa[0] ? 'Contrato de crédito' : 'Convenio modificatorio'} · <span className="italic">{PENDIENTE}</span>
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
          <span className="text-on-surface-variant">Sin importes cargados</span>
        ) : !f.enArchivo && registro.archivo ? (
          <span className="text-on-warning-container">Solo en datos de ejemplo · revisar</span>
        ) : (
          'Con datos de ejemplo'
        ),
    },
    { key: 'fecha', header: 'Fecha de disposición', render: (f) => (f.disposicion ? formatDate(f.disposicion.fechaDisposicion) : <span className="italic text-on-surface-variant">{PENDIENTE}</span>) },
    { key: 'hoja', header: 'Hoja en archivo fuente', render: (f) => (registro.archivo ? (f.enArchivo ? f.numero : 'No está en el archivo') : '—') },
    { key: 'monto', header: 'Importe dispuesto', align: 'right', render: (f) => (f.disposicion ? formatCurrency(f.disposicion.montoDispuesto) : <span className="italic text-on-surface-variant">{PENDIENTE}</span>) },
    {
      key: 'amortizado',
      header: 'Capital amortizado al corte',
      align: 'right',
      render: (f) => {
        const v = f.disposicion ? amortizadoDisposicion(f.disposicion) : null
        return v === null ? '—' : formatCurrency(v)
      },
    },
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
        className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant hover:text-on-surface"
      >
        <IconArrowLeft width={14} height={14} />
        Volver al explorador de deuda
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-on-surface-variant">{credito.acreedor}</p>
          <h2 className="text-xl font-semibold text-on-surface">{credito.nombre}</h2>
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
        <CardHeader
          title="Expediente del crédito"
          subtitle={`${campos.length} campos · ${pendientes} pendientes de información · cada dato indica su origen`}
        />
        <div className="space-y-5">
          {SECCIONES.map((sec) => (
            <section key={sec} aria-labelledby={`sec-${sec}`}>
              <h3 id={`sec-${sec}`} className="mb-2 border-b border-outline-variant pb-1 text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                {sec}
              </h3>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
                {campos
                  .filter((c) => c.seccion === sec)
                  .map((c) => (
                    <CampoFila key={c.id} c={c} />
                  ))}
              </dl>
            </section>
          ))}
        </div>
      </Card>

      <div className="space-y-5">
        <Card>
          <CardHeader
            title="Historial de sobretasa"
            subtitle="Cada versión con su periodo de vigencia; el corte usa la vigente en esa fecha"
          />
          <TablaDatos columnas={columnasHistorial} filas={historial.versiones} filaKey={(v) => v.desde} />
          {historial.posteriores > 0 && (
            <p className="mt-3 text-xs text-on-surface-variant">
              {historial.posteriores} modificación(es) posterior(es) al periodo seleccionado: no se muestran para no mezclar tasas de otro periodo.
            </p>
          )}
          {credito.historialSobretasa.length === 1 && historial.posteriores === 0 && (
            <p className="mt-3 text-xs text-on-surface-variant">Sin modificaciones registradas en el prototipo.</p>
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
              <Link to="/costo" className="whitespace-nowrap text-xs font-medium text-primary hover:underline">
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
        <CardHeader
          title="Documentos del expediente"
          subtitle={`Vinculados a ${credito.nombre} · ${documentos.filter((d) => d.estado === 'pendiente').length} pendientes de información; sin ligas inventadas`}
        />
        <div className="space-y-4">
          {GRUPOS_DOCUMENTO.map((g) => {
            const delGrupo = documentos.filter((d) => d.grupo === g)
            if (delGrupo.length === 0) return null
            return (
              <section key={g}>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">{g}</h3>
                <ul className="divide-y divide-outline-variant">
                  {delGrupo.map((d) => (
                    <DocumentoFila key={d.id} d={d} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </Card>

      <SimulatedDataNotice />
    </div>
  )
}

const SECCIONES: CampoExpediente['seccion'][] = ['Identificación', 'Montos y fechas', 'Amortización', 'Tasas', 'Registros', 'Condiciones contractuales']
const GRUPOS_DOCUMENTO: DocumentoExpediente['grupo'][] = [
  'Contrato',
  'Convenios modificatorios',
  'Tablas de amortización',
  'Registros y autorizaciones',
  'Fuente de pago',
  'Archivos de origen',
]
const ETIQUETA_ORIGEN: Record<OrigenDato, string> = {
  'archivo-fuente': 'Archivo fuente',
  prototipo: 'Prototipo (demostración)',
  derivado: 'Derivado del prototipo',
  pendiente: 'Sin fuente',
}

function CampoFila({ c }: { c: CampoExpediente }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-on-surface-variant">{c.etiqueta}</dt>
      <dd className="mt-0.5 text-on-surface">{c.valor === null ? <span className="italic text-on-surface-variant">{PENDIENTE}</span> : c.valor}</dd>
      <dd className="mt-0.5 text-[10.5px] leading-snug text-on-surface-variant">
        <span className="font-medium">{ETIQUETA_ORIGEN[c.origen]}</span> · {c.trazabilidad}
      </dd>
    </div>
  )
}

function DocumentoFila({ d }: { d: DocumentoExpediente }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <div className="flex min-w-0 items-start gap-2.5">
        <IconFileText width={16} height={16} className="mt-0.5 shrink-0 text-on-surface-variant" />
        <div className="min-w-0">
          <div className="text-sm font-medium text-on-surface">{d.titulo}</div>
          <div className="text-xs text-on-surface-variant">{d.descripcion}</div>
          <div className="font-mono text-[10px] text-on-surface-variant">{d.id}</div>
        </div>
      </div>
      {d.estado === 'disponible-prototipo' && d.rutaInterna ? (
        <Link to={d.rutaInterna} className="rounded-md border border-outline-variant px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary-container">
          Abrir (demostración) →
        </Link>
      ) : d.estado === 'referencia-origen' ? (
        <Badge>Referencia de origen · fuera del prototipo</Badge>
      ) : (
        <Badge>{PENDIENTE}</Badge>
      )}
    </li>
  )
}
