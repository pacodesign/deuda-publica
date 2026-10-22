import { useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { DataTable, type Column } from '@/components/ui/Table'
import { EmptyState, LoadingState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { ResultBarChart } from '@/components/charts/ResultBarChart'
import { useAppState } from '@/context/AppStateContext'
import {
  agrupacionesPermitidas,
  ejecutarConsulta,
  ESCENARIOS_RAPIDOS,
  type ConsultaParams,
  type TipoConsulta,
  type Mostrar,
  type AgruparPor,
  type ResultadoConsulta,
  type FilaResultado,
} from '@/data'
import { formatCurrency } from '@/utils/format'
import { monthLabel } from '@/utils/dates'
import type { Periodo } from '@/utils/periodos'

const DEFAULT_PARAMS: ConsultaParams = {
  tipo: 'Pagos',
  mostrar: 'Capital + intereses',
  agruparPor: 'Banco',
}

export default function ConsultaPersonalizada() {
  const [params, setParams] = useState<ConsultaParams>(DEFAULT_PARAMS)
  const [resultado, setResultado] = useState<ResultadoConsulta | null>(null)
  const [cargando, setCargando] = useState(false)
  const { periodo, setPeriodo } = useAppState()

  function correr(p: ConsultaParams, per: Periodo) {
    setCargando(true)
    setResultado(null)
    window.setTimeout(() => {
      setResultado(ejecutarConsulta(p, per))
      setCargando(false)
    }, 300)
  }

  const mostrarDeshabilitado = params.tipo !== 'Pagos'

  const columnas: Column<FilaResultado>[] = [
    { key: 'clave', header: params.agruparPor, render: (f) => f.clave },
    { key: 'valor', header: resultado?.etiquetaValor ?? 'Valor', align: 'right', render: (f) => formatCurrency(f.valor) },
  ]

  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-xs text-ink-500">
        Genera consultas sobre pagos, saldos, intereses y amortizaciones sin reconstruir la información en Excel.
      </p>

      <Card>
        <CardHeader title="Generador de consultas" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label="Quiero consultar"
            value={params.tipo}
            onChange={(e) => {
              const tipo = e.target.value as TipoConsulta
              setParams((p) => ({
                ...p,
                tipo,
                agruparPor: agrupacionesPermitidas(tipo).includes(p.agruparPor) ? p.agruparPor : 'Banco',
              }))
            }}
          >
            {(['Pagos', 'Saldos', 'Intereses', 'Amortizaciones'] as TipoConsulta[]).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>

          <Select
            label="Mostrar"
            value={params.mostrar}
            disabled={mostrarDeshabilitado}
            onChange={(e) => setParams((p) => ({ ...p, mostrar: e.target.value as Mostrar }))}
          >
            {(['Capital', 'Intereses', 'Capital + intereses'] as Mostrar[]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>

          <Select
            label="Agrupar por"
            value={params.agruparPor}
            onChange={(e) => setParams((p) => ({ ...p, agruparPor: e.target.value as AgruparPor }))}
          >
            {agrupacionesPermitidas(params.tipo).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-4 border-t border-ink-100 pt-4">
          <PeriodoSelector mostrarComparacion={false} />
        </div>

        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={() => correr(params, periodo)}
            className="rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Consultar
          </button>
          <span className="text-xs text-ink-400">
            {params.tipo === 'Saldos' ? 'Saldo al último cierre del periodo' : 'Suma de pagos del periodo'}
          </span>
        </div>
      </Card>

      <Card>
        <CardHeader title="Escenarios rápidos" subtitle="Preguntas frecuentes del área" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ESCENARIOS_RAPIDOS.map((esc) => (
            <button
              key={esc.id}
              onClick={() => {
                setParams(esc.params)
                setPeriodo(esc.periodo)
                correr(esc.params, esc.periodo)
              }}
              className="rounded-md border border-ink-200 px-4 py-3 text-left text-sm transition-colors hover:border-brand-300 hover:bg-brand-50/60"
            >
              <div className="font-medium text-ink-800">{esc.nombre}</div>
              <div className="mt-0.5 text-xs text-ink-500">{esc.descripcion}</div>
            </button>
          ))}
        </div>
      </Card>

      {cargando && <LoadingState label="Ejecutando consulta…" />}

      {!cargando && resultado && (
        <Card>
          <CardHeader
            title="Resultado"
            subtitle={`${resultado.resuelto.etiqueta} · agrupado por ${params.agruparPor.toLowerCase()}${
              resultado.resuelto.corteSaldo && params.tipo === 'Saldos'
                ? ` · saldo al cierre de ${monthLabel(resultado.resuelto.corteSaldo).toLowerCase()}`
                : ''
            }`}
          />
          <div className="mb-4">
            <PeriodoEstadoNotice resuelto={resultado.resuelto} />
          </div>
          <div className="mb-5 rounded-md bg-brand-50 px-4 py-3">
            <div className="text-[11px] font-medium uppercase tracking-wide text-brand-700">
              Total — {resultado.etiquetaValor}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-brand-900">
              {formatCurrency(resultado.total)}
            </div>
          </div>

          {resultado.filas.length === 0 ? (
            <EmptyState title="Sin resultados" description="No hay movimientos para los parámetros seleccionados." />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <ResultBarChart data={resultado.filas} />
              <DataTable columns={columnas} rows={resultado.filas} rowKey={(f) => f.clave} />
            </div>
          )}
        </Card>
      )}

      {!cargando && !resultado && (
        <EmptyState
          title="Aún no has ejecutado ninguna consulta"
          description="Configura los parámetros o elige un escenario rápido para ver resultados."
        />
      )}

      <SimulatedDataNotice />
    </div>
  )
}
