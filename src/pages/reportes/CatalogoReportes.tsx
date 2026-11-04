import { useSearchParams } from 'react-router-dom'
import { Button, Chip, Icon, Text, TextField } from '@ds/index'
import { InlineNotice } from '@/components/ui/States'
import { ReporteCard } from '@/components/reportes/CatalogoVisual'
import { useAppState } from '@/context/AppStateContext'
import { BLOQUES_DISPONIBLES } from '@/data/reportes/bloques'
import { CATALOGO_VISUAL, type TipoReporteVisual } from '@/data/reportes/visual'
import { serializarPeriodo } from '@/utils/periodos'

const FILTROS: { id: 'todos' | TipoReporteVisual; etiqueta: string }[] = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'institucional', etiqueta: 'Institucionales' },
  { id: 'tecnico', etiqueta: 'Técnicos' },
  { id: 'ejecutivo', etiqueta: 'Ejecutivos' },
]

const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/**
 * Catálogo de reportes (iteración visual): grid de tarjetas con el universo completo de reportes
 * institucionales identificados, más los ejecutivos y técnicos del prototipo. Cada tarjeta permite
 * previsualizar (vista real si existe generador; demo si no) y una descarga demo simulada.
 */
export default function CatalogoReportes() {
  const [params, setParams] = useSearchParams()
  const { periodo } = useAppState()
  const tipo = (FILTROS.some((f) => f.id === params.get('tipo')) ? params.get('tipo') : 'todos') as (typeof FILTROS)[number]['id']
  const q = params.get('q') ?? ''
  const cambiar = (k: string, v: string | null) =>
    setParams(
      (prev) => {
        const n = new URLSearchParams(prev)
        if (v) n.set(k, v)
        else n.delete(k)
        return n
      },
      { replace: true },
    )
  const visibles = CATALOGO_VISUAL.filter((r) => (tipo === 'todos' || r.tipo === tipo) && (!q || normalizar(`${r.codigo} ${r.nombre} ${r.descripcion} ${r.familia}`).includes(normalizar(q))))
  const cuenta = (t: (typeof FILTROS)[number]['id']) => CATALOGO_VISUAL.filter((r) => t === 'todos' || r.tipo === t).length

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Text variant="body-large" color="on-surface-variant" className="max-w-3xl">
          Consulta y previsualiza los reportes institucionales, técnicos y ejecutivos disponibles en el prototipo.
        </Text>
        <InlineNotice tone="info" title="Cómo leer este catálogo">
          Incluye los {cuenta('institucional')} reportes institucionales identificados en el libro trimestral de SAFIN («05 Reporte 2T2026 General») y en la auditoría. Los
          marcados como <strong>Demo visual</strong> muestran cómo se vería el reporte con datos de demostración; no tienen generación institucional real. Ningún reporte del
          prototipo es oficial ni está validado por SAFIN.
        </InlineNotice>
      </div>

      <section aria-label="Buscar y filtrar reportes" className="flex flex-col gap-3">
        <div className="max-w-md">
          <TextField label="Buscar reporte" leadingIcon="search" fullWidth value={q} onChange={(e) => cambiar('q', e.target.value || null)} placeholder="Nombre, formato o familia" />
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tipo de reporte">
          {FILTROS.map((f) => (
            <Chip key={f.id} variant="filter" selected={tipo === f.id} label={`${f.etiqueta} (${cuenta(f.id)})`} onClick={() => cambiar('tipo', f.id === 'todos' ? null : f.id)} aria-pressed={tipo === f.id} />
          ))}
        </div>
        <Text variant="body-small" color="on-surface-variant" aria-live="polite">
          {visibles.length} reporte(s)
        </Text>
      </section>

      {visibles.length ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Reportes">
          {visibles.map((r) => (
            <li key={r.id} className="flex">
              <ReporteCard r={r} />
            </li>
          ))}
        </ul>
      ) : (
        <InlineNotice tone="info">
          No hay reportes que coincidan con la búsqueda.{' '}
          <Button variant="text" size="small" onClick={() => setParams({}, { replace: true })}>
            Limpiar filtros
          </Button>
        </InlineNotice>
      )}

      {(tipo === 'todos' || tipo === 'ejecutivo') && !q && (
        <details className="rounded-tile border border-outline-variant px-4 py-3">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <Icon name="picture_as_pdf" size={20} className="text-on-surface-variant" />
            Secciones exportables por separado ({BLOQUES_DISPONIBLES.length})
          </summary>
          <ul className="mt-2 divide-y divide-outline-variant">
            {BLOQUES_DISPONIBLES.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-1.5">
                <Text variant="body-medium" as="span">
                  {b.titulo}
                </Text>
                <Button variant="text" size="small" trailingIcon="arrow_forward" href={`/reportes/seccion/${encodeURIComponent(b.id)}?p=${encodeURIComponent(serializarPeriodo(periodo))}`}>
                  Previsualizar<span className="ds-visually-hidden"> {b.titulo}</span>
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
