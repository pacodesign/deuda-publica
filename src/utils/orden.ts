/** Orden de tablas analíticas: serializable en la URL y aplicable a cualquier tabla con `sortValue`. */

export interface OrdenTabla {
  columnId: string
  direction: 'asc' | 'desc'
}

interface ColumnaOrdenable<T> {
  key: string
  sortValue?: (row: T) => number | string
}

/** Orden serializable para la URL: `saldo:desc`. */
export const ordenDesdeTexto = (texto: string | null): OrdenTabla | undefined => {
  const [columnId, direction] = (texto ?? '').split(':')
  return columnId && (direction === 'asc' || direction === 'desc') ? { columnId, direction } : undefined
}
export const ordenATexto = (o: OrdenTabla) => `${o.columnId}:${o.direction}`

/** Ordena filas con el `sortValue` de la columna; textos en español (localeCompare). Función pura. */
export function ordenarFilas<T>(rows: T[], columns: ColumnaOrdenable<T>[], orden?: OrdenTabla): T[] {
  const col = orden && columns.find((c) => c.key === orden.columnId && c.sortValue)
  if (!orden || !col) return rows
  const signo = orden.direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const va = col.sortValue!(a)
    const vb = col.sortValue!(b)
    const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'es')
    return cmp * signo
  })
}

