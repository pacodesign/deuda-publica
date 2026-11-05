import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { BentoGrid, Button, Chip, Dialog, SegmentedButton, Tag, Text, TextField, Tile, useSnackbar } from '@ds/index'
import { repositorioSimulacion } from '@/data/simulacion/almacen'
import { eliminarCreditoDemo, esTemporal } from '@/data/simulacion/temporales'
import { LogoBanco } from '@/components/ui/LogoBanco'
import { columnasCreditosDeuda, type FilaCredito } from '@/components/deuda/columnasCreditos'
import { estadoConfiguracion } from '@/data/simulacion/operacion'
import { ETIQUETA_ESTADO_CONFIGURACION } from '@/data/simulacion/tipos'
import { Select } from '@/components/ui/Select'
import { DataTable, ordenATexto, ordenDesdeTexto, type Column } from '@/components/ui/Table'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { useAppState } from '@/context/AppStateContext'
import { CREDITOS, DISPONIBILIDAD, composicionAcreedorConCreditos, saldoCreditoEnCorte, estatusCreditoEnCorte, totalSaldoEnCorte } from '@/data'
import { recordarConsultaDeuda } from '@/navegacion/contexto'
import { formatCurrency } from '@/utils/format'
import { monthLabel } from '@/utils/dates'
import { resolverPeriodo } from '@/utils/periodos'

const TODOS = 'Todos'
type Vista = 'bancos' | 'creditos'

/** Filtros del explorador. Todos viven en la URL para enlazarlos, conservarlos al volver y recordarlos. */
const FILTROS = [
  { clave: 'banco', etiqueta: 'Banco' },
  { clave: 'tipo', etiqueta: 'Tipo de deuda' },
  { clave: 'estatus', etiqueta: 'Estatus' },
  // Año en que se contrató el crédito: NO es el periodo de consulta (ese es el corte compartido).
  { clave: 'anio', etiqueta: 'Año de contratación' },
] as const

const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

/**
 * Explorador de deuda: deuda total → banco → crédito. Saldo, estatus y tasa se leen al cierre del
 * periodo compartido (mismo corte que Inicio y el expediente). Vista resumen por banco o tabla de créditos.
 */
