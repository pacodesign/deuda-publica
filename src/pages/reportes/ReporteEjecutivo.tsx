import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { IconArrowLeft } from '@/components/icons'
import { Leyenda } from '@/components/charts/ChartFrame'
import { GraficaDeBloque, leyendaDeBloque } from '@/components/reportes/GraficaDeBloque'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { DocumentoImprimible, fechaGeneracionHoy } from '@/components/reportes/DocumentoImprimible'
import { AccionesReporte } from '@/components/reportes/AccionesReporte'
import { useAppState, type VistaElemento } from '@/context/AppStateContext'
import { BLOQUES_DISPONIBLES, construirBloque, tieneGraficaBloque, type BloqueReporte } from '@/data/reportes/bloques'
import { construirLibroEjecutivo, type ImagenGrafica, type MetadatosReporte } from '@/utils/excel'
import { capturarNodoPng } from '@/utils/exportarGrafica'
import { monthLabel } from '@/utils/dates'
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
  const { seleccionReporte, periodo, agregarAReporte, quitarDeReporte, moverEnReporte, cambiarVistaEnReporte, estaEnReporte } =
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

  const meta: MetadatosReporte = {
    titulo: 'Reporte ejecutivo de deuda pública',
    periodo: unicos(elementos.map((x) => x.e.etiquetaPeriodo)).join(' · ') || '—',
    corte: unicos(bloques.map((b) => monthLabel(b.corte).toLowerCase())).join(' · ') || '—',
    generado: fechaGeneracionHoy(),
    fuente:
      'Prototipo Deuda Pública SAFIN · archivos por acreedor (datos simulados)' +
      (bloques.some((b) => b.id.startsWith('sda-')) ? ' · SHCP, Sistema de Alertas (datos oficiales)' : ''),
    estado: 'BORRADOR · No validado por SAFIN',
    advertencias: [
      ...(bloques.some((b) => b.id.startsWith('sda-'))
        ? ['El bloque del Sistema de Alertas usa datos oficiales publicados por SHCP; el resto son cifras de demostración, no oficiales.']
        : ['Cifras de demostración, no oficiales.']),
      ...(bloques.some((b) => b.id.startsWith('proyeccion'))
        ? ['Incluye una SIMULACIÓN de pagos futuros: escenario hipotético con supuestos declarados, no una obligación contractual.']
        : []),
      ...(unicos(elementos.map((x) => x.e.periodo)).length > 1 ? ['El reporte combina elementos de periodos distintos; revisa el periodo de cada uno.'] : []),
      ...(elementos.some((x) => x.parcial) ? ['Incluye periodos parciales: el saldo corresponde al último cierre disponible.'] : []),
      ...(elementos.some((x) => !x.bloque) ? ['Algún elemento no tiene datos para su periodo y se omite.'] : []),
    ],
  }

  return (
    <div className="space-y-6">
      <div data-no-imprimir className="space-y-6">
        <button onClick={() => navigate('/reportes')} className="flex items-center gap-1.5 text-xs font-medium text-ink-500 hover:text-ink-800">
          <IconArrowLeft width={14} height={14} />
          Volver al catálogo de reportes
        </button>

        <Card>
          <CardHeader
            title="Contenido del reporte"
            subtitle="Elige qué gráficas y tablas incluir, en qué orden y cómo se muestran. Cada elemento conserva su periodo."
          />
          {seleccionReporte.length === 0 ? (
            <p className="text-xs text-ink-500">Aún no hay elementos. Agrégalos desde Composición o con los botones de abajo.</p>
          ) : (
            <ol className="divide-y divide-ink-100">
              {elementos.map(({ e, bloque, tieneGrafica }, i) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink-800">
                      {i + 1}. {bloque?.titulo ?? e.titulo}
                    </div>
                    <div className="text-xs text-ink-500">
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
                      className="rounded-md border border-ink-200 bg-white px-2 py-1.5 text-xs text-ink-700"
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

          <div className="mt-5 border-t border-ink-100 pt-4">
            <p className="mb-2 text-xs font-medium text-ink-600">Agregar para el periodo seleccionado</p>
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
                    className="rounded-md border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:border-brand-300 hover:bg-brand-50/60 disabled:opacity-50"
                  >
                    {incluido ? '✓ ' : '+ '}
                    {b.titulo}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-5 border-t border-ink-100 pt-4">
            <AccionesReporte
              nombreArchivo={`reporte-ejecutivo-deuda-${fechaGeneracionHoy().replace(/\s+/g, '-')}`}
              construirExcel={async () => {
                // Cada gráfica visible en la vista previa se inserta como imagen bajo su tabla.
                const imagenes: (ImagenGrafica | null)[] = []
                for (const x of elementos) {
                  if (!x.bloque) continue
                  const nodo = document.querySelector<HTMLElement>(`[data-grafica-reporte="${CSS.escape(x.e.id)}"]`)
                  imagenes.push(nodo ? await capturarNodoPng(nodo) : null)
                }
                return construirLibroEjecutivo(meta, bloques, imagenes)
              }}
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
          {elementos.map(({ e, bloque, tieneGrafica }) =>
            bloque ? (
              <section key={e.id} className={bloque.tabla.filas.length <= 12 && (!tieneGrafica || e.vista === 'tabla') ? 'no-cortar' : ''}>
                <h2 className="text-sm font-semibold text-ink-900">{bloque.titulo}</h2>
                <p className="mb-3 text-xs text-ink-500">
                  {bloque.subtitulo} · {bloque.etiquetaPeriodo}
                </p>
                {tieneGrafica && e.vista !== 'tabla' && (
                  <div className="no-cortar mb-4" data-grafica-reporte={e.id}>
                    {leyendaDeBloque(bloque.id, bloque.corte) && (
                      <div className="mb-3">
                        <Leyenda items={leyendaDeBloque(bloque.id, bloque.corte)!} />
                      </div>
                    )}
                    <GraficaDeBloque id={bloque.id} corte={bloque.corte} />
                  </div>
                )}
                {(!tieneGrafica || e.vista !== 'grafica') && <TablaBloqueVista tabla={bloque.tabla} />}
                {bloque.notas.length > 0 && (
                  <ul className="mt-2 text-[10.5px] text-ink-500">
                    {bloque.notas.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null,
          )}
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
      className="h-7 w-7 rounded-md border border-ink-200 bg-white text-xs text-ink-600 hover:bg-ink-50 disabled:opacity-40"
    >
      {children}
    </button>
  )
}
