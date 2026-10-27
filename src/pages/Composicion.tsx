import { useMemo, useState } from 'react'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { DonaAcreedores, DonaBanca, GraficaDeBloque, leyendaDeBloque } from '@/components/reportes/GraficaDeBloque'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { useAppState } from '@/context/AppStateContext'
import { DISPONIBILIDAD } from '@/data'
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

function Bloque({ bloque, periodoId, ayuda }: { bloque: BloqueReporte; periodoId: string; ayuda?: string }) {
  const v = variante(bloque.id)
  return (
    <ChartFrame
      graficaId={bloque.id}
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
    </ChartFrame>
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
      <p className="max-w-2xl text-xs text-on-surface-variant">
        Composición del saldo insoluto al cierre del periodo. Cada gráfica se puede ver como tabla, descargar como imagen o
        agregar a la previsualización del reporte.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <PeriodoSelector mostrarComparacion={false} />
        <div className="flex flex-col gap-1 text-xs">
          <span className="font-medium text-on-surface-variant" id="tipo-grafica">
            Tipo de gráfica (banca y acreedores)
          </span>
          <div role="radiogroup" aria-labelledby="tipo-grafica" className="flex w-fit gap-1 rounded-md bg-surface-container-high p-0.5">
            {(
              [
                ['barras', 'Barras'],
                ['circular', 'Circular'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={tipo === id}
                onClick={() => setTipo(id)}
                className={`rounded px-3 py-1.5 text-xs font-medium ${tipo === id ? 'bg-tile text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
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
        <EmptyState
          title="Sin comparativo contra diciembre anterior"
          description={`No hay corte de diciembre ${Number(corte.slice(0, 4)) - 1} en los datos disponibles.`}
        />
      )}

      <SimulatedDataNotice />
    </div>
  )
}
