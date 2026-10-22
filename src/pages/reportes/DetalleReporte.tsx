import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { LoadingState, EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { IconArrowLeft } from '@/components/icons'
import {
  REPORTES,
  CORTES,
  CORTE_ACTUAL,
  FIRMANTES_PREDETERMINADOS,
  generarFormato01,
  generarFormato02,
} from '@/data'
import { trimestresEnRango } from '@/utils/dates'
import { formatCurrency } from '@/utils/format'

interface PeriodoOption {
  key: string
  label: string
  inicio: string
  fin: string
}

export default function DetalleReporte() {
  const { reporteId } = useParams()
  const navigate = useNavigate()
  const reporte = REPORTES.find((r) => r.id === reporteId)

  const periodoOptions: PeriodoOption[] = useMemo(() => {
    if (!reporte) return []
    if (reporte.periodicidad === 'Trimestral') {
      return trimestresEnRango(CORTES[0].id, CORTE_ACTUAL)
    }
    return CORTES.map((c) => ({ key: c.id, label: c.label, inicio: c.id, fin: c.id }))
  }, [reporte])

  const [periodoKey, setPeriodoKey] = useState(periodoOptions[periodoOptions.length - 1]?.key ?? '')
  const [corteKey, setCorteKey] = useState(periodoOptions[periodoOptions.length - 1]?.fin ?? CORTE_ACTUAL)
  const [firmantesActivos, setFirmantesActivos] = useState<Set<string>>(new Set(FIRMANTES_PREDETERMINADOS))
  const [cargando, setCargando] = useState(false)
  const [vistaPrevia, setVistaPrevia] = useState(false)

  if (!reporte) {
    return <EmptyState title="Reporte no encontrado" description="El reporte solicitado no existe en el catálogo." />
  }

  const periodoActual = periodoOptions.find((p) => p.key === periodoKey) ?? periodoOptions[0]

  function generar() {
    setCargando(true)
    setVistaPrevia(false)
    window.setTimeout(() => {
      setCargando(false)
      setVistaPrevia(true)
    }, 500)
  }

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/reportes')}
        className="flex items-center gap-1.5 text-xs font-medium text-ink-500 hover:text-ink-800"
      >
        <IconArrowLeft width={14} height={14} />
        Volver al catálogo de reportes
      </button>

      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{reporte.formato}</p>
        <h2 className="text-xl font-semibold text-ink-900">{reporte.nombre}</h2>
      </div>

      <Card>
        <CardHeader title="Parámetros del reporte" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select
            label="Periodo"
            value={periodoKey}
            onChange={(e) => {
              setPeriodoKey(e.target.value)
              const opt = periodoOptions.find((p) => p.key === e.target.value)
              if (opt) setCorteKey(opt.fin)
              setVistaPrevia(false)
            }}
          >
            {periodoOptions.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </Select>

          <Select
            label="Fecha de corte"
            value={corteKey}
            onChange={(e) => {
              setCorteKey(e.target.value)
              setVistaPrevia(false)
            }}
          >
            {CORTES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>

          <div>
            <span className="text-xs font-medium text-ink-600">Firmantes</span>
            <div className="mt-1.5 space-y-1.5">
              {FIRMANTES_PREDETERMINADOS.map((f) => (
                <label key={f} className="flex items-center gap-2 text-xs text-ink-700">
                  <input
                    type="checkbox"
                    checked={firmantesActivos.has(f)}
                    onChange={(e) => {
                      setFirmantesActivos((prev) => {
                        const next = new Set(prev)
                        if (e.target.checked) next.add(f)
                        else next.delete(f)
                        return next
                      })
                    }}
                    className="h-3.5 w-3.5 rounded border-ink-300 text-brand-700"
                  />
                  {f}
                </label>
              ))}
            </div>
          </div>
        </div>

        <button
          onClick={generar}
          className="mt-5 rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Generar vista previa
        </button>
      </Card>

      {cargando && <LoadingState label="Generando vista previa…" />}

      {!cargando && vistaPrevia && periodoActual && (
        <ReportePreview
          reporteId={reporte.id}
          periodo={periodoActual}
          corteKey={corteKey}
          firmantes={Array.from(firmantesActivos)}
        />
      )}

      <SimulatedDataNotice />
    </div>
  )
}

function ReportePreview({
  reporteId,
  periodo,
  corteKey,
  firmantes,
}: {
  reporteId: string
  periodo: PeriodoOption
  corteKey: string
  firmantes: string[]
}) {
  const corteLabel = CORTES.find((c) => c.id === corteKey)?.label ?? corteKey

  return (
    <Card>
      <div className="mb-5 flex items-start justify-between border-b border-ink-100 pb-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-ink-400">Vista previa · No exportable en esta versión</p>
          <h3 className="mt-0.5 text-base font-semibold text-ink-900">
            {reporteId === 'formato-02' ? 'Disciplina Financiera — Formato 02' : 'Registro de deuda — Formato 01'}
          </h3>
        </div>
        <div className="text-right text-xs text-ink-500">
          <div>Periodo: {periodo.label}</div>
          <div>Corte: {corteLabel}</div>
        </div>
      </div>

      {reporteId === 'formato-02' ? (
        <Formato02View periodo={periodo} corteKey={corteKey} />
      ) : (
        <Formato01View periodo={periodo} corteKey={corteKey} />
      )}

      <div className="mt-8 border-t border-ink-100 pt-5">
        <p className="mb-4 text-[11px] font-medium uppercase tracking-wide text-ink-400">Firmantes</p>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {firmantes.length === 0 && <span className="text-xs text-ink-400">Sin firmantes seleccionados.</span>}
          {firmantes.map((f) => (
            <div key={f} className="text-center">
              <div className="h-10 border-b border-ink-300" />
              <div className="mt-1.5 text-xs text-ink-600">{f}</div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

function Formato02View({ periodo, corteKey }: { periodo: PeriodoOption; corteKey: string }) {
  const data = generarFormato02(corteKey, periodo.inicio, periodo.fin)
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryBlock label="Saldo total de la deuda" value={formatCurrency(data.saldoTotal)} />
        <SummaryBlock label="Servicio de la deuda del periodo" value={formatCurrency(data.servicioDeuda)} />
        <SummaryBlock label="Intereses pagados en el periodo" value={formatCurrency(data.interesesPeriodo)} />
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-ink-600">Composición del saldo por tipo de acreedor</p>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-ink-200 text-left text-[11px] uppercase tracking-wide text-ink-500">
              <th className="py-2">Tipo de acreedor</th>
              <th className="py-2 text-right">Saldo</th>
              <th className="py-2 text-right">% del total</th>
            </tr>
          </thead>
          <tbody>
            {data.porCategoria.map((c) => (
              <tr key={c.clave} className="border-b border-ink-100">
                <td className="py-2 text-ink-800">{c.clave}</td>
                <td className="py-2 text-right tabular-nums text-ink-800">{formatCurrency(c.saldo)}</td>
                <td className="py-2 text-right tabular-nums text-ink-500">{c.porcentaje.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Formato01View({ periodo, corteKey }: { periodo: PeriodoOption; corteKey: string }) {
  const data = generarFormato01(corteKey, periodo.inicio, periodo.fin)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-ink-200 text-left text-[11px] uppercase tracking-wide text-ink-500">
            <th className="py-2">Crédito</th>
            <th className="py-2">Acreedor</th>
            <th className="py-2 text-right">Monto contratado</th>
            <th className="py-2 text-right">Saldo al corte</th>
            <th className="py-2 text-right">Capital pagado en el periodo</th>
          </tr>
        </thead>
        <tbody>
          {data.filas.map((f) => (
            <tr key={f.creditoId} className="border-b border-ink-100">
              <td className="py-2 text-ink-800">{f.nombre}</td>
              <td className="py-2 text-ink-600">{f.acreedor}</td>
              <td className="py-2 text-right tabular-nums text-ink-800">{formatCurrency(f.montoContratado)}</td>
              <td className="py-2 text-right tabular-nums text-ink-800">{formatCurrency(f.saldoAlCorte)}</td>
              <td className="py-2 text-right tabular-nums text-ink-500">{formatCurrency(f.capitalPagadoPeriodo)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} className="py-2.5 text-right text-xs font-medium text-ink-500">
              Saldo total
            </td>
            <td className="py-2.5 text-right text-sm font-semibold tabular-nums text-ink-900">
              {formatCurrency(data.saldoTotal)}
            </td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function SummaryBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-ink-50 p-3.5">
      <div className="text-[11px] font-medium uppercase tracking-wide text-ink-500">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums text-ink-900">{value}</div>
    </div>
  )
}
