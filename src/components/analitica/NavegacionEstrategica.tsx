import { useLocation } from 'react-router-dom'
import { Button, Text } from '@ds/index'
import { SECCIONES_INTELIGENCIA, subseccionInteligencia } from '@/navegacion/mapa'

const PREGUNTAS: Record<string, string> = {
  alertas: '¿Qué relación guardan la deuda, sus pagos y los compromisos de corto plazo con los ingresos de Campeche?',
  comparativo: '¿Dónde se sitúa Campeche frente a otras entidades bajo la misma definición y medición?',
  costo: '¿Cuánto se ha pagado y cómo se relacionan las tasas al cierre con el costo del periodo?',
  proyeccion: '¿Cómo cambiarían los pagos bajo un supuesto distinto de TIIE y un horizonte elegido?',
}

/** Reutiliza los destinos globales; no añade indicadores al Inicio. */
export function NavegacionEstrategica() {
  const { pathname, search } = useLocation()
  const activo = subseccionInteligencia(pathname, search)
  return (
    <div className="space-y-3">
      <nav aria-label="Alertas, comparativos y proyecciones" className="flex flex-wrap gap-2">
        {SECCIONES_INTELIGENCIA.map((item) => (
          <Button key={item.id} href={item.href} size="small" icon={item.icon} variant={activo === item.id ? 'tonal' : 'text'} aria-current={activo === item.id ? 'page' : undefined}>
            {item.label}
          </Button>
        ))}
      </nav>
      <Text variant="title-medium" as="p">{activo ? PREGUNTAS[activo] : ''}</Text>
    </div>
  )
}
