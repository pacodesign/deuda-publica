import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BentoGrid, Text, TextField, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { DataTable, type Column } from '@/components/ui/Table'
import { EstatusBadge } from '@/components/ui/Badge'
import { SimulatedDataNotice } from '@/components/ui/States'
import { CREDITOS, CORTE_ACTUAL, saldoCreditoEnCorte, estatusCreditoEnCorte, sobretasaVigente } from '@/data'
import { formatCurrency, formatDate, formatPercent } from '@/utils/format'
import type { Credito, EstatusCredito } from '@/types'

interface FilaCredito {
  credito: Credito
  saldo: number
  estatus: EstatusCredito
}

const TODOS = 'Todos'

export default function ExploradorDeuda() {
  const navigate = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  // Los filtros viven en la URL (?banco=, ?tipo=, ?estatus=, ?anio=) para enlazar desde
  // tarjetas, gráficas y migas de pan (banco → crédito → disposición) y conservarlos al volver.
  const [params, setParams] = useSearchParams()
  const filtro = (clave: string) => params.get(clave) ?? TODOS
  const fijarFiltro = (clave: string) => (valor: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (valor === TODOS) next.delete(clave)
        else next.set(clave, valor)
        return next
      },
      { replace: true },
    )
  const banco = filtro('banco')
  const tipo = filtro('tipo')
  const estatus = filtro('estatus')
  const periodo = filtro('anio')
  const setBanco = fijarFiltro('banco')
  const setTipo = fijarFiltro('tipo')
  const setEstatus = fijarFiltro('estatus')
  const setPeriodo = fijarFiltro('anio')

  const bancos = useMemo(() => [TODOS, ...Array.from(new Set(CREDITOS.map((c) => c.acreedor))).sort()], [])
  const tipos = useMemo(() => [TODOS, ...Array.from(new Set(CREDITOS.map((c) => c.categoria)))], [])
  const periodos = useMemo(
    () => [TODOS, ...Array.from(new Set(CREDITOS.map((c) => c.fechaContratacion.slice(0, 4)))).sort()],
    [],
  )

  const filas: FilaCredito[] = useMemo(
    () =>
      CREDITOS.map((credito) => ({
        credito,
        saldo: saldoCreditoEnCorte(credito, CORTE_ACTUAL),
        estatus: estatusCreditoEnCorte(credito, CORTE_ACTUAL),
      })),
    [],
  )

  const filasFiltradas = filas.filter(({ credito, estatus: est }) => {
    const texto = busqueda.trim().toLowerCase()
    const coincideTexto =
      !texto ||
      credito.nombre.toLowerCase().includes(texto) ||
      credito.acreedor.toLowerCase().includes(texto) ||
      credito.srpu.toLowerCase().includes(texto)
    const coincideBanco = banco === TODOS || credito.acreedor === banco
    const coincideTipo = tipo === TODOS || credito.categoria === tipo
    const coincideEstatus = estatus === TODOS || est === estatus
    const coincidePeriodo = periodo === TODOS || credito.fechaContratacion.startsWith(periodo)
    return coincideTexto && coincideBanco && coincideTipo && coincideEstatus && coincidePeriodo
  })

  const columnas: Column<FilaCredito>[] = [
    {
      key: 'credito',
      header: 'Crédito',
      render: (r) => (
        <span className="flex flex-col">
          <span>{r.credito.nombre}</span>
          <span className="text-xs font-normal text-on-surface-variant">{r.credito.srpu}</span>
        </span>
      ),
    },
    { key: 'banco', header: 'Banco', render: (r) => r.credito.acreedor },
    { key: 'tipo', header: 'Tipo', render: (r) => r.credito.categoria, hideBelow: 'expanded' },
    {
      key: 'monto',
      header: 'Monto contratado',
      align: 'right',
      hideBelow: 'expanded',
      render: (r) => formatCurrency(r.credito.montoContratado),
    },
    { key: 'saldo', header: 'Saldo actual', align: 'right', render: (r) => formatCurrency(r.saldo) },
    {
      key: 'tasa',
      header: 'Tasa vigente',
      hideBelow: 'medium',
      render: (r) => `${r.credito.tasaReferenciaNombre} + ${formatPercent(sobretasaVigente(r.credito.historialSobretasa, CORTE_ACTUAL), 2)}`,
    },
    { key: 'vencimiento', header: 'Vencimiento', render: (r) => formatDate(r.credito.fechaVencimiento), hideBelow: 'medium' },
    { key: 'estatus', header: 'Estatus', render: (r) => <EstatusBadge estatus={r.estatus} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <BentoGrid>
      <Tile variant="tonal" padding="dense" role="search" aria-label="Filtros">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <TextField
              label="Buscar"
              leadingIcon="search"
              fullWidth
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Crédito, banco o SRPU"
            />
          </div>
          <div>
            <Select label="Periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
              {periodos.map((p) => (
                <option key={p} value={p}>
                  {p === TODOS ? 'Todos' : p}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Select label="Banco" value={banco} onChange={(e) => setBanco(e.target.value)}>
              {bancos.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Select label="Tipo de deuda" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {tipos.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Select label="Estatus" value={estatus} onChange={(e) => setEstatus(e.target.value)}>
              {[TODOS, 'Vigente', 'Próximo a vencer', 'Liquidado'].map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Tile>

      <Tile padding="none" title="Créditos" icon="account_balance" subtitle={`${filasFiltradas.length} de ${filas.length} créditos · saldo al corte actual`}>
        <DataTable
          caption="Créditos"
          columns={columnas}
          rows={filasFiltradas}
          rowKey={(r) => r.credito.id}
          rowLabel="ver detalle del crédito"
          onRowClick={(r) => navigate(`/deuda/${r.credito.id}`)}
        />
      </Tile>
      </BentoGrid>

      <SimulatedDataNotice />
    </div>
  )
}
