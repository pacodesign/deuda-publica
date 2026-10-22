import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { SimulatedDataNotice } from '@/components/ui/States'
import { IconFileText, IconChevronRight } from '@/components/icons'
import { REPORTES } from '@/data'

export default function CatalogoReportes() {
  return (
    <div className="space-y-6">
      <p className="max-w-2xl text-xs text-ink-500">
        Reutiliza la información consolidada para preparar reportes institucionales a partir de los datos ya
        cargados en la plataforma.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {REPORTES.map((r) => (
          <Link key={r.id} to={`/reportes/${r.id}`}>
            <Card className="h-full transition-colors hover:border-brand-300">
              <div className="flex items-start justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                  <IconFileText width={18} height={18} />
                </div>
                <IconChevronRight width={16} height={16} className="mt-1 text-ink-300" />
              </div>
              <div className="mt-3 text-sm font-semibold text-ink-900">{r.nombre}</div>
              <div className="mt-1 flex items-center gap-2">
                <Badge tone="brand">{r.formato}</Badge>
                <Badge>{r.periodicidad}</Badge>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-500">{r.descripcion}</p>
            </Card>
          </Link>
        ))}
      </div>

      <SimulatedDataNotice />
    </div>
  )
}
