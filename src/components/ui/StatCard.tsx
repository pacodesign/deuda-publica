import type { ReactNode } from 'react'
import { Divider, Text, Tile, type TileSpan } from '@ds/index'

/** KPI (tile del bento): etiqueta, cifra en headline, ayuda y detalle opcional. Va dentro de un BentoGrid. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  detail,
  span = 3,
  spanMedium,
}: {
  label: string
  value: string
  hint?: string
  icon?: ReactNode
  detail?: ReactNode
  span?: TileSpan
  spanMedium?: 1 | 2 | 3 | 4 | 5 | 6
}) {
  return (
    <Tile span={span} spanMedium={spanMedium} padding="dense" as="div">
      <div className="flex items-start justify-between gap-2">
        <Text variant="label-large" color="on-surface-variant" as="h3">
          {label}
        </Text>
        {icon}
      </div>
      <div className="flex flex-col gap-1">
        <Text variant="headline-small" as="p" className="tabular-nums" style={{ fontWeight: 'var(--md-ref-weight-semibold)' }}>
          {value}
        </Text>
        {hint && (
          <Text variant="body-small" color="on-surface-variant">
            {hint}
          </Text>
        )}
      </div>
      {detail && (
        <>
          <Divider />
          <Text variant="body-small" color="on-surface-variant" as="div">
            {detail}
          </Text>
        </>
      )}
    </Tile>
  )
}
