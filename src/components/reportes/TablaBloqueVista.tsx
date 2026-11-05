import { useDesplazable } from '@/shared/useDesplazable'
import type { Celda, TablaBloque, TipoCelda } from '@/data/reportes/bloques'
import { formatCurrency } from '@/utils/format'

export function formatearCelda(valor: Celda, tipo: TipoCelda): string {
  if (valor === null) return 'Sin dato'
  if (typeof valor === 'string') return valor
  if (tipo === 'moneda') return formatCurrency(valor)
  if (tipo === 'porcentaje') return `${valor.toFixed(1)} %`
  if (tipo === 'decimal') return valor.toFixed(2)
  if (tipo === 'tasa') return `${valor.toFixed(2)} %`
  return String(valor)
}

/** Tabla de un bloque reportable; misma fuente que su gráfica y su hoja de Excel. */
export function TablaBloqueVista({ tabla }: { tabla: TablaBloque }) {
  const alinear = (t: TipoCelda) => (t === 'texto' ? 'text-left' : 'text-right')
  const desplazable = useDesplazable('Tabla del bloque (desplazable)')
  return (
    <div className="overflow-x-auto scrollbar-thin print:overflow-visible" {...desplazable}>
      <table className="tabla-bloque w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-divider-tabla">
            {tabla.columnas.map((c) => (
              <th key={c.header} scope="col" className={`whitespace-nowrap px-2 py-2 font-semibold uppercase tracking-wide text-on-surface-variant ${alinear(c.tipo)}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tabla.filas.map((f, i) => (
            <tr key={i} className={`border-b border-divider-tabla ${f.nivel === 1 ? 'text-on-surface-variant' : 'font-medium text-on-surface'}`}>
              {f.celdas.map((v, j) => (
                <td key={j} className={`px-2 py-1.5 tabular-nums ${alinear(tabla.columnas[j].tipo)}`}>
                  {j === 0 && f.nivel === 1 ? <span className="pl-4">↳ {formatearCelda(v, 'texto')}</span> : formatearCelda(v, tabla.columnas[j].tipo)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {tabla.total && (
          <tfoot>
            <tr className="border-t border-divider-tabla font-semibold text-on-surface">
              {tabla.total.map((v, j) => (
                <td key={j} className={`px-2 py-1.5 tabular-nums ${alinear(tabla.columnas[j].tipo)}`}>
                  {formatearCelda(v, tabla.columnas[j].tipo)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
