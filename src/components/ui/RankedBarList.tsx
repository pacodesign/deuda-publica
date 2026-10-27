import { Link } from 'react-router-dom'
import { formatCurrency } from '@/utils/format'
import type { DesgloseItem } from '@/data'

/** Lista de barras; con `enlace`, cada clave lleva a su vista de detalle (p. ej. el explorador filtrado). */
export function RankedBarList({ items, enlace }: { items: DesgloseItem[]; enlace?: (item: DesgloseItem) => string | undefined }) {
  const max = Math.max(...items.map((i) => i.saldo), 1)
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.clave}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            {enlace?.(item) ? (
              <Link to={enlace(item)!} className="font-medium text-primary underline-offset-2 hover:underline">
                {item.clave}
              </Link>
            ) : (
              <span className="font-medium text-on-surface">{item.clave}</span>
            )}
            <span className="tabular-nums text-on-surface-variant">
              {formatCurrency(item.saldo)} · {item.porcentaje.toFixed(1)}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-container-highest">
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${Math.max((item.saldo / max) * 100, 2)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
