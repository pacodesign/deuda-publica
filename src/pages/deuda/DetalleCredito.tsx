import { useEffect, useId, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { BentoGrid, Button, Chip, Icon, Tag, Text, Tile } from '@ds/index'
import { DataTable, type Column } from '@/components/ui/Table'
import { EstatusBadge } from '@/components/ui/Badge'
import { StatCard } from '@/components/ui/StatCard'
import { SimulatedDataNotice, EmptyState, InlineNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { SaldoLineChart } from '@/components/charts/SaldoLineChart'
import { TasaLineChart } from '@/components/charts/TasaLineChart'
import { TablaDatos, type ColumnaTabla } from '@/components/charts/ChartFrame'
import { useAppState } from '@/context/AppStateContext'
import { MarcaNivel, NIVELES } from '@/navegacion/niveles'
import { PanelTrazabilidad } from '@/components/trazabilidad/PanelTrazabilidad'
import { trazaSaldoCredito } from '@/data/trazabilidad'
import { hrefExplorador } from '@/navegacion/contexto'
import { hrefOperacionMensual, operacionRecordada } from '@/navegacion/operacionMensual'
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
import { resolverPeriodo, serializarPeriodo } from '@/utils/periodos'
import { NavCreditos } from '@/components/deuda/NavCreditos'
import type { VersionSobretasa } from '@/types'

const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

/** Secciones del crédito (?seccion=): permiten enlazar directo a la información contractual o a las disposiciones. */
const SECCIONES_PAGINA = [
  { id: 'expediente', label: 'Información contractual', icon: 'folder_open' },
  { id: 'tasas', label: 'Tasas', icon: 'percent' },
  { id: 'costo', label: 'Costo financiero', icon: 'payments' },
  { id: 'disposiciones', label: 'Disposiciones', icon: 'account_tree' },
  { id: 'documentos', label: 'Documentos', icon: 'description' },
] as const

function irASeccion(id: string) {
  const el = document.getElementById(`seccion-${id}`)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  el.focus({ preventScroll: true })
}

export default function DetalleCredito() {
  const { creditoId } = useParams()
  const navigate = useNavigate()
  const { periodo } = useAppState()
  const [params] = useSearchParams()
  const seccion = params.get('seccion')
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

  // Llegada con ?seccion= (p. ej. desde una disposición): lleva a esa sección del expediente.
  useEffect(() => {
    if (seccion && credito) requestAnimationFrame(() => irASeccion(seccion))
  }, [seccion, credito])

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
          {v.esDemo && <Tag label="Ilustrativo" icon="science" />}
          {v === historial.vigente && <Tag label="Vigente en el periodo" icon="check" tone="primary" />}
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
    { key: 'numero', header: 'Disposición', render: (f) => <MarcaNivel nivel="disposicion">{f.numero}</MarcaNivel> },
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
    // Layout con navegación lateral entre los créditos registrados (selector en pantallas menores).
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
      <NavCreditos actual={credito.id} corte={corte} periodo={serializarPeriodo(periodo)} />
    <div className="flex min-w-0 flex-col gap-6">
      {/* Encabezado del crédito, secciones del expediente y filtros de consulta en un mismo contenedor. */}
      <Tile as="section" aria-label="Crédito, secciones del expediente y periodo de consulta">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant pb-4">
          <div className="flex flex-col gap-1">
            <Button variant="text" size="small" icon={NIVELES.banco.icono} href={hrefExplorador(credito.acreedor)} className="-ml-3 self-start">
              {`Banco: ${credito.acreedor}`}
            </Button>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Text variant="headline-medium" as="h2" className="flex items-center gap-2">
                <Icon name={NIVELES.credito.icono} className="text-primary" />
                {credito.nombre}
              </Text>
              {alCorte && <EstatusBadge estatus={alCorte.estatus} />}
            </div>
            <Text variant="body-small" color="on-surface-variant">
              Crédito · {credito.srpu} · {credito.categoria}
            </Text>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <Button variant="filled" size="small" icon="event_repeat" href={hrefOperacionMensual(credito.id, operacionRecordada(credito.id))}>
              Operación mensual
            </Button>
            <Button
              variant="outlined"
              size="small"
              icon="query_stats"
              href={`/pagos?consulta=Pagos&agrupar=${encodeURIComponent('Crédito')}&resaltar=${encodeURIComponent(credito.nombre)}`}
            >
              Pagos de este crédito en el periodo
            </Button>
          </div>
        </div>
        <nav aria-label="Secciones del crédito" className="flex flex-wrap gap-2">
          {SECCIONES_PAGINA.map((s) => (
            <Chip key={s.id} label={s.label} icon={s.icon} onClick={() => irASeccion(s.id)} />
          ))}
        </nav>
        <PeriodoSelector mostrarComparacion={false} />
        <PeriodoEstadoNotice resuelto={resuelto} />
      </Tile>

      {alCorte && corte ? (
        <BentoGrid>
          <StatCard
            label="Saldo insoluto"
            value={formatCurrency(alCorte.saldo)}
            hint={`Al cierre de ${mesMin(corte)}`}
            icon={<FichaBoton fichaId="saldo-insoluto" />}
            detail={
              <div className="-my-1 -ml-3 flex flex-wrap items-center gap-2">
                <PanelTrazabilidad traza={trazaSaldoCredito(credito, corte)} etiquetaBoton="Composición por disposición" />
              </div>
            }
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
        </BentoGrid>
      ) : (
        <EmptyState title="Sin información al corte" description="Elige un periodo con cortes disponibles para ver saldo y tasa." />
      )}

      <BentoGrid>
        <ExpedienteCredito key={credito.id} campos={campos} pendientes={pendientes} />

        <Tile id="seccion-tasas" tabIndex={-1} title="Historial de sobretasa" icon="history" subtitle="Cada versión con su periodo de vigencia; el corte usa la vigente en esa fecha">
          {corte ? (
            <TablaDatos columnas={columnasHistorial} filas={historial.versiones} filaKey={(v) => v.desde} />
          ) : (
            <p className="text-[13px] text-on-surface-variant">Sin corte en el periodo consultado: no se muestra qué sobretasa estaba vigente.</p>
          )}
          {historial.posteriores > 0 && (
            <p className="text-[13px] text-on-surface-variant">
              {historial.posteriores} modificación(es) posterior(es) al periodo seleccionado: no se muestran para no mezclar tasas de otro periodo.
            </p>
          )}
          {credito.historialSobretasa.length === 1 && historial.posteriores === 0 && (
            <p className="text-[13px] text-on-surface-variant">Sin modificaciones registradas en el prototipo.</p>
          )}
        </Tile>

        <Tile
          span={6}
          title="Tasa integrada por mes"
          icon="percent"
          subtitle={corte ? `TIIE 28 + sobretasa vigente, hasta ${mesMin(corte)}` : 'TIIE 28 + sobretasa vigente'}
          actions={<FichaBoton fichaId="tasa-integrada" />}
        >
          {!alCorte ? (
            <EmptyState title="Sin cortes en el periodo" />
          ) : alCorte.tasa.aplica ? (
            <TasaLineChart data={alCorte.serieTasa} />
          ) : (
            <InlineNotice tone="info">Bono cupón cero: no tiene tasa variable periódica.</InlineNotice>
          )}
        </Tile>

      {alCorte && corte ? (
        <Tile span={6} title="Evolución" icon="show_chart" subtitle={`Saldo insoluto al cierre de cada mes, hasta ${mesMin(corte)}`}>
          <SaldoLineChart data={alCorte.evolucion} />
        </Tile>
      ) : null}

      <Tile
        id="seccion-costo"
        tabIndex={-1}
        title="Costo financiero del crédito"
        icon="payments"
        subtitle={
          corte
            ? `Por año, solo años con cierre hasta ${mesMin(corte)}: pagos observados, tasa vigente al cierre y tasa implícita anualizada (estimación)`
            : 'Sin corte en el periodo consultado'
        }
        actions={
          <span className="flex items-center gap-1">
            <FichaBoton fichaId="tasa-implicita" />
            <Button variant="text" size="small" href="/costo" trailingIcon="arrow_forward">
              Ver cartera
            </Button>
          </span>
        }
      >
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
            // Mismo corte que el resto de la página: no se muestran años que cierran después del corte consultado.
            filas: serieCosto('anio', credito.id)
              .filter((f) => corte !== null && f.corteCierre <= corte)
              .map((f) => ({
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
      </Tile>

      <Tile id="seccion-disposiciones" tabIndex={-1} padding="none" title="Disposiciones" icon="account_tree" subtitle="Selecciona una disposición con datos para ver su historial de pagos">
        <div className="px-6 max-sm:px-4">
          {registro.archivo && (
            <div className="pb-4">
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
          caption="Disposiciones del crédito"
          columns={columnasDisp}
          rows={registro.filas}
          rowKey={(f) => `${f.numero}-${f.enArchivo}`}
          rowLabel="ver pagos de la disposición"
          rowClickable={(f) => f.disposicion !== null}
          onRowClick={(f) => f.disposicion && navigate(`/deuda/${credito.id}/${f.disposicion.id}`)}
        />
      </Tile>

      <Tile
        id="seccion-documentos"
        tabIndex={-1}
        title="Documentos del expediente"
        icon="description"
        subtitle={`Vinculados a ${credito.nombre} · ${documentos.filter((d) => d.estado === 'pendiente').length} pendientes de información; sin ligas inventadas`}
      >
        <div className="space-y-5">
          {GRUPOS_DOCUMENTO.map((g) => {
            const delGrupo = documentos.filter((d) => d.grupo === g)
            if (delGrupo.length === 0) return null
            return (
              <section key={g}>
                <Text variant="title-small" color="on-surface-variant" as="h3" className="mb-1">
                  {g}
                </Text>
                <ul className="divide-y divide-outline-variant">
                  {delGrupo.map((d) => (
                    <DocumentoFila key={d.id} d={d} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      </Tile>
      </BentoGrid>

      <SimulatedDataNotice />
    </div>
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

/** Cada crédito empieza con Identificación; el resto se despliega dentro de la misma tarjeta. */
function ExpedienteCredito({ campos, pendientes }: { campos: CampoExpediente[]; pendientes: number }) {
  const [expandido, setExpandido] = useState(false)
  const contenidoId = useId()
  return (
    <Tile
      id="seccion-expediente"
      tabIndex={-1}
      title="Expediente del crédito"
      icon="folder_open"
      subtitle={`${campos.length} campos · ${pendientes} pendientes de información · cada dato indica su origen`}
    >
      <SeccionCampos seccion={SECCIONES[0]} campos={campos} />
      <div id={contenidoId} hidden={!expandido} className="space-y-6 print:!block">
        {SECCIONES.slice(1).map((seccion) => (
          <SeccionCampos key={seccion} seccion={seccion} campos={campos} />
        ))}
      </div>
      <div className="ds-no-print flex justify-center">
        <Button
          variant="tonal"
          size="small"
          trailingIcon={expandido ? 'expand_less' : 'expand_more'}
          aria-expanded={expandido}
          aria-controls={contenidoId}
          onClick={() => setExpandido((actual) => !actual)}
        >
          {expandido ? 'Ver menos' : 'Ver más'}
        </Button>
      </div>
    </Tile>
  )
}

function SeccionCampos({ seccion, campos }: { seccion: CampoExpediente['seccion']; campos: CampoExpediente[] }) {
  const tituloId = useId()
  return (
    <section aria-labelledby={tituloId}>
      <Text variant="title-small" color="on-surface-variant" as="h3" id={tituloId} className="mb-3 border-b border-outline-variant pb-2">
        {seccion}
      </Text>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
        {campos.filter((c) => c.seccion === seccion).map((c) => <CampoFila key={c.id} c={c} />)}
      </dl>
    </section>
  )
}

function CampoFila({ c }: { c: CampoExpediente }) {
  return (
    <div>
      <dt className="text-xs font-medium text-on-surface-variant">{c.etiqueta}</dt>
      <dd className="mt-0.5 text-on-surface">{c.valor === null ? <span className="italic text-on-surface-variant">{PENDIENTE}</span> : c.valor}</dd>
      <dd className="mt-0.5 text-[11px] leading-snug text-on-surface-variant">
        <span className="font-medium">{ETIQUETA_ORIGEN[c.origen]}</span> · {c.trazabilidad}
      </dd>
    </div>
  )
}

function DocumentoFila({ d }: { d: DocumentoExpediente }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3">
      <div className="flex min-w-0 items-start gap-3">
        <Icon name="description" size={20} className="mt-0.5 shrink-0 text-on-surface-variant" />
        <div className="min-w-0">
          <Text variant="title-small" as="div">
            {d.titulo}
          </Text>
          <Text variant="body-small" color="on-surface-variant" as="div">
            {d.descripcion}
          </Text>
          <div className="font-mono text-[11px] text-on-surface-variant">{d.id}</div>
        </div>
      </div>
      {d.estado === 'disponible-prototipo' && d.rutaInterna ? (
        <Button variant="outlined" size="small" href={d.rutaInterna} trailingIcon="arrow_forward">
          Abrir (demostración)
        </Button>
      ) : d.estado === 'referencia-origen' ? (
        <Tag label="Referencia de origen · fuera del prototipo" icon="link_off" />
      ) : (
        <Tag label={PENDIENTE} icon="pending" />
      )}
    </li>
  )
}
