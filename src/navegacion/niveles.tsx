import { Icon } from '@ds/index'

/**
 * Niveles de la jerarquía de deuda: deuda total → banco → crédito → disposición.
 * Cada nivel tiene un icono y un nombre fijos para distinguirlos en tablas, encabezados y enlaces.
 */
export const NIVELES = {
  banco: { icono: 'account_balance', nombre: 'Banco' },
  credito: { icono: 'request_quote', nombre: 'Crédito' },
  disposicion: { icono: 'account_tree', nombre: 'Disposición' },
} as const

export type Nivel = keyof typeof NIVELES

/** Marcador de nivel: icono + nombre del nivel (texto visible, no solo icono). */
export function MarcaNivel({ nivel, children }: { nivel: Nivel; children?: React.ReactNode }) {
  const n = NIVELES[nivel]
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon name={n.icono} size={18} className="text-on-surface-variant" />
      {children ?? n.nombre}
    </span>
  )
}
