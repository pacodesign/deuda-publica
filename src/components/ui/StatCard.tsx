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
    tone === 'positive' ? 'text-accent-green' : tone === 'warning' ? 'text-accent-amber' : 'text-ink-900'

  return (
    <div className="rounded-lg border border-ink-200 bg-white p-4 shadow-panel">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-ink-500">{label}</span>
        {icon && <span className="text-ink-400">{icon}</span>}
      </div>
      <div className={`mt-2 text-2xl font-semibold tabular-nums ${toneClass}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-ink-500">{hint}</div>}
      {detail && <div className="mt-2 border-t border-ink-100 pt-2 text-xs text-ink-600">{detail}</div>}
    </div>
  )
}
