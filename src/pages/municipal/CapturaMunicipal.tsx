import { useSearchParams } from 'react-router-dom'
import { MessageBanner, SegmentedButton, Text } from '@ds/index'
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
    <div className="flex flex-col gap-6">
      <div data-no-imprimir className="ds-no-print">
        <MessageBanner level="advertencia" title="Flujo conceptual · hipótesis por validar con SAFIN">
          No es un proceso aprobado: la periodicidad mensual, los campos y el rol del Enlace municipal están por confirmar. No hay
          correo ni servidor: lo capturado se guarda solo en este navegador.
        </MessageBanner>
      </div>

      <div className="ds-no-print flex flex-col gap-1.5" data-no-imprimir>
        <Text variant="label-medium" color="on-surface-variant" id="rol-label">
          Rol simulado
        </Text>
        <SegmentedButton
          aria-labelledby="rol-label"
          options={[
            { value: 'coordinador', label: 'Coordinador SAFIN', icon: 'admin_panel_settings' },
            { value: 'enlace', label: 'Enlace municipal', icon: 'person' },
          ]}
          value={rol}
          onChange={(r) => fijar('rol', r)}
        />
      </div>

      {rol === 'coordinador' ? (
        <VistaCoordinador api={api} mes={mes} setMes={(m) => fijar('mes', m)} />
      ) : (
        <VistaEnlace api={api} municipio={municipio} mes={mes} setMunicipio={(m) => fijar('municipio', m)} setMes={(m) => fijar('mes', m)} />
      )}
    </div>
  )
}
