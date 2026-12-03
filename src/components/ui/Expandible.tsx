import { useId, useState, type ReactNode } from 'react'
import { Button } from '@ds/index'

/**
 * Contenido secundario colapsado por defecto, con un botón "Más información / Menos información"
 * (aria-expanded + aria-controls). Al imprimir se muestra siempre.
 */
export function Expandible({
  children,
  abiertoInicial = false,
  etiquetaAbrir = 'Más información',
  etiquetaCerrar = 'Menos información',
}: {
  children: ReactNode
  abiertoInicial?: boolean
  etiquetaAbrir?: string
  etiquetaCerrar?: string
}) {
  const [abierto, setAbierto] = useState(abiertoInicial)
  const id = useId()
  return (
    <div className="flex flex-col gap-3">
      <div className="-ml-3 print:hidden">
        <Button
          variant="text"
          size="small"
          trailingIcon={abierto ? 'expand_less' : 'expand_more'}
          aria-expanded={abierto}
          aria-controls={id}
          onClick={() => setAbierto((v) => !v)}
        >
          {abierto ? etiquetaCerrar : etiquetaAbrir}
        </Button>
      </div>
      {/* La clase controla la visibilidad (display: flex le ganaría al atributo hidden). */}
      <div id={id} hidden={!abierto} className={`${abierto ? 'flex' : 'hidden'} flex-col gap-3 print:!flex`}>
        {children}
      </div>
    </div>
  )
}
