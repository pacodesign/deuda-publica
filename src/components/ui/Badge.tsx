import { Tag } from '@ds/index'
import type { EstatusCredito } from '@/types'

const ESTATUS: Record<EstatusCredito, { tone: 'success' | 'warning' | 'neutral'; icon: string }> = {
  Vigente: { tone: 'success', icon: 'check_circle' },
  'Próximo a vencer': { tone: 'warning', icon: 'schedule' },
  Liquidado: { tone: 'neutral', icon: 'task_alt' },
}

/** Estatus del crédito: Tag con icono y texto (nunca solo color). */
export function EstatusBadge({ estatus }: { estatus: EstatusCredito }) {
  return <Tag label={estatus} tone={ESTATUS[estatus].tone} icon={ESTATUS[estatus].icon} />
}

export function Badge({ children, tone = 'neutral', icon }: { children: string; tone?: 'neutral' | 'brand'; icon?: string }) {
  return <Tag label={children} tone={tone === 'brand' ? 'primary' : 'neutral'} icon={icon} />
}
