import type { ReactNode } from 'react'
import { Icon, Tag, Text } from '@ds/index'
import { UNIVERSOS, type Universo } from '@/navegacion/universos'

/** Etiqueta del universo de deuda que se consulta (icono + texto, nunca solo color). */
export function UniversoTag({ universo }: { universo: Universo }) {
  if (universo === 'ninguno') return null
  const u = UNIVERSOS[universo]
  return <Tag label={`Universo: ${u.etiqueta}`} icon={u.icono} tone={u.tono} />
}

/** Explicación completa del universo: qué incluye y qué no, para no leerlo como consolidado de otro. */
export function AvisoUniverso({ universo, accion }: { universo: Exclude<Universo, 'ninguno'>; accion?: ReactNode }) {
  const u = UNIVERSOS[universo]
  return (
    <section
      aria-label={`Universo consultado: ${u.etiqueta}`}
      className="flex flex-wrap items-start gap-3 rounded-tile border border-outline-variant bg-surface-container-low px-4 py-3"
    >
      <Icon name={u.icono} className="mt-0.5 shrink-0 text-primary" />
      <div className="flex min-w-[240px] flex-1 flex-col gap-0.5">
        <Text variant="title-small" as="p">
          Estás consultando: {u.etiqueta}
        </Text>
        <Text variant="body-small" color="on-surface-variant">
          {u.alcance} <strong className="font-medium text-on-surface">{u.excluye}</strong>
        </Text>
      </div>
      {accion}
    </section>
  )
}
