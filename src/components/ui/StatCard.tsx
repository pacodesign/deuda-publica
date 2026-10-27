import type { ReactNode } from 'react'

export function StatCard({
  label,
  value,
  hint,
  tone = 'neutral',
  icon,
  detail,
}: {
  label: string
  value: string
  hint?: string
  tone?: 'neutral' | 'positive' | 'warning'
  icon?: ReactNode
  detail?: ReactNode
}) {
  const toneClass =
    tone === 'positive' ? 'text-secondary' : tone === 'warning' ? 'text-tertiary' : 'text-on-surface'

  return (
    <div className="rounded-lg border border-outline-variant bg-tile p-4 shadow-panel">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-on-surface-variant">{label}</span>
        {icon && <span className="text-on-surface-variant">{icon}</span>}
      </div>
      <div className={`mt-2 text-2xl font-semibold tabular-nums ${toneClass}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-on-surface-variant">{hint}</div>}
      {detail && <div className="mt-2 border-t border-outline-variant pt-2 text-xs text-on-surface-variant">{detail}</div>}
    </div>
  )
}
