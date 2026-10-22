import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState, InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { IconArrowLeft } from '@/components/icons'
import { DocumentoImprimible, fechaGeneracionHoy } from '@/components/reportes/DocumentoImprimible'
import { AccionesReporte } from '@/components/reportes/AccionesReporte'
import { Formato02Vista } from '@/components/reportes/Formato02Vista'
import { formatearCelda } from '@/components/reportes/TablaBloqueVista'
import { useAppState } from '@/context/AppStateContext'
import { REPORTES, FIRMANTES_PREDETERMINADOS, DISPONIBILIDAD } from '@/data'
import { generarFormato02Institucional } from '@/data/reportes/formato02'
import { crearAlmacen } from '@/data/municipal'
import { consolidadoTrimestral } from '@/data/municipal/consolidado'
import { generarFormato01Institucional } from '@/data/reportes/formato01'
import { construirLibroFormato01, construirLibroFormato02, type MetadatosReporte } from '@/utils/excel'
import { nombreArchivo } from '@/utils/exportarGrafica'
import { monthLabel } from '@/utils/dates'
import { resolverPeriodo, type PeriodoResuelto } from '@/utils/periodos'

const FUENTE = 'Prototipo Deuda Pública SAFIN · archivos por acreedor (datos simulados)'
const ESTADO = 'BORRADOR · No validado por SAFIN · formato y firmas sujetos a autorización'

function advertencias(resuelto: PeriodoResuelto): string[] {
  return [
    'Cifras de demostración, no oficiales.',
    ...(resuelto.estado === 'parcial'
      ? [`Periodo parcial: sin corte para ${resuelto.mesesFaltantes.map((mk) => monthLabel(mk).toLowerCase()).join(', ')}; se usa el último cierre disponible.`]
      : []),
  ]
}

