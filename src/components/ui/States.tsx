import type { ReactNode } from 'react'
import { Alert, CircularProgress, EmptyState as DsEmptyState, Tag, Text } from '@ds/index'

export function EmptyState({ title, description, icon = 'inbox' }: { title: string; description?: string; icon?: string }) {
  return <DsEmptyState icon={icon} title={title} description={description} headingLevel={2} />
}

export function LoadingState({ label = 'Cargando información…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center" aria-busy="true">
      <CircularProgress label={label} />
      <Text variant="body-medium" color="on-surface-variant">
        {label}
      </Text>
    </div>
  )
}

/** Aviso en página: Alert del design system (icono + color + texto, nunca solo color). */
export function InlineNotice({
  tone = 'info',
  title,
  bordered = true,
  children,
}: {
  tone?: 'info' | 'warning' | 'success' | 'error'
  title?: ReactNode
  bordered?: boolean
  children: ReactNode
}) {
  return (
    <Alert tone={tone} title={title} bordered={bordered}>
      {children}
    </Alert>
  )
}

export function SimulatedDataNotice() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tag label="Demostración · datos no oficiales" icon="science" tone="warning" />
      <Text variant="body-small" color="on-surface-variant">
        Cifras simuladas para validar la experiencia; no corresponden a registros de SAFIN.
      </Text>
    </div>
  )
}
