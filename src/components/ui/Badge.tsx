import type { ReactNode } from 'react'
import type { EstatusCredito } from '@/types'

const ESTATUS_STYLES: Record<EstatusCredito, string> = {
  Vigente: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  'Próximo a vencer': 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
  Liquidado: 'bg-ink-100 text-ink-600 ring-1 ring-inset ring-ink-200',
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
      ? 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100'
      : 'bg-ink-100 text-ink-600 ring-1 ring-inset ring-ink-200'
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>
}
