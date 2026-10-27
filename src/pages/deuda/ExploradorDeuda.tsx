import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { DataTable, type Column } from '@/components/ui/Table'
import { EstatusBadge } from '@/components/ui/Badge'
import { SimulatedDataNotice } from '@/components/ui/States'
import { IconSearch } from '@/components/icons'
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
  const [banco, setBanco] = useState(TODOS)
  const [tipo, setTipo] = useState(TODOS)
  const [estatus, setEstatus] = useState(TODOS)
  const [periodo, setPeriodo] = useState(TODOS)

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
        <div>
          <div className="font-medium text-on-surface">{r.credito.nombre}</div>
          <div className="text-[11px] text-on-surface-variant">{r.credito.srpu}</div>
        </div>
      ),
    },
    { key: 'banco', header: 'Banco', render: (r) => r.credito.acreedor },
    { key: 'tipo', header: 'Tipo', render: (r) => r.credito.categoria },
    {
      key: 'monto',
      header: 'Monto contratado',
      align: 'right',
      render: (r) => formatCurrency(r.credito.montoContratado),
    },
    { key: 'saldo', header: 'Saldo actual', align: 'right', render: (r) => formatCurrency(r.saldo) },
    {
      key: 'tasa',
      header: 'Tasa vigente',
      render: (r) => `${r.credito.tasaReferenciaNombre} + ${formatPercent(sobretasaVigente(r.credito.historialSobretasa, CORTE_ACTUAL), 2)}`,
    },
    { key: 'vencimiento', header: 'Vencimiento', render: (r) => formatDate(r.credito.fechaVencimiento) },
    { key: 'estatus', header: 'Estatus', render: (r) => <EstatusBadge estatus={r.estatus} /> },
  ]

  return (
    <div className="space-y-4">
      <Card padded={false} className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-xs">
            <span className="font-medium text-on-surface-variant">Buscar</span>
            <span className="relative">
              <IconSearch width={15} height={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant" />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar crédito, banco, SRPU…"
                className="w-full rounded-md border border-outline-variant bg-tile py-2 pl-8 pr-3 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </span>
          </label>
          <div className="w-40">
            <Select label="Periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
              {periodos.map((p) => (
                <option key={p} value={p}>
                  {p === TODOS ? 'Todos' : p}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-40">
            <Select label="Banco" value={banco} onChange={(e) => setBanco(e.target.value)}>
              {bancos.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-48">
            <Select label="Tipo de deuda" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {tipos.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-40">
            <Select label="Estatus" value={estatus} onChange={(e) => setEstatus(e.target.value)}>
              {[TODOS, 'Vigente', 'Próximo a vencer', 'Liquidado'].map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      <Card padded={false}>
        <DataTable
          columns={columnas}
          rows={filasFiltradas}
          rowKey={(r) => r.credito.id}
          onRowClick={(r) => navigate(`/deuda/${r.credito.id}`)}
        />
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-xs text-on-surface-variant">
          {filasFiltradas.length} de {filas.length} créditos
        </p>
        <SimulatedDataNotice />
      </div>
    </div>
  )
}
