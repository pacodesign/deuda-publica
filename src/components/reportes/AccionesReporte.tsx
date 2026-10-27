import { useState } from 'react'
import type { Workbook } from 'exceljs'
import { Alert, Button } from '@ds/index'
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
    <div data-no-imprimir className="ds-no-print flex flex-wrap items-center gap-2">
      <Button icon="print" onClick={() => window.print()} disabled={deshabilitado}>
        Imprimir / guardar PDF
      </Button>
      <Button variant="outlined" icon="table_view" onClick={excel} disabled={deshabilitado || generando}>
        {generando ? 'Generando Excel…' : 'Descargar Excel'}
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  )
}
