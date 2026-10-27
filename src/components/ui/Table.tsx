import type { ReactNode } from 'react'
import { DataTable as DsDataTable, type DataTableColumn } from '@ds/index'

export interface Column<T> {
  key: string
  header: string
  align?: 'left' | 'right' | 'center'
  render: (row: T) => ReactNode
  width?: string
  /** Información secundaria que se oculta en anchos reducidos. */
  hideBelow?: 'medium' | 'expanded'
}

/**
 * Adaptador al DataTable del design system. Con `onRowClick`, la primera columna se vuelve
 * el encabezado de fila y un botón (accesible con teclado) que ejecuta la acción de la fila.
 */
export function DataTable<T>({
  columns,
  rows,
  onRowClick,
  rowLabel,
  rowKey,
  caption,
  activeRowKey,
  emptyMessage = 'No hay registros para los filtros seleccionados.',
}: {
  columns: Column<T>[]
  rows: T[]
  onRowClick?: (row: T) => void
  /** Texto accesible de la acción de fila (p. ej. "Ver detalle"). */
  rowLabel?: string
  rowKey: (row: T) => string
  caption: string
  activeRowKey?: string
  emptyMessage?: string
}) {
  const cols: DataTableColumn<T>[] = columns.map((c, i) => ({
    id: c.key,
    header: c.header,
    align: c.align === 'right' ? 'end' : 'start',
    width: c.width,
    hideBelow: c.hideBelow,
    rowHeader: i === 0,
    cell: (row: T) =>
      i === 0 && onRowClick ? (
        <button type="button" className="min-w-[9rem] text-left font-semibold text-primary underline-offset-2 hover:underline" onClick={() => onRowClick(row)}>
          {c.render(row)}
          {rowLabel && <span className="ds-visually-hidden"> · {rowLabel}</span>}
        </button>
      ) : (
        <span className={`whitespace-nowrap ${c.align === 'right' ? 'tabular-nums' : ''}`}>{c.render(row)}</span>
      ),
  }))
  return (
    <DsDataTable
      columns={cols}
      rows={rows}
      rowKey={rowKey}
      caption={caption}
      captionHidden
      activeRowKey={activeRowKey}
      empty={<span className="text-on-surface-variant">{emptyMessage}</span>}
    />
  )
}
