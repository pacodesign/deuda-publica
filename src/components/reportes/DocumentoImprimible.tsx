import type { ReactNode } from 'react'
import type { MetadatosReporte } from '@/utils/excel'
import { LEYENDA_SIMULACION } from '@/data/simulacion/tipos'
import { ENCABEZADO_GOBIERNO, ENCABEZADO_SAFIN, ESPACIOS_LOGOTIPO, FIRMA_PENDIENTE, LEYENDA_BORRADOR } from '@/data/reportes/plantilla'

/**
 * Plantilla institucional para vista previa e impresión a PDF. Siempre BORRADOR / NO OFICIAL:
 * logotipos, firmas y autorización final los valida SAFIN; aquí solo hay espacios reservados.
 */
export function DocumentoImprimible({
  meta,
  orientacion = 'vertical',
  simulacion = false,
  children,
}: {
  meta: MetadatosReporte
  orientacion?: 'vertical' | 'horizontal'
  /** Simulación DEMO (IT07): sin encabezado institucional ni espacios de logotipos; leyenda de simulación. */
  simulacion?: boolean
  children: ReactNode
}) {
  const leyenda = simulacion ? LEYENDA_SIMULACION : LEYENDA_BORRADOR
  const firmantes = simulacion ? [] : (meta.firmantes ?? [])
  const notas = meta.notasMetodologicas ?? []
  return (
    <article className="documento-imprimible ds-papel relative mx-auto w-full max-w-[1100px] rounded-tile bg-tile p-8 shadow-ds-1 max-sm:p-4">
      {/* Márgenes de página con leyenda y numeración (Chrome imprime los recuadros de margen de @page). */}
      <style>{`@page { size: letter ${orientacion === 'horizontal' ? 'landscape' : 'portrait'}; margin: 14mm 12mm 16mm;
        @bottom-left { content: "${leyenda} · ${meta.titulo.replace(/"/g, '')}"; font-size: 8px; color: var(--md-sys-color-primary, #9F2241); }
        @bottom-right { content: "Página " counter(page) " de " counter(pages); font-size: 8px; color: var(--md-sys-color-on-surface-variant, #53565A); } }`}</style>
      <div className="marca-agua" aria-hidden>
        <span>{simulacion ? 'SIMULACIÓN' : LEYENDA_BORRADOR}</span>
      </div>

      <header className="relative flex flex-wrap items-start gap-4 border-b-2 border-primary pb-4">
        {!simulacion && <div className="flex shrink-0 gap-2">
          {ESPACIOS_LOGOTIPO.map((l) => (
            <div key={l} className="flex h-16 w-24 items-center justify-center rounded border border-dashed border-outline-variant px-1.5 text-center text-[8.5px] leading-tight text-on-surface-variant">
              {l}
              <br />
              pendiente de autorización
            </div>
          ))}
        </div>}
        <div className="min-w-0 flex-1">
          {simulacion ? (
            <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface">Prototipo Deuda Pública · simulación operativa DEMO</p>
          ) : (
            <>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface">{ENCABEZADO_GOBIERNO}</p>
              <p className="text-[11px] uppercase tracking-wide text-on-surface-variant">{ENCABEZADO_SAFIN}</p>
            </>
          )}
          <h1 className="mt-1.5 text-base font-semibold text-on-surface">{meta.titulo}</h1>
        </div>
        <span className="shrink-0 rounded border border-primary px-2 py-1 text-[11px] font-bold tracking-wide text-primary">{leyenda}</span>
      </header>

      <dl className="relative mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-3">
        {[
          ['Periodo', meta.periodo],
          ['Fecha de corte', meta.corte],
          ['Fecha de generación', meta.generado],
          ['Estado de validación', meta.estado],
          ['Fuente', meta.fuente],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-[10px] font-medium uppercase tracking-wide text-on-surface-variant">{k}</dt>
            <dd className="text-on-surface">{v}</dd>
          </div>
        ))}
      </dl>

      {meta.advertencias.length > 0 && (
        <ul className="relative mt-4 space-y-0.5 rounded-md bg-warning-container px-3 py-2 text-[11px] text-on-warning-container ring-1 ring-inset ring-warning/30">
          {meta.advertencias.map((a) => (
            <li key={a}>• {a}</li>
          ))}
        </ul>
      )}

      <div className="relative mt-6 space-y-6">{children}</div>

      {notas.length > 0 && (
        <section className="no-cortar relative mt-8 border-t border-outline-variant pt-3">
          <h2 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Notas metodológicas</h2>
          <ol className="list-decimal space-y-0.5 pl-4 text-[10.5px] text-on-surface-variant">
            {notas.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
        </section>
      )}

      {firmantes.length > 0 && (
        <section className="no-cortar relative mt-10 grid grid-cols-1 gap-8 sm:grid-cols-3" aria-label="Firmantes">
          {firmantes.map((f, i) => (
            <div key={`${f.cargo}-${i}`} className="text-center">
              <div className="flex h-12 items-end justify-center border-b border-outline pb-1 text-[9px] italic text-on-surface-variant">{FIRMA_PENDIENTE}</div>
              <div className="mt-1.5 text-xs font-medium text-on-surface">{f.nombre}</div>
              <div className="text-[11px] text-on-surface-variant">{f.cargo}</div>
            </div>
          ))}
        </section>
      )}

      <footer className="relative mt-8 border-t border-outline-variant pt-2 text-[10px] text-on-surface-variant">
        {simulacion
          ? `Documento generado por el prototipo Deuda Pública · ${LEYENDA_SIMULACION}. Crédito, contrato, tasas y solicitudes hipotéticos: no es un reporte institucional ni oficial.`
          : `Documento generado por el prototipo Deuda Pública · ${LEYENDA_BORRADOR}: no sustituye la información validada por SAFIN. Sin logotipos, firmas ni autorizaciones; el origen de las cifras se indica en las advertencias.`}
      </footer>
    </article>
  )
}

export function fechaGeneracionHoy(): string {
  return new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
}
