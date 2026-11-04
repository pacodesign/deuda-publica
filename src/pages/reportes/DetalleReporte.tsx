import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { BentoGrid, Divider, MessageBanner, Tag, Text, Tile } from '@ds/index'
import { ETIQUETA_ESTRUCTURA, entradaCatalogo } from '@/data/reportes/catalogo'
import { reporteVisual } from '@/data/reportes/visual'
import VistaPreviaReporteMock from './VistaPreviaReporteMock'
import { EmptyState, InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { DocumentoImprimible, fechaGeneracionHoy } from '@/components/reportes/DocumentoImprimible'
import { AccionesReporte } from '@/components/reportes/AccionesReporte'
import { Formato02Vista } from '@/components/reportes/Formato02Vista'
import { formatearCelda } from '@/components/reportes/TablaBloqueVista'
import { useAppState } from '@/context/AppStateContext'
import { REPORTES, DISPONIBILIDAD } from '@/data'
import { EditorFirmantes } from '@/components/reportes/EditorFirmantes'
import { NOTAS_METODOLOGICAS_BASE, firmantesDelDocumento, notasMetodologicas } from '@/data/reportes/plantilla'
import { generarFormato02Institucional } from '@/data/reportes/formato02'
import { crearAlmacen } from '@/data/municipal'
import { consolidadoTrimestral } from '@/data/municipal/consolidado'
import { generarFormato01Institucional } from '@/data/reportes/formato01'
import { construirLibroFormato01, construirLibroFormato02, type MetadatosReporte } from '@/utils/excel'
import { nombreArchivo } from '@/utils/exportarGrafica'
import { monthLabel } from '@/utils/dates'
import { resolverPeriodo, type PeriodoResuelto } from '@/utils/periodos'

const FUENTE = 'Prototipo Deuda Pública SAFIN · archivos por acreedor (datos simulados)'
const ESTADO = 'BORRADOR / NO OFICIAL · No validado por SAFIN · formato, logotipos y firmas sujetos a autorización'

function advertencias(resuelto: PeriodoResuelto): string[] {
  return [
    'Cifras de demostración, no oficiales.',
    'Universo: deuda del Poder Ejecutivo del Estado de Campeche. La deuda municipal, cuando se muestra, va en un apartado separado que no se suma al consolidado.',
    ...(resuelto.estado === 'parcial'
      ? [`Periodo parcial: sin corte para ${resuelto.mesesFaltantes.map((mk) => monthLabel(mk).toLowerCase()).join(', ')}; se usa el último cierre disponible.`]
      : []),
  ]
}

export default function DetalleReporte() {
  const { reporteId } = useParams()
  const { periodo, firmantes } = useAppState()
  const reporte = REPORTES.find((r) => r.id === reporteId)
  const ficha = reporteId ? entradaCatalogo(reporteId) : undefined
  const preliminar = ficha?.estructura === 'preliminar'

  const f02 = useMemo(() => {
    if (reporteId !== 'formato-02') return null
    const municipal = crearAlmacen().cargar()
    return generarFormato02Institucional(periodo, (anio, q) => consolidadoTrimestral(municipal, anio, q))
  }, [reporteId, periodo])
  const f01 = useMemo(() => (reporteId === 'formato-01' ? generarFormato01Institucional(periodo) : null), [reporteId, periodo])

  // Iteración visual: reportes institucionales sin generador → vista previa DEMO (no es una generación institucional).
  const visual = reporteVisual(reporteId)
  if (!reporte && visual && !visual.rutaFuncional) return <VistaPreviaReporteMock reporte={visual} />

  if (!reporte) {
    return <EmptyState title="Reporte no encontrado" description="El reporte solicitado no existe en el catálogo." />
  }

  const resuelto = f02?.resuelto ?? f01?.resuelto ?? resolverPeriodo(periodo, DISPONIBILIDAD)
  const corte = f02?.corteSaldo ?? f01?.corteSaldo
  const meta: MetadatosReporte | null = corte
    ? {
        titulo: reporte.id === 'formato-02' ? 'Formato 02 · Estado de la deuda pública' : 'Formato 01 · Registro de deuda (estructura preliminar)',
        periodo: resuelto.etiqueta,
        corte: monthLabel(corte).toLowerCase(),
        generado: fechaGeneracionHoy(),
        fuente: FUENTE,
        estado: ESTADO,
        advertencias: [
          ...advertencias(resuelto),
          ...(preliminar
            ? ['Estructura preliminar del prototipo: no corresponde al Formato 01 de SAFIN (trimestral, con tasa, plazo, intereses, afectación y registro SHCP).']
            : []),
        ],
        notasMetodologicas: notasMetodologicas(
          NOTAS_METODOLOGICAS_BASE,
          f02 ? [...f02.notas, f02.conciliacion.explicacion, 'Dif. conciliación = saldo al corte − (saldo anterior + endeudamiento − desendeudamiento). Se muestra sin ajustar; el modelo la atribuye al redondeo de centavos de los pagos (pendiente de confirmar con SAFIN).'] : [],
          f01 ? ['Capital pagado en el periodo: suma de amortizaciones de los meses del periodo.'] : [],
        ),
        firmantes: firmantesDelDocumento(firmantes),
      }
    : null

  return (
    <div className="flex flex-col gap-6">
      <div data-no-imprimir className="ds-no-print flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Text variant="label-large" color="on-surface-variant">
            {reporte.formato} · reporte institucional
          </Text>
          <Text variant="headline-medium" as="h2">
            {reporte.nombre}
          </Text>
          {ficha && (
            <div className="flex flex-wrap gap-2">
              <Tag label={ETIQUETA_ESTRUCTURA[ficha.estructura].texto} tone={ETIQUETA_ESTRUCTURA[ficha.estructura].tono} icon={ETIQUETA_ESTRUCTURA[ficha.estructura].icono} />
              <Tag label="Borrador · no validado por SAFIN" icon="edit_note" tone="warning" />
            </div>
          )}
        </div>

        {preliminar && ficha && (
          <MessageBanner level="advertencia" title="Formato 01 preliminar: no es el formato de SAFIN">
            El Formato 01 de SAFIN ({ficha.documentoFuente}) es trimestral y lleva {ficha.faltantes[0].replace('Estructura de SAFIN: ', '')}. Esta vista
            es un inventario provisional del prototipo; no lo uses como sustituto mientras no se defina la estructura.
          </MessageBanner>
        )}

        <BentoGrid>
        {ficha && (
          <Tile span={12} variant="tonal" padding="dense" as="section" aria-label="Ficha del formato">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-5">
              {[
                ['Periodo', resuelto.etiqueta],
                ['Fecha de corte', corte ? `Cierre de ${monthLabel(corte).toLowerCase()}` : 'Sin corte'],
                ['Unidades', ficha.unidades],
                ['Documento de referencia', ficha.documentoFuente ?? 'Sin formato oficial'],
                ['Estado de validación', 'Borrador · cifras de demostración · no autorizado'],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-xs font-medium text-on-surface-variant">{k}</dt>
                  <dd className="mt-0.5 text-[13px] text-on-surface">{v}</dd>
                </div>
              ))}
            </dl>
            {ficha.faltantes.length > 0 && (
              <details className="text-[13px]">
                <summary className="cursor-pointer font-medium text-on-surface-variant">Pendientes de validación con SAFIN ({ficha.faltantes.length})</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-on-surface-variant">
                  {ficha.faltantes.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </details>
            )}
          </Tile>
        )}
        <Tile title="Parámetros del reporte" icon="tune" subtitle="El periodo se comparte con el resto de la plataforma.">
          <div className="flex flex-col gap-3">
            <PeriodoSelector mostrarComparacion={false} />
            {f02?.periodoAjustado && (
              <InlineNotice tone="info" bordered={false}>
                El Formato 02 es trimestral: se genera para el {f02.resuelto.etiqueta.toLowerCase()}, que contiene el periodo elegido.
              </InlineNotice>
            )}
            <PeriodoEstadoNotice resuelto={resuelto} />
          </div>
          <Divider />
          <EditorFirmantes />
          {meta && (
            <div className="flex justify-end border-t border-outline-variant pt-4">
              <AccionesReporte
                nombreArchivo={nombreArchivo(meta.titulo, meta.periodo)}
                construirExcel={() => (f02 ? construirLibroFormato02(meta, f02) : construirLibroFormato01(meta, f01!))}
              />
            </div>
          )}
        </Tile>
        </BentoGrid>
      </div>

      {!meta ? (
        <div data-no-imprimir className="ds-no-print">
          <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
        </div>
      ) : (
        <DocumentoImprimible meta={meta} orientacion={f02 ? 'horizontal' : 'vertical'}>
          {f02 && <Formato02Vista f={f02} />}
          {f01 && (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-y border-divider-tabla bg-surface-container-low text-[10.5px] uppercase text-on-surface-variant">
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
                    <tr key={r.creditoId} className="border-b border-divider-tabla">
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
                  <tr className="border-t border-divider-tabla font-semibold">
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

      <div data-no-imprimir className="ds-no-print">
        <SimulatedDataNotice />
      </div>
    </div>
  )
}
