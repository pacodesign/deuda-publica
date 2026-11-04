/**
 * Piezas del catálogo visual de reportes (iteración visual · mock UI): tarjeta, insignia de estado, descarga
 * DEMO simulada y vista previa formal con datos demo. Nada aquí genera archivos institucionales.
 */
import { useState } from 'react'
import { Button, Card, Dialog, Icon, Tag, Text, useSnackbar } from '@ds/index'
import { ETIQUETA_ESTADO_VISUAL, ETIQUETA_TIPO, type EstadoReporteVisual, type PreviaMock, type ReporteVisual, type TablaMock } from '@/data/reportes/visual'

export const MENSAJE_DESCARGA_DEMO = 'Descarga demo simulada. La generación institucional real está pendiente de implementación.'

export function EstadoReporteBadge({ estado }: { estado: EstadoReporteVisual }) {
  const tono = estado === 'disponible-prototipo' ? 'info' : estado === 'demo-visual' ? 'neutral' : 'warning'
  const icono = estado === 'disponible-prototipo' ? 'check_circle' : estado === 'demo-visual' ? 'visibility' : estado === 'preliminar' ? 'construction' : 'edit_note'
  return <Tag label={ETIQUETA_ESTADO_VISUAL[estado]} tone={tono} icon={icono} />
}

/** Botón «Descargar» con diálogo PDF / Excel (demo). Solo muestra un aviso: no genera ni descarga archivos. */
export function DescargaDemo({ reporte, variante = 'outlined' }: { reporte: Pick<ReporteVisual, 'codigo' | 'nombre'>; variante?: 'outlined' | 'text' | 'tonal' }) {
  const [abierto, setAbierto] = useState(false)
  const avisar = useSnackbar()
  const elegir = (formato: 'PDF' | 'Excel') => {
    setAbierto(false)
    avisar(`${formato} · ${reporte.codigo}: ${MENSAJE_DESCARGA_DEMO}`)
  }
  return (
    <>
      <Button variant={variante} size="small" icon="download" onClick={() => setAbierto(true)} aria-label={`Descargar ${reporte.codigo}`}>
        Descargar
      </Button>
      <Dialog
        open={abierto}
        onClose={() => setAbierto(false)}
        icon="download"
        headline={`Descargar ${reporte.codigo}`}
        actions={
          <Button variant="text" onClick={() => setAbierto(false)}>
            Cancelar
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Text variant="body-medium" color="on-surface-variant">
            {reporte.nombre}. Las descargas de esta vista son una simulación: no se genera ningún archivo institucional.
          </Text>
          <div className="flex flex-wrap gap-2">
            <Button variant="tonal" icon="picture_as_pdf" onClick={() => elegir('PDF')}>
              Descargar PDF (demo)
            </Button>
            <Button variant="tonal" icon="table_view" onClick={() => elegir('Excel')}>
              Descargar Excel (demo)
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  )
}

/** Tarjeta del catálogo: lectura rápida y dos acciones. */
export function ReporteCard({ r }: { r: ReporteVisual }) {
  const href = r.rutaFuncional ?? `/reportes/${r.id}`
  return (
    <Card as="article" variant="outlined" className="flex h-full w-full flex-col gap-3" aria-labelledby={`tarjeta-${r.id}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-nested bg-primary-container text-on-primary-container" aria-hidden>
          <Icon name={r.icono} />
        </span>
        <div className="min-w-0">
          <Text variant="label-large" color="on-surface-variant">
            {r.codigo}
          </Text>
          <Text variant="title-medium" as="h3" id={`tarjeta-${r.id}`}>
            {r.nombre}
          </Text>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Tag label={ETIQUETA_TIPO[r.tipo]} tone="neutral" icon={r.tipo === 'institucional' ? 'account_balance' : r.tipo === 'tecnico' ? 'fact_check' : 'insights'} />
        <EstadoReporteBadge estado={r.estado} />
      </div>
      <Text variant="body-small" color="on-surface-variant" className="line-clamp-3">
        {r.descripcion}
      </Text>
      <Text variant="body-small" className="flex items-center gap-1.5">
        <Icon name="event_repeat" size={18} className="text-on-surface-variant" />
        {r.periodicidad}
      </Text>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <Button variant="filled" size="small" icon="preview" href={href} aria-label={`Previsualizar ${r.codigo}`}>
          Previsualizar
        </Button>
        <DescargaDemo reporte={r} />
      </div>
    </Card>
  )
}

const formatear = (v: string | number | null, monetaria: boolean) =>
  v === null ? '—' : typeof v === 'number' ? (monetaria ? `$${v.toLocaleString('es-MX')}` : v.toLocaleString('es-MX')) : v

function TablaReporteMock({ t }: { t: TablaMock }) {
  const m = new Set(t.monetarias ?? [])
  return (
    <div className="flex flex-col gap-1">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t.titulo}>
        <table className="w-full min-w-[40rem] border-collapse text-[12px]">
          <caption className="pb-1 text-left text-[12px] font-semibold text-on-surface">{t.titulo}</caption>
          <thead>
            <tr className="border-b-2 border-primary bg-surface-container-high">
              {t.columnas.map((c, i) => (
                <th key={c} scope="col" className={`px-2 py-1.5 text-[11px] font-semibold ${m.has(i) ? 'text-right' : 'text-left'}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.filas.map((f, i) => (
              <tr key={i} className="border-b border-divider-tabla">
                {f.map((v, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className="whitespace-pre px-2 py-1.5 text-left font-medium">
                      {formatear(v, false)}
                    </th>
                  ) : (
                    <td key={j} className={`px-2 py-1.5 tabular-nums ${m.has(j) ? 'text-right' : ''}`}>
                      {formatear(v, m.has(j))}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
          {t.total && (
            <tfoot>
              <tr className="border-t-2 border-outline font-semibold">
                {t.total.map((v, j) => (
                  <td key={j} className={`px-2 py-1.5 tabular-nums ${m.has(j) ? 'text-right' : ''}`}>
                    {formatear(v, m.has(j))}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {t.nota && <p className="text-[11px] text-on-surface-variant">{t.nota}</p>}
    </div>
  )
}

/** Cuerpo de la previsualización demo: indicadores, tablas y textos. */
export function CuerpoReporteMock({ previa }: { previa: PreviaMock }) {
  return (
    <>
      {previa.secciones.map((s) => (
        <section key={s.titulo} className="no-cortar flex flex-col gap-3" aria-label={s.titulo}>
          <h2 className="border-b border-outline-variant pb-1 text-sm font-semibold">{s.titulo}</h2>
          {s.indicadores && (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {s.indicadores.map((i) => (
                <div key={i.etiqueta} className="rounded-nested border border-outline-variant px-3 py-2">
                  <dt className="text-[11px] text-on-surface-variant">{i.etiqueta}</dt>
                  <dd className="text-base font-semibold tabular-nums">{i.valor}</dd>
                  {i.detalle && <dd className="text-[11px] text-on-surface-variant">{i.detalle}</dd>}
                </div>
              ))}
            </dl>
          )}
          {s.tabla && <TablaReporteMock t={s.tabla} />}
          {s.texto && <p className="text-[12px]">{s.texto}</p>}
        </section>
      ))}
    </>
  )
}
