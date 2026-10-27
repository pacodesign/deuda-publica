import { useEffect, useRef, type ReactNode } from 'react'
import { IconButton, Text } from '@ds/index'
import styles from './PanelLateral.module.css'

/**
 * Panel lateral derecho (hoja modal) con tokens del design system: `<dialog>` nativo con foco atrapado,
 * Esc y backdrop. Para detalles y fichas técnicas; la navegación usa el Drawer del design system.
 */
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
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className={styles.panel}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <div className={styles.superficie}>
          <div className={styles.encabezado}>
            <div className="min-w-0">
              <Text variant="title-large" as="h2">
                {title}
              </Text>
              {subtitle && (
                <Text variant="body-medium" color="on-surface-variant">
                  {subtitle}
                </Text>
              )}
            </div>
            <IconButton icon="close" label="Cerrar" onClick={onClose} />
          </div>
          <div className={styles.cuerpo}>{children}</div>
        </div>
      )}
    </dialog>
  )
}
