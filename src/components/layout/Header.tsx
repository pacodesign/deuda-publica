import { Link, useLocation } from 'react-router-dom'
import { getModuleTitle } from '@/utils/routeTitles'
import { useAppState } from '@/context/AppStateContext'
import { CORTES } from '@/data'
import { IconUser } from '@/components/icons'

export function Header() {
  const location = useLocation()
  const { usuario, corteSistema, seleccionReporte } = useAppState()
  const corte = CORTES.find((c) => c.id === corteSistema)
  const title = getModuleTitle(location.pathname)

  return (
    <header data-no-imprimir className="flex items-center justify-between border-b border-outline-variant bg-tile px-6 py-3.5">
      <div>
        <h1 className="text-base font-semibold text-on-surface">{title}</h1>
        <p className="text-xs text-on-surface-variant">
          Información actualizada al{' '}
          <span className="font-medium text-on-surface">{corte?.label.toLowerCase()}</span>
        </p>
      </div>

      <div className="flex items-center gap-4">
        {seleccionReporte.length > 0 && (
          <Link
            to="/reportes/ejecutivo"
            className="rounded-full bg-primary-container px-3 py-1.5 text-xs font-medium text-primary ring-1 ring-inset ring-primary-container hover:bg-primary-container"
            title={seleccionReporte.map((e) => `${e.titulo} · ${e.etiquetaPeriodo}`).join('\n')}
          >
            Para reporte: {seleccionReporte.length}
          </Link>
        )}
        <div className="hidden sm:flex items-center gap-2 rounded-full bg-surface-container-high px-3 py-1.5 text-xs text-on-surface-variant">
          <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
          Corte activo: {corte?.label}
        </div>
        <div className="flex items-center gap-2.5 border-l border-outline-variant pl-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container text-primary">
            <IconUser width={16} height={16} />
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="text-xs font-medium text-on-surface">{usuario.nombre}</div>
            <div className="text-[11px] text-on-surface-variant">{usuario.rol}</div>
          </div>
        </div>
      </div>
    </header>
  )
}
