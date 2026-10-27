import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAppState } from '@/context/AppStateContext'
import { IconCheck } from '@/components/icons'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { ATRIBUTO_NO_EXPORTAR, exportarNodoComoImagen, nombreArchivo, type FormatoImagen } from '@/utils/exportarGrafica'
import { formatDateLong } from '@/utils/format'

export interface ElementoLeyenda {
  color: string
  label: string
}

export function Leyenda({ items }: { items: ElementoLeyenda[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-on-surface-variant" aria-label="Leyenda">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: i.color }} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  )
}

export interface ColumnaTabla<T> {
  header: string
  align?: 'left' | 'right'
  render: (fila: T) => ReactNode
}

/** Tabla compacta: alternativa accesible de cada gráfica, con fila de total opcional. */
export function TablaDatos<T>({
  columnas,
  filas,
  filaKey,
  total,
  claseFila,
}: {
  columnas: ColumnaTabla<T>[]
  filas: T[]
  filaKey: (f: T) => string
  total?: ReactNode[]
  claseFila?: (f: T) => string
}) {
  const alinear = (a?: 'left' | 'right') => (a === 'right' ? 'text-right' : 'text-left')
  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-outline-variant">
            {columnas.map((c) => (
              <th key={c.header} scope="col" className={`whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-wide text-on-surface-variant ${alinear(c.align)}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={filaKey(f)} className={`border-b border-outline-variant ${claseFila?.(f) ?? ''}`}>
              {columnas.map((c) => (
                <td key={c.header} className={`px-2 py-1.5 tabular-nums text-on-surface ${alinear(c.align)}`}>
                  {c.render(f)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {total && (
          <tfoot>
            <tr className="border-t border-outline-variant font-semibold">
              {total.map((t, i) => (
                <td key={i} className={`px-2 py-1.5 tabular-nums text-on-surface ${alinear(columnas[i]?.align)}`}>
                  {t}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

/** Fecha local (no UTC) en formato ISO, para que la leyenda no cambie de día por la zona horaria. */
function fechaLocalHoy(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const botonSecundario =
  'rounded-md border border-outline-variant bg-tile px-2.5 py-1.5 text-xs font-medium text-on-surface hover:border-outline-variant hover:bg-surface-container-low disabled:opacity-50'

/**
 * Marco común de las gráficas exportables: título, unidades, corte, leyenda,
 * conmutador gráfica/tabla, descarga PNG/SVG y "Agregar al reporte".
 * Todo lo que está dentro del área exportable sale en la imagen; los controles no.
 */
export function ChartFrame({
  graficaId,
  titulo,
  subtitulo,
  periodo,
  etiquetaPeriodo,
  leyenda,
  tabla,
  nota,
  origen = { tipo: 'demo' },
  ayuda,
  fichaId,
  children,
}: {
  graficaId: string
  titulo: string
  /** Unidades y corte, p. ej. "Saldo insoluto en pesos (MXN) · cierre de agosto 2026". */
  subtitulo: string
  periodo: string
  etiquetaPeriodo: string
  leyenda?: ElementoLeyenda[]
  tabla: ReactNode
  /** Nota que sí sale en la imagen exportada (pie de gráfica). */
  nota?: string
  /** Origen de los datos: de demostración (por defecto) u oficial con su fuente. */
  origen?: { tipo: 'demo' } | { tipo: 'oficial'; fuente: string } | { tipo: 'simulacion' }
  /** Indicación de uso en pantalla; no se exporta. */
  ayuda?: string
  /** Ficha técnica del indicador que muestra la gráfica (botón ⓘ, no se exporta). */
  fichaId?: string
  children: ReactNode
}) {
  const areaRef = useRef<HTMLDivElement>(null)
  const [vista, setVista] = useState<'grafica' | 'tabla'>('grafica')
  const [exportando, setExportando] = useState<FormatoImagen | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { alternarEnReporte, estaEnReporte } = useAppState()
  const enReporte = estaEnReporte(graficaId, periodo)

  async function descargar(formato: FormatoImagen) {
    if (!areaRef.current) return
    setExportando(formato)
    setError(null)
    try {
      await exportarNodoComoImagen(areaRef.current, formato, nombreArchivo(titulo, etiquetaPeriodo, vista))
    } catch {
      setError('No se pudo generar la imagen. Intenta de nuevo o usa la vista de tabla.')
    } finally {
      setExportando(null)
    }
  }

  const tituloId = `titulo-${graficaId}`

  return (
    <section aria-labelledby={tituloId} className="rounded-lg border border-outline-variant bg-tile shadow-panel">
      <div ref={areaRef} className="bg-tile p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1">
              <h2 id={tituloId} className="text-sm font-semibold text-on-surface">
                {titulo}
              </h2>
              {fichaId && (
                <span {...{ [ATRIBUTO_NO_EXPORTAR]: true }}>
                  <FichaBoton fichaId={fichaId} />
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-on-surface-variant">{subtitulo}</p>
          </div>
          <div {...{ [ATRIBUTO_NO_EXPORTAR]: true }} className="flex flex-wrap items-center gap-1.5">
            <div role="radiogroup" aria-label="Vista" className="flex gap-0.5 rounded-md bg-surface-container-high p-0.5">
              {(['grafica', 'tabla'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={vista === v}
                  onClick={() => setVista(v)}
                  className={`rounded px-2.5 py-1 text-xs font-medium ${vista === v ? 'bg-tile text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
                >
                  {v === 'grafica' ? 'Gráfica' : 'Tabla'}
                </button>
              ))}
            </div>
            <button type="button" className={botonSecundario} onClick={() => descargar('png')} disabled={exportando !== null}>
              {exportando === 'png' ? 'Generando…' : 'PNG'}
            </button>
            <button type="button" className={botonSecundario} onClick={() => descargar('svg')} disabled={exportando !== null}>
              {exportando === 'svg' ? 'Generando…' : 'SVG'}
            </button>
            <Link
              to={`/reportes/seccion/${encodeURIComponent(graficaId)}?p=${encodeURIComponent(periodo)}`}
              className={botonSecundario}
              title="Vista previa institucional con PDF y Excel"
            >
              PDF / Excel
            </Link>
            <button
              type="button"
              aria-pressed={enReporte}
              onClick={() => alternarEnReporte({ graficaId, titulo, periodo, etiquetaPeriodo })}
              className={`${botonSecundario} ${enReporte ? 'border-outline-variant bg-primary-container text-primary' : ''} flex items-center gap-1`}
            >
              {enReporte && <IconCheck width={12} height={12} />}
              {enReporte ? 'En el reporte' : 'Agregar al reporte'}
            </button>
          </div>
        </div>

        {leyenda && leyenda.length > 1 && vista === 'grafica' && (
          <div className="mb-3">
            <Leyenda items={leyenda} />
          </div>
        )}

        {ayuda && vista === 'grafica' && (
          <p {...{ [ATRIBUTO_NO_EXPORTAR]: true }} className="mb-2 text-[11px] text-on-surface-variant">
            {ayuda}
          </p>
        )}

        {vista === 'grafica' ? children : tabla}

        <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-outline-variant pt-2 text-[10.5px] text-on-surface-variant">
          <span>
            {origen.tipo === 'simulacion' ? (
              <>
                <span className="font-semibold uppercase tracking-wide">Simulación · escenario hipotético</span> · Con datos de
                demostración; no es una obligación contractual
              </>
            ) : origen.tipo === 'oficial' ? (
              <>
                <span className="font-semibold uppercase tracking-wide">Dato oficial publicado</span> · Fuente: {origen.fuente}
              </>
            ) : (
              <>
                <span className="font-semibold uppercase tracking-wide">Demostración · datos no oficiales</span> · Fuente: prototipo
                Deuda Pública SAFIN (datos simulados)
              </>
            )}
            {nota ? ` · ${nota}` : ''}
          </span>
          <span>Generado el {formatDateLong(fechaLocalHoy())}</span>
        </div>
      </div>
      {error && (
        <p role="alert" className="px-5 pb-4 text-xs text-error">
          {error}
        </p>
      )}
    </section>
  )
}
