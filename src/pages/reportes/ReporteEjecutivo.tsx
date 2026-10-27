import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { IconArrowLeft } from '@/components/icons'
import { DocumentoImprimible, fechaGeneracionHoy } from '@/components/reportes/DocumentoImprimible'
import { EditorFirmantes } from '@/components/reportes/EditorFirmantes'
import { SeccionesReporte, capturarGraficas, metadatosDeSecciones, type SeccionDocumento } from '@/components/reportes/SeccionesReporte'
import { AccionesReporte } from '@/components/reportes/AccionesReporte'
import { useAppState, type VistaElemento } from '@/context/AppStateContext'
import { BLOQUES_DISPONIBLES, construirBloque, tieneGraficaBloque, type BloqueReporte } from '@/data/reportes/bloques'
import { construirLibroEjecutivo } from '@/utils/excel'
import { etiquetaPeriodo, parsePeriodo, resolverPeriodo, serializarPeriodo } from '@/utils/periodos'
import { DISPONIBILIDAD } from '@/data'

const VISTAS: { id: VistaElemento; label: string }[] = [
  { id: 'ambas', label: 'Gráfica y tabla' },
  { id: 'grafica', label: 'Solo gráfica' },
  { id: 'tabla', label: 'Solo tabla' },
]

const unicos = (xs: string[]) => Array.from(new Set(xs))

export default function ReporteEjecutivo() {
  const navigate = useNavigate()
  const { seleccionReporte, periodo, agregarAReporte, quitarDeReporte, moverEnReporte, cambiarVistaEnReporte, estaEnReporte, firmantes } =
    useAppState()
  const periodoId = serializarPeriodo(periodo)

  const elementos = useMemo(
    () =>
      seleccionReporte.map((e) => {
        const p = parsePeriodo(e.periodo)
        const bloque = p ? construirBloque(e.graficaId, p) : null
        const parcial = p ? resolverPeriodo(p, DISPONIBILIDAD).estado === 'parcial' : false
        return { e, bloque, tieneGrafica: tieneGraficaBloque(e.graficaId), parcial }
      }),
    [seleccionReporte],
  )
  const bloques = elementos.map((x) => x.bloque).filter((b): b is BloqueReporte => b !== null)

  const secciones: SeccionDocumento[] = elementos.flatMap((x) =>
    x.bloque ? [{ clave: x.e.id, bloque: x.bloque, vista: x.e.vista, tieneGrafica: x.tieneGrafica }] : [],
  )
  const meta = metadatosDeSecciones('Reporte ejecutivo de deuda pública', secciones, firmantes, {
    parcial: elementos.some((x) => x.parcial),
    periodosMixtos: unicos(elementos.map((x) => x.e.periodo)).length > 1,
  })
  if (elementos.some((x) => !x.bloque)) meta.advertencias.push('Algún elemento no tiene datos para su periodo y se omite.')

  return (
    <div className="space-y-6">
      <div data-no-imprimir className="space-y-6">
        <button onClick={() => navigate('/reportes')} className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant hover:text-on-surface">
          <IconArrowLeft width={14} height={14} />
          Volver al catálogo de reportes
        </button>

        <Card>
          <CardHeader
            title="Contenido del reporte"
            subtitle="Elige qué gráficas y tablas incluir, en qué orden y cómo se muestran. Cada elemento conserva su periodo."
          />
          {seleccionReporte.length === 0 ? (
            <p className="text-xs text-on-surface-variant">Aún no hay elementos. Agrégalos desde Composición o con los botones de abajo.</p>
          ) : (
            <ol className="divide-y divide-outline-variant">
              {elementos.map(({ e, bloque, tieneGrafica }, i) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-on-surface">
                      {i + 1}. {bloque?.titulo ?? e.titulo}
                    </div>
                    <div className="text-xs text-on-surface-variant">
                      {e.etiquetaPeriodo}
                      {!bloque && ' · sin datos para este periodo'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`Vista de ${e.titulo}`}
                      value={tieneGrafica ? e.vista : 'tabla'}
                      disabled={!tieneGrafica}
                      onChange={(ev) => cambiarVistaEnReporte(e.id, ev.target.value as VistaElemento)}
                      className="rounded-md border border-outline-variant bg-tile px-2 py-1.5 text-xs text-on-surface"
                    >
                      {VISTAS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    <BotonIcono label="Subir" onClick={() => moverEnReporte(e.id, -1)} disabled={i === 0}>
                      ↑
                    </BotonIcono>
                    <BotonIcono label="Bajar" onClick={() => moverEnReporte(e.id, 1)} disabled={i === elementos.length - 1}>
                      ↓
                    </BotonIcono>
                    <BotonIcono label="Quitar" onClick={() => quitarDeReporte(e.id)}>
                      ✕
                    </BotonIcono>
                  </div>
                </li>
              ))}
            </ol>
          )}

          <div className="mt-5 border-t border-outline-variant pt-4">
            <p className="mb-2 text-xs font-medium text-on-surface-variant">Agregar para el periodo seleccionado</p>
            <PeriodoSelector mostrarComparacion={false} />
            <div className="mt-3 flex flex-wrap gap-2">
              {BLOQUES_DISPONIBLES.map((b) => {
                const disponible = construirBloque(b.id, periodo) !== null
                const incluido = estaEnReporte(b.id, periodoId)
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!disponible || incluido}
                    onClick={() => agregarAReporte({ graficaId: b.id, titulo: b.titulo, periodo: periodoId, etiquetaPeriodo: etiquetaPeriodo(periodo) })}
                    className="rounded-md border border-outline-variant bg-tile px-3 py-1.5 text-xs font-medium text-on-surface hover:border-outline-variant hover:bg-primary-container/60 disabled:opacity-50"
                  >
                    {incluido ? '✓ ' : '+ '}
                    {b.titulo}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-5 border-t border-outline-variant pt-4">
            <EditorFirmantes />
          </div>

          <div className="mt-5 border-t border-outline-variant pt-4">
            <AccionesReporte
              nombreArchivo={`reporte-ejecutivo-deuda-${fechaGeneracionHoy().replace(/\s+/g, '-')}`}
              construirExcel={async () => construirLibroEjecutivo(meta, bloques, await capturarGraficas(secciones))}
              deshabilitado={bloques.length === 0}
            />
          </div>
        </Card>
      </div>

      {bloques.length === 0 ? (
        <div data-no-imprimir>
          <EmptyState title="El reporte está vacío" description="Agrega al menos un elemento con datos para ver la vista previa." />
        </div>
      ) : (
        <DocumentoImprimible meta={meta}>
          <SeccionesReporte secciones={secciones} />
        </DocumentoImprimible>
      )}

      <div data-no-imprimir>
        <SimulatedDataNotice />
      </div>
    </div>
  )
}

function BotonIcono({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="h-7 w-7 rounded-md border border-outline-variant bg-tile text-xs text-on-surface-variant hover:bg-surface-container-low disabled:opacity-40"
    >
      {children}
    </button>
  )
}
