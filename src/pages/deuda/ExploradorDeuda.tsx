import { useEffect, useMemo } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { BentoGrid, Button, Chip, SegmentedButton, Text, TextField, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { DataTable, ordenATexto, ordenDesdeTexto, type Column } from '@/components/ui/Table'
import { EstatusBadge } from '@/components/ui/Badge'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { useAppState } from '@/context/AppStateContext'
import { CREDITOS, DISPONIBILIDAD, composicionAcreedorConCreditos, disposicionesConRegistro, saldoCreditoEnCorte, estatusCreditoEnCorte, sobretasaVigente, totalSaldoEnCorte } from '@/data'
import { recordarConsultaDeuda } from '@/navegacion/contexto'
import { formatCurrency, formatDate, formatMillones, formatPercent } from '@/utils/format'
import { monthLabel } from '@/utils/dates'
import { resolverPeriodo } from '@/utils/periodos'
import type { Credito, EstatusCredito } from '@/types'

interface FilaCredito {
  credito: Credito
  saldo: number
  estatus: EstatusCredito
}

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
  // Sin vista explícita: con un banco elegido se muestran sus créditos; si no, el resumen por banco.
  const vista: Vista = (params.get('vista') as Vista) ?? (banco !== TODOS || busqueda ? 'creditos' : 'bancos')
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

  const columnasCreditos: Column<FilaCredito>[] = [
    {
      key: 'credito',
      header: 'Crédito',
      sortValue: (r) => r.credito.nombre,
      render: (r) => (
        <span className="flex max-w-[10.5rem] flex-col whitespace-normal">
          <span>{r.credito.nombre}</span>
          <span className="text-xs font-normal text-on-surface-variant">
            {r.credito.srpu}
          </span>
        </span>
      ),
    },
    // Con un banco elegido, la columna Banco es redundante (ya está en el título y en los filtros).
    ...(banco === TODOS
      ? [
          {
            key: 'banco',
            header: 'Banco',
            sortValue: (r: FilaCredito) => r.credito.acreedor,
            render: (r: FilaCredito) => (
              <span className="flex flex-col">
                <span>{r.credito.acreedor}</span>
                <span className="text-xs text-on-surface-variant">{r.credito.categoria}</span>
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'saldo',
      header: 'Saldo al cierre',
      align: 'right',
      sortValue: (r) => r.saldo,
      render: (r) => (
        <span className="flex flex-col items-end">
          <span>{formatCurrency(r.saldo)}</span>
          <span className="text-xs text-on-surface-variant">de {formatMillones(r.credito.montoContratado)} contratados</span>
        </span>
      ),
    },
    {
      key: 'tasa',
      header: 'Tasa al cierre',
      hideBelow: 'medium',
      sortValue: (r) => (corte ? sobretasaVigente(r.credito.historialSobretasa, corte) : 0),
      render: (r) => `${r.credito.tasaReferenciaNombre} + ${formatPercent(corte ? sobretasaVigente(r.credito.historialSobretasa, corte) : 0, 2)}`,
    },
    {
      key: 'vencimiento',
      header: 'Vencimiento',
      hideBelow: 'medium',
      sortValue: (r) => r.credito.fechaVencimiento,
      render: (r) => (
        <span className="flex flex-col">
          <span>{formatDate(r.credito.fechaVencimiento)}</span>
          <span className="text-xs text-on-surface-variant">contratado {r.credito.fechaContratacion.slice(0, 4)}</span>
        </span>
      ),
    },
    { key: 'estatus', header: 'Estatus', sortValue: (r) => r.estatus, render: (r) => <EstatusBadge estatus={r.estatus} /> },
    {
      key: 'disposiciones',
      header: 'Disposiciones',
      align: 'right',
      render: (r) => {
        // Registradas en el archivo fuente vs con importes en el prototipo (no se inventan las faltantes).
        const registradas = disposicionesConRegistro(r.credito).filas.length
        const conDatos = r.credito.disposiciones.length
        return (
          <Button variant="text" size="small" href={`/deuda/${r.credito.id}?seccion=disposiciones`}>
            {conDatos === registradas ? `${conDatos}` : `${conDatos} de ${registradas}`}
            <span className="ds-visually-hidden"> disposiciones de {r.credito.nombre}</span>
          </Button>
        )
      },
    },
  ]

  type FilaBanco = (typeof resumenBancos)[number]
  const columnasBancos: Column<FilaBanco>[] = [
    { key: 'banco', header: 'Banco', sortValue: (b) => b.acreedor, render: (b) => b.acreedor },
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

      <SimulatedDataNotice />
    </div>
  )
}
