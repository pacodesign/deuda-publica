import { useNavigate } from 'react-router-dom'
import { Button, Tag, Text } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { InlineNotice } from '@/components/ui/States'
import { DocumentoImprimible, fechaGeneracionHoy } from '@/components/reportes/DocumentoImprimible'
import { CuerpoReporteMock, DescargaDemo, EstadoReporteBadge } from '@/components/reportes/CatalogoVisual'
import { CATALOGO_VISUAL, CORTE_DEMO, ENTE_DEMO, ETIQUETA_TIPO, previaMock, type ReporteVisual } from '@/data/reportes/visual'
import { NOMBRE_PENDIENTE } from '@/data/reportes/plantilla'

export const AVISO_DEMO = 'Esta es una previsualización de demostración. Las cifras y el contenido son demo y no constituyen un reporte institucional validado.'

/**
 * Vista previa DEMO de un reporte institucional sin generador en el prototipo (iteración visual). Estructura
 * formal aproximada con datos demo centralizados; no es una generación institucional.
 */
export default function VistaPreviaReporteMock({ reporte }: { reporte: ReporteVisual }) {
  const navigate = useNavigate()
  const previa = previaMock(reporte.id)!
  return (
    <div className="flex flex-col gap-5">
      <div className="ds-no-print flex flex-col gap-3" data-no-imprimir>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Button variant="text" size="small" icon="arrow_back" href="/reportes" className="-ml-3 self-start">
              Volver al catálogo
            </Button>
            <Text variant="label-large" color="on-surface-variant">
              {reporte.codigo}
            </Text>
            <Text variant="headline-small" as="h2">
              {reporte.nombre}
            </Text>
            <div className="flex flex-wrap items-center gap-2">
              <Tag label={ETIQUETA_TIPO[reporte.tipo]} tone="neutral" icon="account_balance" />
              <EstadoReporteBadge estado={reporte.estado} />
              <Tag label="No oficial" tone="warning" icon="block" />
              <Text variant="body-small" color="on-surface-variant">
                {reporte.periodicidad}
              </Text>
            </div>
          </div>
        </div>
        <section aria-label="Acciones de la vista previa" className="flex flex-wrap items-end gap-3">
          <Select label="Cambiar de reporte" value={reporte.id} onChange={(e) => {
            const r = CATALOGO_VISUAL.find((x) => x.id === e.target.value)
            if (r) navigate(r.rutaFuncional ?? `/reportes/${r.id}`)
          }}>
            {CATALOGO_VISUAL.filter((x) => x.tipo === 'institucional').map((x) => (
              <option key={x.id} value={x.id}>
                {x.codigo} · {x.nombre}
              </option>
            ))}
          </Select>
          <Select label="Periodo (demo)" value="2T2026" onChange={() => undefined}>
            <option value="2T2026">Segundo trimestre 2026 (demo)</option>
          </Select>
          <DescargaDemo reporte={reporte} variante="tonal" />
        </section>
        <InlineNotice tone="warning" title="Previsualización de demostración">
          {AVISO_DEMO}
        </InlineNotice>
      </div>

      <DocumentoImprimible
        orientacion="horizontal"
        meta={{
          titulo: `${reporte.codigo} · ${reporte.nombre}`,
          periodo: CORTE_DEMO,
          corte: '30 de junio de 2026 (demo)',
          generado: fechaGeneracionHoy(),
          fuente: `Datos DEMO centralizados del prototipo · ${ENTE_DEMO}`,
          estado: 'Demo visual · no oficial · pendiente de validación',
          advertencias: [AVISO_DEMO, 'Moneda: pesos mexicanos (MXN). Cifras ilustrativas, coherentes entre los reportes de este catálogo.'],
          notasMetodologicas: previa.notas,
          firmantes: previa.firmantes
            ? [
                { cargo: 'Elaboró · Dirección de Deuda Pública (demo)', nombre: NOMBRE_PENDIENTE },
                { cargo: 'Revisó (demo)', nombre: NOMBRE_PENDIENTE },
                { cargo: 'Autorizó (demo)', nombre: NOMBRE_PENDIENTE },
              ]
            : [],
        }}
      >
        <CuerpoReporteMock previa={previa} />
      </DocumentoImprimible>
    </div>
  )
}
