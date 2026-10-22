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
    <header data-no-imprimir className="flex items-center justify-between border-b border-ink-200 bg-white px-6 py-3.5">
      <div>
        <h1 className="text-base font-semibold text-ink-900">{title}</h1>
        <p className="text-xs text-ink-500">
          Información actualizada al{' '}
          <span className="font-medium text-ink-700">{corte?.label.toLowerCase()}</span>
        </p>
      </div>

      <div className="flex items-center gap-4">
        {seleccionReporte.length > 0 && (
          <Link
            to="/reportes/ejecutivo"
            className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-800 ring-1 ring-inset ring-brand-100 hover:bg-brand-100"
            title={seleccionReporte.map((e) => `${e.titulo} · ${e.etiquetaPeriodo}`).join('\n')}
          >
            Para reporte: {seleccionReporte.length}
          </Link>
        )}
        <div className="hidden sm:flex items-center gap-2 rounded-full bg-ink-100 px-3 py-1.5 text-xs text-ink-600">
          <span className="h-1.5 w-1.5 rounded-full bg-accent-green" />
          Corte activo: {corte?.label}
        </div>
        <div className="flex items-center gap-2.5 border-l border-ink-200 pl-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-brand-700">
            <IconUser width={16} height={16} />
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="text-xs font-medium text-ink-900">{usuario.nombre}</div>
            <div className="text-[11px] text-ink-500">{usuario.rol}</div>
          </div>
        </div>
      </div>
    </header>
  )
}
