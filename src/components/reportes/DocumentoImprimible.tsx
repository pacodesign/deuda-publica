import type { ReactNode } from 'react'
import type { MetadatosReporte } from '@/utils/excel'

/**
 * Hoja de documento para vista previa e impresión a PDF. Siempre lleva BORRADOR:
 * la identidad institucional, las firmas y la autorización final las valida SAFIN.
 */
export function DocumentoImprimible({
  meta,
  orientacion = 'vertical',
  firmantes = [],
  children,
}: {
  meta: MetadatosReporte
  orientacion?: 'vertical' | 'horizontal'
  firmantes?: string[]
  children: ReactNode
}) {
  return (
    <article className="documento-imprimible relative mx-auto max-w-[1100px] rounded-lg border border-ink-200 bg-white p-8 shadow-panel">
      <style>{`@page { size: letter ${orientacion === 'horizontal' ? 'landscape' : 'portrait'}; margin: 12mm; }`}</style>
      <div className="marca-agua" aria-hidden>
        <span>BORRADOR · NO OFICIAL</span>
      </div>

      <header className="relative flex items-start gap-5 border-b-2 border-brand-800 pb-4">
        <div className="flex h-16 w-28 shrink-0 items-center justify-center rounded border border-dashed border-ink-300 px-2 text-center text-[9px] leading-tight text-ink-400">
          Imagen institucional pendiente de autorización
        </div>
        <div className="flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-600">Gobierno del Estado de Campeche</p>
          <p className="text-[11px] uppercase tracking-wide text-ink-500">Secretaría de Administración y Finanzas · Tesorería</p>
          <h1 className="mt-1.5 text-base font-semibold text-ink-900">{meta.titulo}</h1>
        </div>
        <span className="shrink-0 rounded border border-brand-800 px-2 py-1 text-[11px] font-bold tracking-wide text-brand-800">BORRADOR</span>
      </header>

      <dl className="relative mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-3">
        {[
          ['Periodo', meta.periodo],
          ['Corte de saldos', meta.corte],
          ['Fecha de generación', meta.generado],
          ['Estado de validación', meta.estado],
          ['Fuente', meta.fuente],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-[10px] font-medium uppercase tracking-wide text-ink-400">{k}</dt>
            <dd className="text-ink-800">{v}</dd>
          </div>
        ))}
      </dl>

      {meta.advertencias.length > 0 && (
        <ul className="relative mt-4 space-y-0.5 rounded-md bg-amber-50 px-3 py-2 text-[11px] text-amber-900 ring-1 ring-inset ring-amber-200">
          {meta.advertencias.map((a) => (
            <li key={a}>• {a}</li>
          ))}
        </ul>
      )}

      <div className="relative mt-6 space-y-6">{children}</div>

      {firmantes.length > 0 && (
        <section className="no-cortar relative mt-10 grid grid-cols-1 gap-8 sm:grid-cols-3">
          {firmantes.map((f) => (
            <div key={f} className="text-center">
              <div className="h-12 border-b border-ink-400" />
              <div className="mt-1.5 text-xs text-ink-700">{f}</div>
              <div className="text-[10px] italic text-ink-400">Firma pendiente de autorización</div>
            </div>
          ))}
        </section>
      )}

      <footer className="relative mt-8 border-t border-ink-200 pt-2 text-[10px] text-ink-500">
        Documento generado por el prototipo Deuda Pública. BORRADOR: no es un documento oficial ni sustituye la información
        validada por SAFIN. El origen de las cifras (demostración u oficial) se indica en las advertencias.
      </footer>
    </article>
  )
}

export function fechaGeneracionHoy(): string {
  return new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
}
