import { Tag, type TagTone } from '@ds/index'
import type { EstadoCaptura } from '@/data/municipal'
import { etiquetaEstado } from '@/data/municipal/consolidado'

const ESTILO: Record<EstadoCaptura, { tone: TagTone; icon: string }> = {
  'sin-iniciar': { tone: 'neutral', icon: 'radio_button_unchecked' },
  borrador: { tone: 'neutral', icon: 'edit_note' },
  enviado: { tone: 'info', icon: 'send' },
  observado: { tone: 'warning', icon: 'feedback' },
  corregido: { tone: 'info', icon: 'published_with_changes' },
  validado: { tone: 'success', icon: 'check_circle' },
  congelado: { tone: 'primary', icon: 'lock' },
}

/** Estado de una captura municipal: icono + texto (nunca solo color). */
export function EstadoTag({ estado }: { estado: EstadoCaptura }) {
  return <Tag label={etiquetaEstado(estado)} tone={ESTILO[estado].tone} icon={ESTILO[estado].icon} />
}
