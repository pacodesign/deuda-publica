import { BentoGrid, Button, Card, Divider, Icon, Tag, Text, Tile } from '@ds/index'
import { SimulatedDataNotice } from '@/components/ui/States'
import { useAppState } from '@/context/AppStateContext'
import { BLOQUES_DISPONIBLES } from '@/data/reportes/bloques'
import { CATALOGO_REPORTES, ESTADO_VALIDACION, ETIQUETA_ESTRUCTURA, type EntradaCatalogo } from '@/data/reportes/catalogo'
import { serializarPeriodo } from '@/utils/periodos'

function EtiquetaEstructura({ r }: { r: EntradaCatalogo }) {
  const e = ETIQUETA_ESTRUCTURA[r.estructura]
  return <Tag label={e.texto} tone={e.tono} icon={e.icono} />
}

function Dato({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-on-surface-variant">{k}</dt>
      <dd className="mt-0.5 text-[13px] text-on-surface">{children}</dd>
    </div>
  )
}

/** Ficha de un reporte con generador: qué es, contra qué se contrasta, su estado y cómo exportarlo. */
function FichaReporte({ r, extra }: { r: EntradaCatalogo; extra?: string }) {
  return (
    <Card as="article" variant="outlined" className="flex h-full flex-col gap-4" aria-labelledby={`rep-${r.id}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-nested bg-primary-container text-on-primary-container">
          <Icon name={r.tipo === 'institucional' ? 'description' : r.tipo === 'tecnico' ? 'fact_check' : 'playlist_add_check'} />
        </span>
        <div className="min-w-0">
          <Text variant="label-large" color="on-surface-variant">
            {r.formato}
          </Text>
          <Text variant="title-medium" as="h3" id={`rep-${r.id}`}>
            {r.nombre}
          </Text>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <EtiquetaEstructura r={r} />
        <Tag label="Borrador · no validado" icon="edit_note" tone="warning" />
      </div>
      <Text variant="body-small" color="on-surface-variant">
        {r.descripcion}
      </Text>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Dato k="Periodicidad">{r.periodicidad}</Dato>
        <Dato k="Unidades">{r.unidades}</Dato>
        <Dato k="Documento de referencia">{r.documentoFuente ?? 'Sin formato oficial equivalente'}</Dato>
        <Dato k="Exportación">{r.exportaciones.length ? r.exportaciones.join(' y ') : 'No disponible'}</Dato>
      </dl>
      {r.faltantes.length > 0 && (
        <details className="text-[13px]">
          <summary className="cursor-pointer font-medium text-on-surface-variant">Pendientes de validación ({r.faltantes.length})</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-on-surface-variant">
            {r.faltantes.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <Button variant="tonal" icon={r.tipo === 'ejecutivo' ? 'playlist_add_check' : 'preview'} href={r.ruta!}>
          {r.tipo === 'ejecutivo' ? 'Armar y previsualizar' : r.tipo === 'tecnico' ? 'Abrir reporte técnico' : `Previsualizar ${r.formato}`}
        </Button>
        {extra && (
          <Text variant="body-small" color="on-surface-variant" as="span">
            {extra}
          </Text>
        )}
      </div>
    </Card>
  )
}

/**
 * Catálogo de reportes: institucionales (contrastados con los documentos de SAFIN) y ejecutivos
 * (propios del prototipo). Los formatos identificados sin generador se listan aparte, sin presentarlos como disponibles.
 */
export default function CatalogoReportes() {
  const { periodo, seleccionReporte } = useAppState()
  const periodoId = serializarPeriodo(periodo)
  const institucionales = CATALOGO_REPORTES.filter((r) => r.tipo === 'institucional' && r.ruta)
  const pendientes = CATALOGO_REPORTES.filter((r) => r.estructura === 'no-implementado')
  const ejecutivo = CATALOGO_REPORTES.find((r) => r.id === 'ejecutivo')!
  const tecnicos = CATALOGO_REPORTES.filter((r) => r.tipo === 'tecnico' && r.ruta)

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Text variant="body-medium" color="on-surface-variant" className="max-w-3xl">
          Encuentra, previsualiza y exporta documentos con las mismas cifras de la plataforma. Cada reporte indica contra qué
          documento de SAFIN se contrasta y su estado de validación.
        </Text>
        <div className="flex flex-wrap items-center gap-2">
          <Tag label={ESTADO_VALIDACION} icon="edit_note" tone="warning" />
          <Text variant="body-small" color="on-surface-variant" as="span">
            Ningún documento del prototipo está autorizado; todos salen como BORRADOR / NO OFICIAL.
          </Text>
        </div>
      </div>

      <section aria-labelledby="titulo-institucionales" className="flex flex-col gap-3">
        <Text variant="title-medium" as="h2" id="titulo-institucionales">
          Reportes institucionales
        </Text>
        <BentoGrid as="ul">
          {institucionales.map((r) => (
            <li key={r.id} className="col-span-full flex md:col-span-3 xl:col-span-6">
              <FichaReporte r={r} />
            </li>
          ))}
        </BentoGrid>

        <BentoGrid>
          <Tile
            variant="tonal"
            as="section"
            aria-labelledby="titulo-pendientes"
            title={<span id="titulo-pendientes">Formatos identificados en los archivos de SAFIN · pendientes de definición</span>}
            headingLevel={3}
            icon="pending"
            subtitle="Hojas del libro trimestral de SAFIN sin generador en el prototipo. No se pueden previsualizar ni exportar todavía."
          >
            <ul className="divide-y divide-outline-variant">
              {pendientes.map((r) => (
                <li key={r.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 md:flex-row md:items-start md:gap-6">
                  <div className="md:w-[34%]">
                    <Text variant="title-small" as="h4">
                      {r.formato}
                    </Text>
                    <Text variant="body-small" color="on-surface-variant">
                      {r.nombre}
                    </Text>
                    <div className="mt-1.5">
                      <EtiquetaEstructura r={r} />
                    </div>
                  </div>
                  <dl className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                    <Dato k="Datos disponibles en el prototipo">{r.datosDisponibles.length ? r.datosDisponibles.join('; ') : 'Ninguno'}</Dato>
                    <Dato k="Faltantes">{r.faltantes.join('; ')}</Dato>
                  </dl>
                </li>
              ))}
            </ul>
          </Tile>
        </BentoGrid>
      </section>

      <section aria-labelledby="titulo-ejecutivos" className="flex flex-col gap-3">
        <Text variant="title-medium" as="h2" id="titulo-ejecutivos">
          Reportes ejecutivos
        </Text>
        <BentoGrid>
          <div className="col-span-full flex md:col-span-6 xl:col-span-5">
            <FichaReporte r={ejecutivo} extra={seleccionReporte.length ? `${seleccionReporte.length} elementos seleccionados` : 'Agrega gráficas desde cada pantalla'} />
          </div>
          <Tile
            span={7}
            spanMedium={6}
            as="section"
            aria-labelledby="titulo-secciones"
            title={<span id="titulo-secciones">Secciones exportables</span>}
            headingLevel={3}
            icon="picture_as_pdf"
            subtitle="Cada sección se previsualiza y exporta por separado (PDF y Excel) con el periodo actual"
          >
            <ul className="divide-y divide-outline-variant">
              {BLOQUES_DISPONIBLES.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-1.5">
                  <Text variant="body-medium" as="span">
                    {b.titulo}
                  </Text>
                  <Button variant="text" size="small" trailingIcon="arrow_forward" href={`/reportes/seccion/${encodeURIComponent(b.id)}?p=${encodeURIComponent(periodoId)}`}>
                    Previsualizar<span className="ds-visually-hidden"> {b.titulo}</span>
                  </Button>
                </li>
              ))}
            </ul>
            <Divider />
            <Text variant="body-small" color="on-surface-variant">
              Secciones sin formato oficial; mismas fuentes de cálculo que sus pantallas.
            </Text>
          </Tile>
        </BentoGrid>
      </section>

      <section aria-labelledby="titulo-tecnicos" className="flex flex-col gap-3">
        <Text variant="title-medium" as="h2" id="titulo-tecnicos">
          Reportes técnicos del circuito mensual
        </Text>
        <Text variant="body-small" color="on-surface-variant">
          Usan las versiones técnicas guardadas en Operación mensual. Información técnica local del prototipo: no son formatos oficiales ni están
          validados por SAFIN.
        </Text>
        <BentoGrid>
          {tecnicos.map((r) => (
            <div key={r.id} className="col-span-full flex md:col-span-6 xl:col-span-5">
              <FichaReporte r={r} />
            </div>
          ))}
        </BentoGrid>
      </section>

      <SimulatedDataNotice />
    </div>
  )
}
