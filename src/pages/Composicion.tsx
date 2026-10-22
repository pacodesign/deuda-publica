import { useMemo } from 'react'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { GraficaDeBloque, leyendaDeBloque } from '@/components/reportes/GraficaDeBloque'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { useAppState } from '@/context/AppStateContext'
import { DISPONIBILIDAD } from '@/data'
import { construirBloque, type BloqueReporte } from '@/data/reportes/bloques'
import { resolverPeriodo, serializarPeriodo } from '@/utils/periodos'

const FICHA_DE_BLOQUE: Record<string, string> = {
  'composicion-banca': 'participacion',
  'composicion-financiamiento': 'participacion',
  'composicion-acreedor': 'participacion',
  'comparativo-saldo-anio-anterior': 'variacion-saldo-dic',
}

function Bloque({ bloque, periodoId, ayuda }: { bloque: BloqueReporte; periodoId: string; ayuda?: string }) {
  return (
    <ChartFrame
      graficaId={bloque.id}
      fichaId={FICHA_DE_BLOQUE[bloque.id]}
      titulo={bloque.titulo}
      subtitulo={bloque.subtitulo}
      periodo={periodoId}
      etiquetaPeriodo={bloque.etiquetaPeriodo}
      leyenda={leyendaDeBloque(bloque.id, bloque.corte)}
      ayuda={ayuda}
      tabla={<TablaBloqueVista tabla={bloque.tabla} />}
    >
      <GraficaDeBloque id={bloque.id} corte={bloque.corte} />
    </ChartFrame>
  )
}

export default function Composicion() {
  const { periodo } = useAppState()
  const resuelto = useMemo(() => resolverPeriodo(periodo, DISPONIBILIDAD), [periodo])
  const periodoId = serializarPeriodo(periodo)
  const bloques = useMemo(() => {
    const ids = ['composicion-banca', 'composicion-financiamiento', 'composicion-acreedor', 'comparativo-saldo-anio-anterior']
    return Object.fromEntries(ids.map((id) => [id, construirBloque(id, periodo)])) as Record<string, BloqueReporte | null>
  }, [periodo])

  const encabezado = (
    <div className="flex flex-col gap-3">
      <p className="max-w-2xl text-xs text-ink-500">
        Composición del saldo insoluto al cierre del periodo. Cada gráfica se puede ver como tabla, descargar como imagen o
        agregar a la previsualización del reporte.
      </p>
      <PeriodoSelector mostrarComparacion={false} />
      <PeriodoEstadoNotice resuelto={resuelto} />
    </div>
  )

  const corte = resuelto.corteSaldo
  if (!corte || !bloques['composicion-banca']) {
    return (
      <div className="space-y-6">
        {encabezado}
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
        <SimulatedDataNotice />
      </div>
    )
  }

  const comparativo = bloques['comparativo-saldo-anio-anterior']

  return (
    <div className="space-y-6">
      {encabezado}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Bloque bloque={bloques['composicion-banca']!} periodoId={periodoId} />
        <Bloque bloque={bloques['composicion-financiamiento']!} periodoId={periodoId} />
      </div>

      <Bloque bloque={bloques['composicion-acreedor']!} periodoId={periodoId} ayuda="Pasa el cursor o enfoca un segmento para ver el crédito." />

      {comparativo ? (
        <Bloque bloque={comparativo} periodoId={periodoId} />
      ) : (
        <EmptyState
          title="Sin comparativo contra diciembre anterior"
          description={`No hay corte de diciembre ${Number(corte.slice(0, 4)) - 1} en los datos disponibles.`}
        />
      )}

      <SimulatedDataNotice />
    </div>
  )
}
