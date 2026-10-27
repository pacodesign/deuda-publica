import type { ReactNode } from 'react'
import { IconInfo, IconAlert, IconCheck, IconFolder } from '@/components/icons'

export function EmptyState({ title, description, icon }: { title: string; description?: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-outline-variant bg-surface-container-low/60 py-12 text-center">
      <div className="text-outline">{icon ?? <IconFolder width={28} height={28} />}</div>
      <div className="text-sm font-medium text-on-surface">{title}</div>
      {description && <div className="max-w-sm text-xs text-on-surface-variant">{description}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Cargando información…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-outline-variant bg-tile py-14 text-center">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-outline-variant border-t-brand-600" />
      <div className="text-sm text-on-surface-variant">{label}</div>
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
    info: { wrap: 'bg-primary-container text-primary ring-1 ring-inset ring-primary-container', icon: <IconInfo width={16} height={16} /> },
    warning: { wrap: 'bg-warning-container text-on-warning-container ring-1 ring-inset ring-warning/30', icon: <IconAlert width={16} height={16} /> },
    success: { wrap: 'bg-success-container text-on-success-container ring-1 ring-inset ring-success/30', icon: <IconCheck width={16} height={16} /> },
    error: { wrap: 'bg-error-container text-error ring-1 ring-inset ring-error/30', icon: <IconAlert width={16} height={16} /> },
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
    <p className="text-[11px] text-on-surface-variant">
      <span className="font-semibold uppercase tracking-wide">Demostración · datos no oficiales.</span> Cifras simuladas para
      validar la experiencia; no corresponden a registros de SAFIN.
    </p>
  )
}
