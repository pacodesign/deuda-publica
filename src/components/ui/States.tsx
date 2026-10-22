import type { ReactNode } from 'react'
import { IconInfo, IconAlert, IconCheck, IconFolder } from '@/components/icons'

export function EmptyState({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-ink-200 bg-ink-50/60 py-12 text-center">
      <div className="text-ink-300">{icon ?? <IconFolder width={28} height={28} />}</div>
      <div className="text-sm font-medium text-ink-700">{title}</div>
      {description && <div className="max-w-sm text-xs text-ink-500">{description}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Cargando información…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-ink-200 bg-white py-14 text-center">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-ink-200 border-t-brand-600" />
      <div className="text-sm text-ink-500">{label}</div>
    </div>
  )
}

export function InlineNotice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning' | 'success' | 'error'
  children: ReactNode
}) {
  const styles: Record<string, { wrap: string; icon: ReactNode }> = {
    info: { wrap: 'bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-100', icon: <IconInfo width={16} height={16} /> },
    warning: { wrap: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200', icon: <IconAlert width={16} height={16} /> },
    success: { wrap: 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200', icon: <IconCheck width={16} height={16} /> },
    error: { wrap: 'bg-red-50 text-red-800 ring-1 ring-inset ring-red-200', icon: <IconAlert width={16} height={16} /> },
  }
  const s = styles[tone]
  return (
    <div className={`flex items-start gap-2.5 rounded-md px-3.5 py-2.5 text-xs leading-relaxed ${s.wrap}`}>
      <span className="mt-0.5 shrink-0">{s.icon}</span>
      <div>{children}</div>
    </div>
  )
}

export function SimulatedDataNotice() {
  return (
    <p className="text-[11px] text-ink-500">
      <span className="font-semibold uppercase tracking-wide">Demostración · datos no oficiales.</span> Cifras simuladas para
      validar la experiencia; no corresponden a registros de SAFIN.
    </p>
  )
}
