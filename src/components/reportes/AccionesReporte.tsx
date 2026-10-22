import { useState } from 'react'
import type { Workbook } from 'exceljs'
import { descargarLibro } from '@/utils/excel'

/** Botones de salida: PDF (impresión del navegador) y Excel. No se imprimen. */
export function AccionesReporte({
  nombreArchivo,
  construirExcel,
  deshabilitado = false,
}: {
  nombreArchivo: string
  construirExcel: () => Promise<Workbook>
  deshabilitado?: boolean
}) {
  const [generando, setGenerando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function excel() {
    setGenerando(true)
    setError(null)
    try {
      await descargarLibro(await construirExcel(), nombreArchivo)
    } catch {
      setError('No se pudo generar el Excel. Intenta de nuevo.')
    } finally {
      setGenerando(false)
    }
  }

  return (
    <div data-no-imprimir className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => window.print()}
        disabled={deshabilitado}
        className="rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        Imprimir / guardar PDF
      </button>
      <button
        type="button"
        onClick={excel}
        disabled={deshabilitado || generando}
        className="rounded-md border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50"
      >
        {generando ? 'Generando Excel…' : 'Descargar Excel'}
      </button>
      {error && (
        <span role="alert" className="text-xs text-red-700">
          {error}
        </span>
      )}
    </div>
  )
}
