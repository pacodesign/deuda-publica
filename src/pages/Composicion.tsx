import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BentoGrid, Chip, SegmentedButton, Text, Tile, type TileSpan } from '@ds/index'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { DonaAcreedores, DonaBanca, GraficaDeBloque, leyendaDeBloque } from '@/components/reportes/GraficaDeBloque'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { useAppState } from '@/context/AppStateContext'
import { DISPONIBILIDAD, composicionAcreedorConCreditos, composicionPorCategoria } from '@/data'
import { SUFIJO_CIRCULAR, construirBloque, variante, type BloqueReporte } from '@/data/reportes/bloques'
import { resolverPeriodo, serializarPeriodo } from '@/utils/periodos'

const FICHA_DE_BLOQUE: Record<string, string> = {
  'composicion-banca': 'participacion',
  'composicion-financiamiento': 'participacion',
  'composicion-acreedor': 'participacion',
  'comparativo-saldo-anio-anterior': 'variacion-saldo-dic',
}

type TipoGrafica = 'barras' | 'circular'
const PREFERENCIA = 'deuda-proto:composicion:tipo-grafica'

function leerPreferencia(): TipoGrafica {
  try {
    return window.localStorage.getItem(PREFERENCIA) === 'circular' ? 'circular' : 'barras'
  } catch {
    return 'barras'
  }
}

function Bloque({ bloque, periodoId, ayuda, span = 12 }: { bloque: BloqueReporte; periodoId: string; ayuda?: string; span?: TileSpan }) {
  const v = variante(bloque.id)
  return (
    <ChartFrame
      graficaId={bloque.id}
      span={span}
      spanMedium={6}
      fichaId={FICHA_DE_BLOQUE[v.base]}
      titulo={bloque.titulo}
      subtitulo={bloque.subtitulo}
      periodo={periodoId}
      etiquetaPeriodo={bloque.etiquetaPeriodo}
      leyenda={leyendaDeBloque(bloque.id, bloque.corte)}
      ayuda={ayuda}
      tabla={<TablaBloqueVista tabla={bloque.tabla} />}
    >
      {!v.circular ? (
        <GraficaDeBloque id={bloque.id} corte={bloque.corte} />
      ) : v.base === 'composicion-banca' ? (
        <DonaBanca corte={bloque.corte} />
      ) : (
        <DonaAcreedores key={bloque.corte} corte={bloque.corte} interactiva />
      )}
      <IrAlDesglose base={v.base} corte={bloque.corte} />
    </ChartFrame>
  )
}

/**
 * Acceso contextual del agregado a su desglose en Deuda: cada banco (o tipo de banca) lleva al
 * explorador ya filtrado. No sale en la imagen exportada.
 */
function IrAlDesglose({ base, corte }: { base: string; corte: string }) {
  const navigate = useNavigate()
  const destinos =
    base === 'composicion-acreedor'
      ? composicionAcreedorConCreditos(corte)
          .filter((a) => a.saldo > 0)
          .map((a) => ({ etiqueta: a.acreedor, href: `/deuda?banco=${encodeURIComponent(a.acreedor)}&vista=creditos`, icono: 'account_balance' }))
      : base === 'composicion-banca'
        ? composicionPorCategoria(corte).map((c) => ({ etiqueta: c.clave, href: `/deuda?tipo=${encodeURIComponent(c.clave)}&vista=bancos`, icono: 'category' }))
        : []
  if (destinos.length === 0) return null
  return (
    <nav aria-label="Ver créditos en Deuda" data-export-ignore className="flex flex-wrap items-center gap-2">
      <Text variant="label-medium" color="on-surface-variant" as="span">
        Ver créditos de:
      </Text>
      {destinos.map((d) => (
        <Chip key={d.href} label={d.etiqueta} icon={d.icono} onClick={() => navigate(d.href)} />
      ))}
    </nav>
  )
}

export default function Composicion() {
  const { periodo } = useAppState()
  const [tipo, setTipoEstado] = useState<TipoGrafica>(leerPreferencia)
  const setTipo = (t: TipoGrafica) => {
    setTipoEstado(t)
    try {
      window.localStorage.setItem(PREFERENCIA, t)
    } catch {
      // preferencia solo de este navegador; si no se puede guardar, se usa en la sesión
    }
  }
  const resuelto = useMemo(() => resolverPeriodo(periodo, DISPONIBILIDAD), [periodo])
  const periodoId = serializarPeriodo(periodo)
  const bloques = useMemo(() => {
    const ids = ['composicion-banca', 'composicion-financiamiento', 'composicion-acreedor', 'comparativo-saldo-anio-anterior']
    const conTipo = (id: string) =>
      tipo === 'circular' && (id === 'composicion-banca' || id === 'composicion-acreedor') ? `${id}${SUFIJO_CIRCULAR}` : id
    return Object.fromEntries(ids.map((id) => [id, construirBloque(conTipo(id), periodo)])) as Record<string, BloqueReporte | null>
  }, [periodo, tipo])

  const encabezado = (
    <div className="flex flex-col gap-3">
      <Text variant="body-medium" color="on-surface-variant" className="max-w-3xl">
        Composición del saldo insoluto al cierre del periodo. Cada gráfica se puede ver como tabla, descargar como imagen o
        agregar a la previsualización del reporte.
      </Text>
      <Tile as="section" aria-label="Periodo de consulta y visualización">
        <div className="flex flex-wrap items-end gap-4">
          <PeriodoSelector mostrarComparacion={false} />
          <div className="flex min-w-0 max-w-full flex-col gap-1.5">
            <Text variant="label-medium" color="on-surface-variant" id="tipo-grafica">
              Tipo de gráfica (banca y acreedores)
            </Text>
            <SegmentedButton
              aria-labelledby="tipo-grafica"
              options={[
                { value: 'barras', label: 'Barras', icon: 'bar_chart' },
                { value: 'circular', label: 'Circular', icon: 'donut_large' },
              ]}
              value={tipo}
              onChange={setTipo}
            />
          </div>
        </div>
        <PeriodoEstadoNotice resuelto={resuelto} bordered={false} />
      </Tile>
    </div>
  )

  const corte = resuelto.corteSaldo
  if (!corte || !bloques['composicion-banca']) {
    return (
      <div className="flex flex-col gap-6">
        {encabezado}
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
        <SimulatedDataNotice />
      </div>
    )
  }

  const comparativo = bloques['comparativo-saldo-anio-anterior']

  return (
    <div className="flex flex-col gap-6">
      {encabezado}

      <BentoGrid>
        <Bloque bloque={bloques['composicion-banca']!} periodoId={periodoId} span={6} />
        <Bloque bloque={bloques['composicion-financiamiento']!} periodoId={periodoId} span={6} />

      <Bloque
        bloque={bloques['composicion-acreedor']!}
        periodoId={periodoId}
        ayuda={
          tipo === 'circular'
            ? 'Haz clic en un acreedor o en «Ver créditos» para ver el desglose de sus créditos.'
            : 'Pasa el cursor o enfoca un segmento para ver el crédito.'
        }
      />

      {comparativo ? (
        <Bloque bloque={comparativo} periodoId={periodoId} />
      ) : (
        <div className="col-span-full">
          <EmptyState
            title="Sin comparativo contra diciembre anterior"
            description={`No hay corte de diciembre ${Number(corte.slice(0, 4)) - 1} en los datos disponibles.`}
          />
        </div>
      )}
      </BentoGrid>

      <SimulatedDataNotice />
    </div>
  )
}
