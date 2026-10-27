import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BentoGrid, Button, Divider, SegmentedButton, Text, Tile } from '@ds/index'
import { EmptyState } from '@/components/ui/States'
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
    <div>
      <Button variant="text" icon="arrow_back" onClick={() => navigate(-1)}>
        Volver a la sección
      </Button>
    </div>
  )

  if (!bloque) {
    return (
      <div className="flex flex-col gap-6">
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
    <div className="flex flex-col gap-6">
      <div data-no-imprimir className="ds-no-print flex flex-col gap-6">
        {volver}
        <BentoGrid>
          <Tile title="Vista previa de la sección" icon="preview" subtitle={`${bloque.titulo} · ${bloque.etiquetaPeriodo}`}>
            {tieneGrafica && (
              <div className="flex min-w-0 max-w-full flex-col gap-1.5">
                <Text variant="label-medium" color="on-surface-variant" id="vista-seccion">
                  Contenido
                </Text>
                <SegmentedButton
                  aria-labelledby="vista-seccion"
                  options={VISTAS.map((v) => ({ value: v.id, label: v.label }))}
                  value={vista}
                  onChange={setVista}
                />
              </div>
            )}
            <Divider />
            <EditorFirmantes />
            <Divider />
            <div className="flex justify-end">
              <AccionesReporte
                nombreArchivo={nombreArchivo(bloque.titulo, bloque.etiquetaPeriodo)}
                construirExcel={async () => construirLibroEjecutivo(meta, [bloque], await capturarGraficas(secciones))}
              />
            </div>
          </Tile>
        </BentoGrid>
      </div>

      <DocumentoImprimible meta={meta}>
        <SeccionesReporte secciones={secciones} />
      </DocumentoImprimible>
    </div>
  )
}
