import { useMemo } from 'react'
import { BentoGrid, Breadcrumbs, Chip, Divider, IconButton, Text, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoSelector } from '@/components/ui/PeriodoSelector'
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
    <div className="flex flex-col gap-6">
      <div data-no-imprimir className="ds-no-print flex flex-col gap-6">
        <Breadcrumbs items={[{ label: 'Reportes', href: '/reportes' }, { label: 'Reporte ejecutivo' }]} />

        <BentoGrid>
        <Tile
          title="Contenido del reporte"
          icon="list_alt"
          subtitle="Elige qué gráficas y tablas incluir, en qué orden y cómo se muestran. Cada elemento conserva su periodo."
        >
          {seleccionReporte.length === 0 ? (
            <Text variant="body-medium" color="on-surface-variant">
              Aún no hay elementos. Agrégalos desde Composición o con los chips de abajo.
            </Text>
          ) : (
            <ol className="divide-y divide-outline-variant">
              {elementos.map(({ e, bloque, tieneGrafica }, i) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Text variant="title-small" as="div">
                      {i + 1}. {bloque?.titulo ?? e.titulo}
                    </Text>
                    <div className="text-xs text-on-surface-variant">
                      {e.etiquetaPeriodo}
                      {!bloque && ' · sin datos para este periodo'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Select
                      label="Vista"
                      aria-label={`Vista de ${e.titulo}`}
                      value={tieneGrafica ? e.vista : 'tabla'}
                      disabled={!tieneGrafica}
                      onChange={(ev) => cambiarVistaEnReporte(e.id, ev.target.value as VistaElemento)}
                    >
                      {VISTAS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </Select>
                    <IconButton icon="arrow_upward" label={`Subir ${e.titulo}`} onClick={() => moverEnReporte(e.id, -1)} disabled={i === 0} />
                    <IconButton icon="arrow_downward" label={`Bajar ${e.titulo}`} onClick={() => moverEnReporte(e.id, 1)} disabled={i === elementos.length - 1} />
                    <IconButton icon="close" label={`Quitar ${e.titulo}`} onClick={() => quitarDeReporte(e.id)} />
                  </div>
                </li>
              ))}
            </ol>
          )}

          <Divider />
          <div className="flex flex-col gap-3">
            <Text variant="title-small" as="h3">
              Agregar para el periodo seleccionado
            </Text>
            <PeriodoSelector mostrarComparacion={false} />
            <div className="flex flex-wrap gap-2">
              {BLOQUES_DISPONIBLES.map((b) => {
                const disponible = construirBloque(b.id, periodo) !== null
                const incluido = estaEnReporte(b.id, periodoId)
                return (
                  <Chip
                    key={b.id}
                    label={b.titulo}
                    icon={incluido ? 'check' : 'add'}
                    selected={incluido}
                    disabled={!disponible || incluido}
                    onClick={() => agregarAReporte({ graficaId: b.id, titulo: b.titulo, periodo: periodoId, etiquetaPeriodo: etiquetaPeriodo(periodo) })}
                  />
                )
              })}
            </div>
          </div>

          <Divider />
          <EditorFirmantes />

          <Divider />
          <div className="flex justify-end">
            <AccionesReporte
              nombreArchivo={`reporte-ejecutivo-deuda-${fechaGeneracionHoy().replace(/\s+/g, '-')}`}
              construirExcel={async () => construirLibroEjecutivo(meta, bloques, await capturarGraficas(secciones))}
              deshabilitado={bloques.length === 0}
            />
          </div>
        </Tile>
        </BentoGrid>
      </div>

      {bloques.length === 0 ? (
        <div data-no-imprimir className="ds-no-print">
          <EmptyState title="El reporte está vacío" description="Agrega al menos un elemento con datos para ver la vista previa." />
        </div>
      ) : (
        <DocumentoImprimible meta={meta}>
          <SeccionesReporte secciones={secciones} />
        </DocumentoImprimible>
      )}

      <div data-no-imprimir className="ds-no-print">
        <SimulatedDataNotice />
      </div>
    </div>
  )
}