export default function DetalleReporte() {
  const { reporteId } = useParams()
  const navigate = useNavigate()
  const { periodo } = useAppState()
  const reporte = REPORTES.find((r) => r.id === reporteId)
  const [firmantes, setFirmantes] = useState<Set<string>>(new Set(FIRMANTES_PREDETERMINADOS))

  const f02 = useMemo(() => {
    if (reporteId !== 'formato-02') return null
    const municipal = crearAlmacen().cargar()
    return generarFormato02Institucional(periodo, (anio, q) => consolidadoTrimestral(municipal, anio, q))
  }, [reporteId, periodo])
  const f01 = useMemo(() => (reporteId === 'formato-01' ? generarFormato01Institucional(periodo) : null), [reporteId, periodo])

  if (!reporte) {
    return <EmptyState title="Reporte no encontrado" description="El reporte solicitado no existe en el catálogo." />
  }

  const resuelto = f02?.resuelto ?? f01?.resuelto ?? resolverPeriodo(periodo, DISPONIBILIDAD)
  const corte = f02?.corteSaldo ?? f01?.corteSaldo
  const meta: MetadatosReporte | null = corte
    ? {
        titulo: reporte.id === 'formato-02' ? 'Formato 02 · Estado de la deuda pública' : 'Formato 01 · Registro de deuda',
        periodo: resuelto.etiqueta,
        corte: monthLabel(corte).toLowerCase(),
        generado: fechaGeneracionHoy(),
        fuente: FUENTE,
        estado: ESTADO,
        advertencias: advertencias(resuelto),
      }
    : null
  const listaFirmantes = FIRMANTES_PREDETERMINADOS.filter((f) => firmantes.has(f))

  return (
    <div className="space-y-6">
      <div data-no-imprimir className="space-y-6">
        <button onClick={() => navigate('/reportes')} className="flex items-center gap-1.5 text-xs font-medium text-ink-500 hover:text-ink-800">
          <IconArrowLeft width={14} height={14} />
          Volver al catálogo de reportes
        </button>

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{reporte.formato}</p>
          <h2 className="text-xl font-semibold text-ink-900">{reporte.nombre}</h2>
        </div>

        <Card>
          <CardHeader title="Parámetros del reporte" subtitle="El periodo se comparte con el resto de la plataforma." />
          <div className="flex flex-col gap-3">
            <PeriodoSelector mostrarComparacion={false} />
            {f02?.periodoAjustado && (
              <InlineNotice tone="info">
                El Formato 02 es trimestral: se genera para el {f02.resuelto.etiqueta.toLowerCase()}, que contiene el periodo elegido.
              </InlineNotice>
            )}
            <PeriodoEstadoNotice resuelto={resuelto} />
          </div>
          <fieldset className="mt-4">
            <legend className="text-xs font-medium text-ink-600">Firmantes (sujetos a autorización)</legend>
            <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5">
              {FIRMANTES_PREDETERMINADOS.map((f) => (
                <label key={f} className="flex items-center gap-2 text-xs text-ink-700">
                  <input
                    type="checkbox"
                    checked={firmantes.has(f)}
                    onChange={(e) =>
                      setFirmantes((prev) => {
                        const next = new Set(prev)
                        if (e.target.checked) next.add(f)
                        else next.delete(f)
                        return next
                      })
                    }
                    className="h-3.5 w-3.5 rounded border-ink-300 text-brand-700"
                  />
                  {f}
                </label>
              ))}
            </div>
          </fieldset>
          {meta && (
            <div className="mt-5 border-t border-ink-100 pt-4">
              <AccionesReporte
                nombreArchivo={nombreArchivo(meta.titulo, meta.periodo)}
                construirExcel={() => (f02 ? construirLibroFormato02(meta, f02) : construirLibroFormato01(meta, f01!))}
              />
            </div>
          )}
        </Card>
      </div>

      {!meta ? (
        <div data-no-imprimir>
          <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
        </div>
      ) : (
        <DocumentoImprimible meta={meta} orientacion={f02 ? 'horizontal' : 'vertical'} firmantes={listaFirmantes}>
          {f02 && <Formato02Vista f={f02} />}
          {f01 && (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-y border-ink-300 bg-ink-50 text-[10.5px] uppercase text-ink-600">
                    <th className="px-2 py-1.5 text-left">Crédito</th>
                    <th className="px-2 py-1.5 text-left">Acreedor</th>
                    <th className="px-2 py-1.5 text-left">Tipo de banca</th>
                    <th className="px-2 py-1.5 text-right">Monto contratado</th>
                    <th className="px-2 py-1.5 text-right">Saldo al corte</th>
                    <th className="px-2 py-1.5 text-right">Capital pagado en el periodo</th>
                  </tr>
                </thead>
                <tbody>
                  {f01.filas.map((r) => (
                    <tr key={r.creditoId} className="border-b border-ink-100">
                      <td className="px-2 py-1.5">{r.nombre}</td>
                      <td className="px-2 py-1.5">{r.acreedor}</td>
                      <td className="px-2 py-1.5">{r.categoria}</td>
                      <td className="px-2 py-1.5 text-right">{formatearCelda(r.montoContratado, 'moneda')}</td>
                      <td className="px-2 py-1.5 text-right">{formatearCelda(r.saldoAlCorte, 'moneda')}</td>
                      <td className="px-2 py-1.5 text-right">{formatearCelda(r.capitalPagadoPeriodo, 'moneda')}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-ink-300 font-semibold">
                    <td className="px-2 py-1.5" colSpan={3}>
                      Total
                    </td>
                    <td className="px-2 py-1.5 text-right">{formatearCelda(f01.filas.reduce((t, r) => t + r.montoContratado, 0), 'moneda')}</td>
                    <td className="px-2 py-1.5 text-right">{formatearCelda(f01.saldoTotal, 'moneda')}</td>
                    <td className="px-2 py-1.5 text-right">{formatearCelda(f01.capitalTotal, 'moneda')}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </DocumentoImprimible>
      )}

      <div data-no-imprimir>
        <SimulatedDataNotice />
      </div>
    </div>
  )
}
