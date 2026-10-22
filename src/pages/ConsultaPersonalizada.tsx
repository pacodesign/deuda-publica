import { useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { DataTable, type Column } from '@/components/ui/Table'
import { EmptyState, LoadingState, SimulatedDataNotice } from '@/components/ui/States'
import { ResultBarChart } from '@/components/charts/ResultBarChart'
import {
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

const ANIOS = [2024, 2025, 2026]

const DEFAULT_PARAMS: ConsultaParams = {
  tipo: 'Pagos',
  mostrar: 'Capital + intereses',
  anioInicio: 2024,
  anioFin: 2026,
  agruparPor: 'Banco',
}

export default function ConsultaPersonalizada() {
  const [params, setParams] = useState<ConsultaParams>(DEFAULT_PARAMS)
  const [resultado, setResultado] = useState<ResultadoConsulta | null>(null)
  const [cargando, setCargando] = useState(false)

  function correr(p: ConsultaParams) {
    setCargando(true)
    setResultado(null)
    window.setTimeout(() => {
      setResultado(ejecutarConsulta(p))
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label="Quiero consultar"
            value={params.tipo}
            onChange={(e) => setParams((p) => ({ ...p, tipo: e.target.value as TipoConsulta }))}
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
            {(['Capital', 'Intereses', 'Capital + intereses', 'Saldo'] as Mostrar[]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-2">
            <Select
              label="Periodo — de"
              value={params.anioInicio}
              onChange={(e) => setParams((p) => ({ ...p, anioInicio: Number(e.target.value) }))}
            >
              {ANIOS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
            <Select
              label="a"
              value={params.anioFin}
              onChange={(e) => setParams((p) => ({ ...p, anioFin: Number(e.target.value) }))}
            >
              {ANIOS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </Select>
          </div>

          <Select
            label="Agrupar por"
            value={params.agruparPor}
            onChange={(e) => setParams((p) => ({ ...p, agruparPor: e.target.value as AgruparPor }))}
          >
            {(['Banco', 'Crédito', 'Tipo de deuda', 'Año', 'Mes'] as AgruparPor[])
              .filter((o) => params.tipo !== 'Saldos' || (o !== 'Año' && o !== 'Mes'))
              .map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
          </Select>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={() => correr(params)}
            className="rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            Consultar
          </button>
          <span className="text-xs text-ink-400">Datos {params.anioInicio}–{params.anioFin}</span>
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
                correr(esc.params)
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
          <CardHeader title="Resultado" subtitle={`Agrupado por ${params.agruparPor.toLowerCase()}`} />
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
