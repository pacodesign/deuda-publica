import type { ReactNode } from 'react'
import { Tag, Text, Tile } from '@ds/index'
import { FichaBoton } from '@/components/ui/FichaTecnica'

export interface Lectura {
  queMide: string
  periodo: string
  interpretacion: string
  fuente: string
  fuenteUrl?: string
  limitaciones: string
}

/** La interpretación permanece visible también cuando se consulta la tabla. */
export function LecturaIndicador({ lectura, children }: { lectura: Lectura; children?: ReactNode }) {
  return (
    <div className="space-y-3 text-[13px] [overflow-wrap:anywhere]">
      <p className="text-on-surface"><strong>Cómo leerlo: </strong>{lectura.interpretacion}</p>
      <p className="text-on-surface-variant"><strong>Límite: </strong>{lectura.limitaciones}</p>
      <details className="rounded-nested border border-outline-variant px-3 py-2">
        <summary className="cursor-pointer font-medium text-primary">Definición, periodo y fuente</summary>
        <dl className="mt-3 space-y-3">
          <div><dt className="font-medium text-on-surface-variant">Qué mide</dt><dd>{lectura.queMide}</dd></div>
          <div><dt className="font-medium text-on-surface-variant">Periodo que representa</dt><dd>{lectura.periodo}</dd></div>
          <div><dt className="font-medium text-on-surface-variant">Fuente</dt><dd>
            {lectura.fuenteUrl ? <a className="text-primary underline" href={lectura.fuenteUrl} target="_blank" rel="noreferrer">{lectura.fuente} ↗</a> : lectura.fuente}
          </dd></div>
        </dl>
        {children && <div className="mt-3 border-t border-outline-variant pt-3">{children}</div>}
      </details>
    </div>
  )
}

export function IndicadorEstrategico({ nombre, valor, contexto, origen, lectura, fichaId }: {
  nombre: string
  valor: string
  contexto: string
  origen: 'demostracion' | 'estimacion' | 'simulacion'
  lectura: Lectura
  fichaId?: string
}) {
  const etiquetas = { demostracion: 'Calculado · datos de demostración', estimacion: 'Estimación · no oficial', simulacion: 'Simulación · no oficial' }
  return (
    <Tile span={4} spanMedium={6} as="section">
      <div className="flex items-start justify-between gap-2">
        <Text variant="title-small" as="h2">{nombre}</Text>
        {fichaId && <FichaBoton fichaId={fichaId} />}
      </div>
      <Text variant="headline-small" as="p" className="tabular-nums" style={{ fontSize: 'clamp(1.125rem, 2vw, 1.5rem)' }}>{valor}</Text>
      <Text variant="body-small" color="on-surface-variant">{contexto}</Text>
      <Tag label={etiquetas[origen]} icon="science" tone="info" />
      <LecturaIndicador lectura={lectura} />
    </Tile>
  )
}
