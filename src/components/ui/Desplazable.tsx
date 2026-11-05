import type { ReactNode } from 'react'
import { useDesplazable } from '@/shared/useDesplazable'

/** Contenedor con desplazamiento horizontal: enfocable y con nombre solo cuando de verdad se desplaza. */
export function Desplazable({ etiqueta, className = '', children }: { etiqueta: string; className?: string; children: ReactNode }) {
  const d = useDesplazable(etiqueta)
  return (
    <div className={`overflow-x-auto ${className}`} {...d}>
      {children}
    </div>
  )
}
