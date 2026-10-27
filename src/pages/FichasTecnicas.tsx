import { Card, CardHeader } from '@/components/ui/Card'
import { InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { FichaContenido } from '@/components/ui/FichaTecnica'
import { FICHAS_TECNICAS } from '@/data'

export default function FichasTecnicas() {
  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-xs text-on-surface-variant">
        Definición, fórmula, fuente y periodicidad de cada indicador del prototipo. También puedes abrir cada ficha desde el
        ícono ⓘ junto al indicador.
      </p>
      <InlineNotice tone="warning">
        Las fichas son una propuesta basada en las reglas de cálculo del handover y en la validación del 13 de octubre.
        Ninguna está validada por SAFIN.
      </InlineNotice>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {FICHAS_TECNICAS.map((f) => (
          <Card key={f.id}>
            <CardHeader title={f.nombre} subtitle={`${f.tipo} · ${f.unidad}`} />
            <FichaContenido ficha={f} />
          </Card>
        ))}
      </div>
      <SimulatedDataNotice />
    </div>
  )
}
