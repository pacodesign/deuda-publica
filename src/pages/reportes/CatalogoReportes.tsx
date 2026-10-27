import { BentoGrid, Card, Icon, Tag, Text } from '@ds/index'
import { useNavigate } from 'react-router-dom'
import { SimulatedDataNotice } from '@/components/ui/States'
import { REPORTES } from '@/data'

export default function CatalogoReportes() {
  const navigate = useNavigate()
  return (
    <div className="flex flex-col gap-6">
      <Text variant="body-medium" color="on-surface-variant" className="max-w-2xl">
        Reutiliza la información consolidada para preparar reportes institucionales a partir de los datos ya
        cargados en la plataforma.
      </Text>

      <BentoGrid as="ul">
        {REPORTES.map((r) => (
          <li key={r.id} className="col-span-full flex md:col-span-3 xl:col-span-6">
            <Card as="button" variant="elevated" interactive className="flex w-full flex-col gap-3 text-left" onClick={() => navigate(`/reportes/${r.id}`)}>
              <span className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-nested bg-primary-container text-on-primary-container">
                  <Icon name="description" />
                </span>
                <Icon name="chevron_right" className="text-on-surface-variant" />
              </span>
              <Text variant="title-medium" as="span">
                {r.nombre}
              </Text>
              <span className="flex flex-wrap items-center gap-2">
                <Tag label={r.formato} tone="primary" />
                <Tag label={r.periodicidad} icon="event_repeat" />
              </span>
              <Text variant="body-small" color="on-surface-variant" as="span">
                {r.descripcion}
              </Text>
            </Card>
          </li>
        ))}
      </BentoGrid>

      <SimulatedDataNotice />
    </div>
  )
}
