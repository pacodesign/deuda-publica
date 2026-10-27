import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './DataTable.module.css';

export type SortDirection = 'asc' | 'desc';

export interface DataTableColumn<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Ordenable: el encabezado se vuelve botón y anuncia `aria-sort`. */
  sortable?: boolean;
  align?: 'start' | 'end';
  /** Ancho sugerido (CSS), p. ej. `'9rem'`. */
  width?: string;
  /** Ocultar la columna por debajo de este ancho (información secundaria). */
  hideBelow?: 'medium' | 'expanded';
  /** La celda identifica la fila (se pinta como `<th scope="row">`). */
  rowHeader?: boolean;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Título de la tabla. Obligatorio (accesible); `captionHidden` lo oculta visualmente. */
  caption: string;
  captionHidden?: boolean;
  sort?: { columnId: string; direction: SortDirection };
  onSortChange?: (columnId: string, direction: SortDirection) => void;
  /** Se muestra en lugar del cuerpo si no hay filas. */
  empty?: ReactNode;
  /** Resalta una fila (p. ej. la seleccionada). */
  activeRowKey?: string;
  className?: string;
}

/**
 * Tabla de datos densa (patrón M3 data table). `<table>` semántica con caption y encabezados ordenables.
 * En anchos reducidos la tabla se desplaza dentro de su propia región enfocable (la página no se desborda).
 */
export function DataTable<T>({ columns, rows, rowKey, caption, captionHidden, sort, onSortChange, empty, activeRowKey, className }: DataTableProps<T>) {
  const hide = (c: DataTableColumn<T>) => c.hideBelow && styles[`hide-${c.hideBelow}`];
  return (
    <div className={cx(styles.scroller, className)} role="region" aria-label={caption} tabIndex={0}>
      <table className={styles.table}>
        <caption className={captionHidden ? 'ds-visually-hidden' : styles.caption}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.columnId === c.id;
              const ariaSort = c.sortable ? (active ? (sort!.direction === 'asc' ? 'ascending' : 'descending') : 'none') : undefined;
              return (
                <th key={c.id} scope="col" aria-sort={ariaSort} style={c.width ? { width: c.width } : undefined} className={cx(c.align === 'end' && styles.end, hide(c))}>
                  {c.sortable && onSortChange ? (
                    <button
                      type="button"
                      className={cx(styles.sortBtn, 'ds-state-layer', active && styles.sorted)}
                      onClick={() => onSortChange(c.id, active && sort!.direction === 'asc' ? 'desc' : 'asc')}
                    >
                      {c.header}
                      <Icon name={active ? (sort!.direction === 'asc' ? 'arrow_upward' : 'arrow_downward') : 'unfold_more'} size={18} className={styles.sortIcon} />
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty ? (
            <tr>
              <td colSpan={columns.length} className={styles.emptyCell}>{empty}</td>
            </tr>
          ) : (
            rows.map((r) => {
              const key = rowKey(r);
              return (
                <tr key={key} className={cx(activeRowKey === key && styles.active)}>
                  {columns.map((c) => {
                    const Cell = c.rowHeader ? 'th' : 'td';
                    return (
                      <Cell key={c.id} scope={c.rowHeader ? 'row' : undefined} className={cx(c.align === 'end' && styles.end, hide(c))}>
                        {c.cell(r)}
                      </Cell>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
