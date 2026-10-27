import { BentoGrid, Text, Tile } from '@ds/index'
import { InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { FichaContenido } from '@/components/ui/FichaTecnica'
import { FICHAS_TECNICAS } from '@/data'

export default function FichasTecnicas() {
  return (
    <div className="flex flex-col gap-6">
      <Text variant="body-medium" color="on-surface-variant" className="max-w-2xl">
        Definición, fórmula, fuente y periodicidad de cada indicador del prototipo. También puedes abrir cada ficha desde el
        ícono ⓘ junto al indicador.
      </Text>
      <InlineNotice tone="warning">
        Las fichas son una propuesta basada en las reglas de cálculo del handover y en la validación del 13 de octubre.
        Ninguna está validada por SAFIN.
      </InlineNotice>
      <BentoGrid>
        {FICHAS_TECNICAS.map((f) => (
          <Tile key={f.id} span={6} title={f.nombre} subtitle={`${f.tipo} · ${f.unidad}`} icon="function">
            <FichaContenido ficha={f} />
          </Tile>
        ))}
      </BentoGrid>
      <SimulatedDataNotice />
    </div>
  )
}
