import type { ReactNode } from 'react'
import { IconX } from '@/components/icons'

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-scrim/30" onClick={onClose} />
      <div className="relative flex h-full w-full max-w-md flex-col bg-tile shadow-xl animate-[slideIn_.18s_ease-out]">
        <div className="flex items-start justify-between border-b border-outline-variant px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-on-surface">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-on-surface-variant">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            aria-label="Cerrar"
          >
            <IconX width={16} height={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 scrollbar-thin">{children}</div>
      </div>
    </div>
  )
}
