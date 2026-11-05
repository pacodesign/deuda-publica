import { useDesplazable } from '@/shared/useDesplazable'
import { useRef, useState, type ReactNode } from 'react'
import { Alert, Button, SegmentedButton, Tag, Text, Tile, type TileSpan } from '@ds/index'
import { useAppState } from '@/context/AppStateContext'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { ATRIBUTO_NO_EXPORTAR, exportarNodoComoImagen, nombreArchivo, type FormatoImagen } from '@/utils/exportarGrafica'
import { formatDateLong } from '@/utils/format'

export interface ElementoLeyenda {
  color: string
  label: string
}

export function Leyenda({ items }: { items: ElementoLeyenda[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-on-surface-variant" aria-label="Leyenda">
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
  const desplazable = useDesplazable('Tabla de datos (desplazable)')
  return (
    <div className="overflow-x-auto scrollbar-thin" {...desplazable}>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-divider-tabla">
            {columnas.map((c) => (
              <th key={c.header} scope="col" className={`whitespace-nowrap px-2 py-2.5 font-medium text-on-surface-variant ${alinear(c.align)}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={filaKey(f)} className={`border-b border-divider-tabla ${claseFila?.(f) ?? ''}`}>
              {columnas.map((c) => (
                <td key={c.header} className={`px-2 py-2 tabular-nums text-on-surface ${alinear(c.align)}`}>
                  {c.render(f)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {total && (
          <tfoot>
            <tr className="border-t border-divider-tabla font-semibold">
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
  lectura,
  fichaId,
  span = 12,
  spanMedium,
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
  origen?: { tipo: 'demo' } | { tipo: 'oficial' | 'mixto'; fuente: string } | { tipo: 'simulacion' }
  /** Lectura y límites compartidos por la gráfica y su alternativa tabular. */
  lectura?: ReactNode
  /** Indicación de uso en pantalla; no se exporta. */
  ayuda?: string
  /** Ficha técnica del indicador que muestra la gráfica (botón ⓘ, no se exporta). */
  fichaId?: string
  /** Columnas del tile en la rejilla bento (12 = ancho completo). */
  span?: TileSpan
  spanMedium?: 1 | 2 | 3 | 4 | 5 | 6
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

  const origenTag =
    origen.tipo === 'simulacion' ? (
      <Tag label="Simulación · escenario hipotético" icon="science" tone="info" />
    ) : origen.tipo === 'mixto' ? (
      <Tag label="Valores SHCP · referencias calculadas" icon="calculate" tone="info" />
    ) : origen.tipo === 'oficial' ? (
      <Tag label="Dato oficial publicado" icon="verified" tone="success" />
    ) : (
      <Tag label="Demostración · datos no oficiales" icon="science" tone="warning" />
    )

  return (
    <Tile span={span} spanMedium={spanMedium} as="section" aria-labelledby={tituloId} padding="none">
      <div ref={areaRef} className="flex flex-col gap-4 bg-tile p-6 max-sm:p-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <Text variant="title-medium" as="h2" id={tituloId}>
              {titulo}
            </Text>
            {fichaId && (
              <span {...{ [ATRIBUTO_NO_EXPORTAR]: true }}>
                <FichaBoton fichaId={fichaId} />
              </span>
            )}
          </div>
          <Text variant="body-small" color="on-surface-variant">
            {subtitulo}
          </Text>
        </div>

        {lectura}

        <div {...{ [ATRIBUTO_NO_EXPORTAR]: true }} className="flex flex-wrap items-center gap-2">
          <SegmentedButton
            size="small"
            aria-label="Vista"
            options={[
              { value: 'grafica', label: 'Gráfica' },
              { value: 'tabla', label: 'Tabla' },
            ]}
            value={vista}
            onChange={setVista}
          />
          <span className="flex-1" />
          <Button variant="text" size="small" icon="image" onClick={() => descargar('png')} disabled={exportando !== null}>
            {exportando === 'png' ? 'Generando…' : 'PNG'}
          </Button>
          <Button variant="text" size="small" icon="polyline" onClick={() => descargar('svg')} disabled={exportando !== null}>
            {exportando === 'svg' ? 'Generando…' : 'SVG'}
          </Button>
          <Button
            variant="outlined"
            size="small"
            icon="picture_as_pdf"
            href={`/reportes/seccion/${encodeURIComponent(graficaId)}?p=${encodeURIComponent(periodo)}`}
            title="Vista previa institucional con PDF y Excel"
          >
            PDF / Excel
          </Button>
          <Button
            variant="tonal"
            size="small"
            icon={enReporte ? 'check' : 'playlist_add'}
            aria-pressed={enReporte}
            onClick={() => alternarEnReporte({ graficaId, titulo, periodo, etiquetaPeriodo })}
          >
            {enReporte ? 'En el reporte' : 'Agregar al reporte'}
          </Button>
        </div>

        {leyenda && leyenda.length > 1 && vista === 'grafica' && <Leyenda items={leyenda} />}

        {ayuda && vista === 'grafica' && (
          <Text {...{ [ATRIBUTO_NO_EXPORTAR]: true }} variant="body-small" color="on-surface-variant">
            {ayuda}
          </Text>
        )}

        {vista === 'grafica' ? children : tabla}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant pt-3">
          <span className="flex flex-wrap items-center gap-2">
            {origenTag}
            <Text variant="body-small" color="on-surface-variant" as="span">
              {origen.tipo === 'simulacion'
                ? 'Con datos de demostración; no es una obligación contractual'
                : origen.tipo === 'oficial' || origen.tipo === 'mixto'
                  ? `Fuente: ${origen.fuente}`
                  : 'Deuda estatal (Poder Ejecutivo) · fuente: prototipo Deuda Pública SAFIN (datos simulados)'}
              {nota ? ` · ${nota}` : ''}
            </Text>
          </span>
          <Text variant="body-small" color="on-surface-variant" as="span">
            Generado el {formatDateLong(fechaLocalHoy())}
          </Text>
        </div>
      </div>
      {error && (
        <div className="px-6 pb-6">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
    </Tile>
  )
}