export default function ExploradorDeuda() {
  const navigate = useNavigate()
  const { search } = useLocation()
  const { periodo } = useAppState()
  const [params, setParams] = useSearchParams()
  const resuelto = useMemo(() => resolverPeriodo(periodo, DISPONIBILIDAD), [periodo])
  const corte = resuelto.corteSaldo

  // Recuerda la búsqueda para que las migas y "volver" regresen aquí sin reconstruirla.
  useEffect(() => recordarConsultaDeuda(search), [search])

  const actualizar = (cambios: Record<string, string | null>, historial = false) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(cambios)) {
          if (v === null || v === '' || v === TODOS) next.delete(k)
          else next.set(k, v)
        }
        return next
      },
      { replace: !historial },
    )

  const filtro = (clave: string) => params.get(clave) ?? TODOS
  const banco = filtro('banco')
  const tipo = filtro('tipo')
  const estatus = filtro('estatus')
  const anio = filtro('anio')
  const busqueda = params.get('q') ?? ''
  // Sin vista explícita se muestran los créditos; el resumen por banco se elige con ?vista=bancos.
  const vista: Vista = params.get('vista') === 'bancos' ? 'bancos' : 'creditos'
  const ordenCreditos = ordenDesdeTexto(params.get('orden')) ?? { columnId: 'saldo', direction: 'desc' as const }
  const ordenBancos = ordenDesdeTexto(params.get('ordenBancos')) ?? { columnId: 'saldo', direction: 'desc' as const }

  const bancos = useMemo(() => [TODOS, ...Array.from(new Set(CREDITOS.map((c) => c.acreedor))).sort()], [])
  const tipos = useMemo(() => [TODOS, ...Array.from(new Set(CREDITOS.map((c) => c.categoria)))], [])
  const anios = useMemo(() => [TODOS, ...Array.from(new Set(CREDITOS.map((c) => c.fechaContratacion.slice(0, 4)))).sort()], [])

  const filas: FilaCredito[] = useMemo(
    () =>
      corte
        ? CREDITOS.map((credito) => ({ credito, saldo: saldoCreditoEnCorte(credito, corte), estatus: estatusCreditoEnCorte(credito, corte) }))
        : [],
    [corte],
  )

  const texto = busqueda.trim().toLowerCase()
  const filasFiltradas = filas.filter(
    ({ credito, estatus: est }) =>
      (!texto || credito.nombre.toLowerCase().includes(texto) || credito.acreedor.toLowerCase().includes(texto) || credito.srpu.toLowerCase().includes(texto)) &&
      (banco === TODOS || credito.acreedor === banco) &&
      (tipo === TODOS || credito.categoria === tipo) &&
      (estatus === TODOS || est === estatus) &&
      (anio === TODOS || credito.fechaContratacion.startsWith(anio)),
  )

  // Resumen por banco: misma composición que Inicio y Composición (no se recalcula aquí).
  const resumenBancos = useMemo(() => (corte ? composicionAcreedorConCreditos(corte) : []), [corte])
  const bancosVisibles = resumenBancos.filter((b) => tipo === TODOS || b.categoria === tipo)
  const totalDeuda = corte ? totalSaldoEnCorte(corte) : 0
  const saldoFiltrado = filasFiltradas.reduce((s, f) => s + f.saldo, 0)

  const activos = [
    ...FILTROS.filter((f) => filtro(f.clave) !== TODOS).map((f) => ({ clave: f.clave, texto: `${f.etiqueta}: ${filtro(f.clave)}` })),
    ...(busqueda ? [{ clave: 'q', texto: `Búsqueda: ${busqueda}` }] : []),
  ]

  const abrirBanco = (b: string) => actualizar({ banco: b, vista: 'creditos' }, true)

  const columnasCreditos = columnasCreditosDeuda({ corte, mostrarBanco: banco === TODOS })

  type FilaBanco = (typeof resumenBancos)[number]
  const columnasBancos: Column<FilaBanco>[] = [
    {
      key: 'banco',
      header: 'Banco',
      sortValue: (b) => b.acreedor,
      render: (b) => (
        <span className="flex items-center gap-2">
          <LogoBanco acreedor={b.acreedor} />
          {b.acreedor}
        </span>
      ),
    },
    { key: 'tipo', header: 'Tipo de banca', sortValue: (b) => b.categoria, render: (b) => b.categoria, hideBelow: 'medium' },
    { key: 'creditos', header: 'Créditos con saldo', align: 'right', sortValue: (b) => b.creditos.filter((c) => !c.liquidado).length, render: (b) => b.creditos.filter((c) => !c.liquidado).length },
    { key: 'saldo', header: corte ? `Saldo al cierre de ${mesMin(corte)}` : 'Saldo', align: 'right', sortValue: (b) => b.saldo, render: (b) => formatCurrency(b.saldo) },
    { key: 'porcentaje', header: '% de la deuda total', align: 'right', sortValue: (b) => b.porcentaje, render: (b) => `${b.porcentaje.toFixed(1)} %` },
  ]

  return (
    <div className="flex flex-col gap-6">
      <Tile as="section" aria-label="Periodo de consulta y filtros de la deuda">
        <PeriodoSelector mostrarComparacion={false} />
        <PeriodoEstadoNotice resuelto={resuelto} />
        {corte && (
          <div role="search" aria-label="Filtros de la deuda" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[220px] flex-1">
                <TextField
                  label="Buscar"
                  leadingIcon="search"
                  fullWidth
                  value={busqueda}
                  onChange={(e) => actualizar({ q: e.target.value, vista: e.target.value ? 'creditos' : params.get('vista') })}
                  placeholder="Crédito, banco o SRPU"
                />
              </div>
              <Select label="Banco" value={banco} onChange={(e) => actualizar({ banco: e.target.value })}>
                {bancos.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </Select>
              <Select label="Tipo de deuda" value={tipo} onChange={(e) => actualizar({ tipo: e.target.value })}>
                {tipos.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
              <Select label="Estatus al cierre" value={estatus} onChange={(e) => actualizar({ estatus: e.target.value })}>
                {[TODOS, 'Vigente', 'Próximo a vencer', 'Liquidado'].map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </Select>
              <Select label="Año de contratación" value={anio} onChange={(e) => actualizar({ anio: e.target.value })}>
                {anios.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </div>
            {activos.length > 0 && (
              <div className="flex flex-wrap items-center gap-2" aria-label="Filtros activos">
                {activos.map((a) => (
                  <Chip key={a.clave} variant="input" label={a.texto} onRemove={() => actualizar({ [a.clave]: null })} />
                ))}
                <Button variant="text" size="small" icon="filter_alt_off" onClick={() => actualizar(Object.fromEntries([...FILTROS.map((f) => [f.clave, null]), ['q', null]]))}>
                  Limpiar filtros
                </Button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedButton
                aria-label="Vista"
                options={[
                  { value: 'bancos', label: 'Resumen por banco', icon: 'account_balance' },
                  { value: 'creditos', label: 'Créditos', icon: 'request_quote' },
                ]}
                value={vista}
                onChange={(v) => actualizar({ vista: v }, true)}
              />
              <Text variant="body-medium" color="on-surface-variant" aria-live="polite">
                {vista === 'creditos'
                  ? `${filasFiltradas.length} de ${filas.length} créditos · ${formatCurrency(saldoFiltrado)} (${totalDeuda ? ((saldoFiltrado / totalDeuda) * 100).toFixed(1) : '0.0'} % de la deuda total al cierre de ${mesMin(corte)})`
                  : `${bancosVisibles.filter((b) => b.saldo > 0).length} bancos con saldo · deuda total ${formatCurrency(totalDeuda)} al cierre de ${mesMin(corte)}`}
              </Text>
            </div>
          </div>
        )}
      </Tile>

      {!corte ? (
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
      ) : (
        <BentoGrid>
          {vista === 'bancos' ? (
            <Tile
              padding="none"
              title="Resumen por banco"
              icon="account_balance"
              subtitle={`Selecciona un banco para ver sus créditos${tipo !== TODOS ? ` · filtrado por ${tipo.toLowerCase()}` : ''}. Búsqueda, estatus y año de contratación aplican a la vista de créditos.`}
            >
              <DataTable
                caption="Resumen por banco"
                columns={columnasBancos}
                rows={bancosVisibles}
                rowKey={(b) => b.acreedor}
                rowLabel="ver créditos del banco"
                activeRowKey={banco !== TODOS ? banco : undefined}
                onRowClick={(b) => abrirBanco(b.acreedor)}
                orden={ordenBancos}
                onOrdenChange={(o) => actualizar({ ordenBancos: ordenATexto(o) })}
              />
            </Tile>
          ) : (
            <Tile
              padding="none"
              title={banco !== TODOS ? `Créditos de ${banco}` : 'Créditos'}
              icon="request_quote"
              subtitle={`Saldo, tasa y estatus al cierre de ${mesMin(corte)} · selecciona un crédito para abrir su expediente; disposiciones: con datos de las registradas en el archivo fuente`}
              actions={
                banco !== TODOS ? (
                  <Button variant="text" size="small" icon="arrow_upward" onClick={() => actualizar({ banco: null, vista: 'bancos' }, true)}>
                    Todos los bancos
                  </Button>
                ) : undefined
              }
            >
              <DataTable
                caption="Créditos"
                columns={columnasCreditos}
                rows={filasFiltradas}
                rowKey={(r) => r.credito.id}
                rowLabel="abrir expediente del crédito"
                onRowClick={(r) => navigate(`/deuda/${r.credito.id}`)}
                orden={ordenCreditos}
                onOrdenChange={(o) => actualizar({ orden: ordenATexto(o) })}
              />
            </Tile>
          )}
        </BentoGrid>
      )}

      <CreditosDemo />

      <SimulatedDataNotice />
    </div>
  )
}

/**
 * Créditos DEMO de la simulación operativa (IT07): universo aislado. No entran en los totales, filtros ni
 * saldos del explorador; se listan aparte con su marca DEMO.
 */
function CreditosDemo() {
  const navigate = useNavigate()
  const [, setTick] = useState(0)
  const [porEliminar, setPorEliminar] = useState<{ id: string; nombre: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const avisar = useSnackbar()
  const estado = repositorioSimulacion().estado()
  // Los créditos temporales del alta guiada no se listan: viven solo en su pestaña.
  const creditos = estado.creditos.filter((c) => !esTemporal(c.id))
  return (
    <Tile
      as="section"
      id="creditos-demo"
      aria-labelledby="titulo-creditos-demo"
      title={<span id="titulo-creditos-demo">Créditos DEMO · simulación operativa</span>}
      icon="science"
      subtitle="Financiamientos hipotéticos de este navegador para practicar la operación mensual completa. No se suman a la deuda ni a los reportes institucionales. Los que se dan de alta con el asistente son temporales y no aparecen aquí."
      actions={
        <Button variant="filled" size="small" icon="add" href="/deuda/demo/nuevo">
          Nuevo crédito DEMO
        </Button>
      }
    >
      {creditos.length === 0 ? (
        <Text variant="body-small" color="on-surface-variant">
          Aún no hay créditos DEMO. Crea uno para configurar su contrato, calendario y TIIE simuladas, y operarlo mes a mes sin hojas de cálculo.
        </Text>
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {creditos.map((c) => {
            const ec = estadoConfiguracion(estado, c.id)
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div className="flex min-w-0 flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    <Tag label="DEMO" icon="science" tone="warning" />
                    <span className="font-medium">{c.nombre}</span>
                  </span>
                  <Text variant="body-small" color="on-surface-variant">
                    {c.id} · {c.acreedor} · {ETIQUETA_ESTADO_CONFIGURACION[ec]}
                  </Text>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button variant="text" size="small" icon="folder_open" onClick={() => navigate(`/deuda/demo/${encodeURIComponent(c.id)}`)} aria-label={`Abrir expediente DEMO de ${c.nombre}`}>
                    Abrir expediente
                  </Button>
                  <Button variant="text" size="small" icon="delete" onClick={() => { setError(null); setPorEliminar({ id: c.id, nombre: c.nombre }) }} aria-label={`Eliminar ${c.nombre}`} disabled={!!estado.bloqueado}>
                    Eliminar
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <Dialog
        open={!!porEliminar}
        onClose={() => setPorEliminar(null)}
        icon="delete"
        headline="¿Eliminar este crédito DEMO?"
        actions={
          <>
            <Button variant="text" onClick={() => setPorEliminar(null)}>
              Cancelar
            </Button>
            <Button
              variant="filled"
              icon="delete"
              onClick={() => {
                if (!porEliminar) return
                const r = eliminarCreditoDemo(porEliminar.id)
                if (r) return setError(r)
                avisar(`${porEliminar.id} eliminado con su contrato, solicitudes, aplicaciones y cálculos de simulación.`)
                setPorEliminar(null)
                setTick((t) => t + 1)
              }}
            >
              Eliminar
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-2">
          <Text variant="body-medium">
            Se eliminará <strong>{porEliminar?.nombre}</strong> ({porEliminar?.id}) de este navegador junto con su contrato, borrador, solicitudes bancarias simuladas, aplicaciones,
            documentos y cálculos guardados de la simulación. Las TIIE simuladas se conservan porque las comparten otros créditos DEMO. No se puede deshacer.
          </Text>
          {error && (
            <Text variant="body-small" role="alert" className="text-error">
              {error}
            </Text>
          )}
        </div>
      </Dialog>
    </Tile>
  )
}
