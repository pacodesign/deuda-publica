import { formatCurrency } from '@/utils/format'
import type { DesgloseItem } from '@/data'

export function RankedBarList({ items }: { items: DesgloseItem[] }) {
  const max = Math.max(...items.map((i) => i.saldo), 1)
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.clave}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-xs">
            <span className="font-medium text-ink-700">{item.clave}</span>
            <span className="tabular-nums text-ink-500">
              {formatCurrency(item.saldo)} · {item.porcentaje.toFixed(1)}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-ink-100">
            <div
              className="h-2 rounded-full bg-brand-600"
              style={{ width: `${Math.max((item.saldo / max) * 100, 2)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
