import { useSearchParams } from 'react-router-dom'
import { useEstadoMunicipal } from './useEstadoMunicipal'
import { VistaCoordinador } from './VistaCoordinador'
import { VistaEnlace } from './VistaEnlace'

type Rol = 'coordinador' | 'enlace'

/**
 * Captura municipal (C01). Flujo conceptual para validar con SAFIN.
 * Parámetros de la URL: rol, municipio y mes (no se usa "periodo" para no
 * mezclarlo con el periodo compartido de la plataforma).
 */
export default function CapturaMunicipal() {
  const [params, setParams] = useSearchParams()
  const api = useEstadoMunicipal()
  const rol: Rol = params.get('rol') === 'enlace' ? 'enlace' : 'coordinador'
  const municipio = params.get('municipio')
  const mes = params.get('mes')

  const fijar = (clave: string, valor: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set(clave, valor)
        return next
      },
      { replace: true },
    )

  return (
    <div className="space-y-6">
      <div role="note" data-no-imprimir className="rounded-md border-2 border-dashed border-warning bg-warning-container px-4 py-3 text-sm text-on-warning-container">
        <strong>Flujo conceptual · hipótesis por validar con SAFIN.</strong> No es un proceso aprobado: la periodicidad mensual, los
        campos y el rol del Enlace municipal están por confirmar. No hay correo ni servidor: lo capturado se guarda solo en este
        navegador.
      </div>

      <div className="flex flex-col gap-1 text-xs" data-no-imprimir>
        <span className="font-medium text-on-surface-variant" id="rol-label">
          Rol simulado
        </span>
        <div role="radiogroup" aria-labelledby="rol-label" className="flex w-fit gap-1 rounded-md bg-surface-container-high p-0.5">
          {(
            [
              ['coordinador', 'Coordinador SAFIN'],
              ['enlace', 'Enlace municipal'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={rol === id}
              onClick={() => fijar('rol', id)}
              className={`rounded px-3 py-1.5 text-xs font-medium ${rol === id ? 'bg-tile text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {rol === 'coordinador' ? (
        <VistaCoordinador api={api} mes={mes} setMes={(m) => fijar('mes', m)} />
      ) : (
        <VistaEnlace api={api} municipio={municipio} mes={mes} setMunicipio={(m) => fijar('municipio', m)} setMes={(m) => fijar('mes', m)} />
      )}
    </div>
  )
}
