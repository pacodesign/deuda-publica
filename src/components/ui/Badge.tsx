import type { ReactNode } from 'react'
import type { EstatusCredito } from '@/types'

const ESTATUS_STYLES: Record<EstatusCredito, string> = {
  Vigente: 'bg-success-container text-on-success-container ring-1 ring-inset ring-success/30',
  'Próximo a vencer': 'bg-warning-container text-on-warning-container ring-1 ring-inset ring-warning/30',
  Liquidado: 'bg-surface-container-high text-on-surface-variant ring-1 ring-inset ring-outline-variant',
}

export function EstatusBadge({ estatus }: { estatus: EstatusCredito }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${ESTATUS_STYLES[estatus]}`}>
      {estatus}
    </span>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'brand' }) {
  const cls =
    tone === 'brand'
      ? 'bg-primary-container text-primary ring-1 ring-inset ring-primary-container'
      : 'bg-surface-container-high text-on-surface-variant ring-1 ring-inset ring-outline-variant'
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>
}
