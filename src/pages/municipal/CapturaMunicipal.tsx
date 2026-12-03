import { useSearchParams } from 'react-router-dom'
import { Button, MessageBanner, SegmentedButton, Text, Tile } from '@ds/index'
import { AvisoUniverso } from '@/components/ui/Universo'
import { EstadoTag } from './EstadoTag'
import type { EstadoCaptura } from '@/data/municipal'
import { useEstadoMunicipal } from './useEstadoMunicipal'
import { VistaCoordinador } from './VistaCoordinador'
import { VistaEnlace } from './VistaEnlace'

const ESTADOS_FLUJO: EstadoCaptura[] = ['sin-iniciar', 'borrador', 'enviado', 'observado', 'corregido', 'validado', 'congelado']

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
        <AvisoUniverso
          universo="municipal"
          accion={
            <Button variant="outlined" size="small" icon="account_balance" href="/">
              Ir a la deuda estatal
            </Button>
          }
        />
      </div>

      <div data-no-imprimir className="ds-no-print">
        <MessageBanner level="advertencia" title="Flujo conceptual · hipótesis por validar con SAFIN">
          No es un proceso aprobado: la periodicidad mensual, los campos y el rol del Enlace municipal están por confirmar. No hay
          correo ni servidor: lo capturado se guarda solo en este navegador.
        </MessageBanner>
      </div>

      <Tile as="section" aria-label="Rol de consulta municipal" className="ds-no-print" data-no-imprimir>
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
      </Tile>

      <details className="ds-no-print rounded-tile bg-tile px-4 py-3 text-[13px]" data-no-imprimir>
        <summary className="cursor-pointer font-medium text-on-surface">Cómo funciona esta propuesta (roles, pasos y estados)</summary>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <Text variant="title-small" as="h2">
              Coordinador SAFIN · rol conceptual
            </Text>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-on-surface-variant">
              <li>Abre un mes de reporte.</li>
              <li>Prepara la invitación al enlace (texto; no se envía).</li>
              <li>Revisa cada captura: observa y devuelve, valida o congela la versión.</li>
              <li>Consulta el consolidado mensual y trimestral (solo validadas o congeladas).</li>
            </ol>
          </div>
          <div>
            <Text variant="title-small" as="h2">
              Enlace municipal · rol conceptual
            </Text>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-on-surface-variant">
              <li>Elige municipio y mes abierto (sin autenticación en el prototipo).</li>
              <li>Declara: sin deuda, sin movimientos o con obligaciones.</li>
              <li>Captura cada obligación con su control orientativo.</li>
              <li>Envía (simulado) y atiende observaciones.</li>
            </ol>
          </div>
          <div>
            <Text variant="title-small" as="h2">
              Estados de una captura
            </Text>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ESTADOS_FLUJO.map((e) => (
                <EstadoTag key={e} estado={e} />
              ))}
            </div>
            <Text variant="body-small" color="on-surface-variant" className="mt-2">
              Todo se guarda solo en este navegador. Los montos del escenario de demostración son ficticios y llevan la marca DEMO.
            </Text>
          </div>
        </div>
      </details>

      {rol === 'coordinador' ? (
        <VistaCoordinador api={api} mes={mes} setMes={(m) => fijar('mes', m)} />
      ) : (
        <VistaEnlace api={api} municipio={municipio} mes={mes} setMunicipio={(m) => fijar('municipio', m)} setMes={(m) => fijar('mes', m)} />
      )}
    </div>
  )
}
