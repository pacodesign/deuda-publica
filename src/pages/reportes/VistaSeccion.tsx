import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/States'
import { IconArrowLeft } from '@/components/icons'
import { DocumentoImprimible } from '@/components/reportes/DocumentoImprimible'
import { EditorFirmantes } from '@/components/reportes/EditorFirmantes'
import { AccionesReporte } from '@/components/reportes/AccionesReporte'
import { SeccionesReporte, capturarGraficas, metadatosDeSecciones, type SeccionDocumento, type VistaSeccion as Vista } from '@/components/reportes/SeccionesReporte'
import { useAppState } from '@/context/AppStateContext'
import { DISPONIBILIDAD } from '@/data'
import { construirBloque, tieneGraficaBloque } from '@/data/reportes/bloques'
import { construirLibroEjecutivo } from '@/utils/excel'
import { nombreArchivo } from '@/utils/exportarGrafica'
import { parsePeriodo, resolverPeriodo } from '@/utils/periodos'

const VISTAS: { id: Vista; label: string }[] = [
  { id: 'ambas', label: 'Gráfica y tabla' },
  { id: 'grafica', label: 'Solo gráfica' },
  { id: 'tabla', label: 'Solo tabla' },
]

/**
 * Vista previa institucional de UNA sección reportable, con PDF y Excel.
 * El periodo llega en `?p=` desde la sección de origen; si falta, se usa el periodo compartido.
 */
export default function VistaSeccion() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { periodo: compartido, firmantes } = useAppState()
  const periodo = parsePeriodo(params.get('p')) ?? compartido
  const graficaId = decodeURIComponent(id)
  const tieneGrafica = tieneGraficaBloque(graficaId)
  const [vista, setVista] = useState<Vista>(tieneGrafica ? 'ambas' : 'tabla')
  const bloque = useMemo(() => construirBloque(graficaId, periodo), [graficaId, periodo])

  const volver = (
    <button type="button" onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant hover:text-on-surface">
      <IconArrowLeft width={14} height={14} />
      Volver a la sección
    </button>
  )

  if (!bloque) {
    return (
      <div className="space-y-6">
        {volver}
        <EmptyState title="Sin información para esta sección" description="La sección no existe o no tiene datos en el periodo elegido." />
      </div>
    )
  }

  const secciones: SeccionDocumento[] = [{ clave: graficaId, bloque, vista, tieneGrafica }]
  const meta = metadatosDeSecciones(bloque.titulo, secciones, firmantes, {
    parcial: resolverPeriodo(periodo, DISPONIBILIDAD).estado === 'parcial',
  })

  return (
    <div className="space-y-6">
      <div data-no-imprimir className="space-y-6">
        {volver}
        <Card>
          <CardHeader title="Vista previa de la sección" subtitle={`${bloque.titulo} · ${bloque.etiquetaPeriodo}`} />
          {tieneGrafica && (
            <div className="mb-4 flex flex-col gap-1 text-xs">
              <span className="font-medium text-on-surface-variant" id="vista-seccion">
                Contenido
              </span>
              <div role="radiogroup" aria-labelledby="vista-seccion" className="flex w-fit gap-1 rounded-md bg-surface-container-high p-0.5">
                {VISTAS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={vista === v.id}
                    onClick={() => setVista(v.id)}
                    className={`rounded px-3 py-1.5 text-xs font-medium ${vista === v.id ? 'bg-tile text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <EditorFirmantes />
          <div className="mt-5 border-t border-outline-variant pt-4">
            <AccionesReporte
              nombreArchivo={nombreArchivo(bloque.titulo, bloque.etiquetaPeriodo)}
              construirExcel={async () => construirLibroEjecutivo(meta, [bloque], await capturarGraficas(secciones))}
            />
          </div>
        </Card>
      </div>

      <DocumentoImprimible meta={meta}>
        <SeccionesReporte secciones={secciones} />
      </DocumentoImprimible>
    </div>
  )
}
