import { useMemo } from 'react'
import { ChartFrame, TablaDatos, type ColumnaTabla } from '@/components/charts/ChartFrame'
import { HBarChart, type FilaBarra } from '@/components/charts/HBarChart'
import { COLOR_CATEGORIA, SERIE_1, SERIE_2 } from '@/components/charts/paleta'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { useAppState } from '@/context/AppStateContext'
import {
  DISPONIBILIDAD,
  composicionPorCategoria,
  composicionPorTipoFinanciamiento,
  composicionAcreedorConCreditos,
  comparativoSaldoAnioAnterior,
  totalSaldoEnCorte,
  type DesgloseItem,
  type AcreedorConCreditos,
  type FilaComparativo,
} from '@/data'
import { formatCurrency, formatMillones } from '@/utils/format'
import { monthLabel, monthShortLabel } from '@/utils/dates'
import { resolverPeriodo, serializarPeriodo } from '@/utils/periodos'

const pct = (v: number) => `${v.toFixed(1)} %`
const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

function variacionTexto(f: FilaComparativo): string {
  const signo = f.diferencia > 0 ? '+' : f.diferencia < 0 ? '−' : ''
  const pctTxt = f.variacionPct === null ? 'n/a' : `${signo}${Math.abs(f.variacionPct).toFixed(1)} %`
  return `${signo}${formatCurrency(Math.abs(f.diferencia))} (${pctTxt})`
}

/** " · 2 créditos" o " · 2 créditos (1 liquidado)"; vacío si el acreedor tiene un solo crédito. */
function etiquetaCreditos(a: AcreedorConCreditos): string {
  if (a.creditos.length < 2) return ''
  const liquidados = a.creditos.filter((c) => c.liquidado).length
  return ` · ${a.creditos.length} créditos${liquidados > 0 ? ` (${liquidados} liquidado${liquidados > 1 ? 's' : ''})` : ''}`
}

/** Gráfica de una sola serie (participación por categoría). */
function filasSimples(items: DesgloseItem[]): FilaBarra[] {
  return items.map((i) => ({
    clave: i.clave,
    segmentos: [{ id: i.clave, label: i.clave, valor: i.saldo, color: SERIE_1, detalle: `${formatCurrency(i.saldo)} · ${pct(i.porcentaje)}` }],
    etiquetaValor: `${formatMillones(i.saldo)} · ${pct(i.porcentaje)}`,
  }))
}

const columnasSimples = (encabezado: string): ColumnaTabla<DesgloseItem>[] => [
  { header: encabezado, render: (i) => i.clave },
  { header: 'Saldo (MXN)', align: 'right', render: (i) => formatCurrency(i.saldo) },
  { header: '% del total', align: 'right', render: (i) => pct(i.porcentaje) },
]

interface FilaAcreedorTabla {
  key: string
  nombre: string
  banca: string
  saldo: number
  porcentaje: number
  esCredito: boolean
  liquidado: boolean
}

export default function Composicion() {
  const { periodo } = useAppState()
  const resuelto = useMemo(() => resolverPeriodo(periodo, DISPONIBILIDAD), [periodo])
  const corte = resuelto.corteSaldo
  const periodoId = serializarPeriodo(periodo)

  const datos = useMemo(() => {
    if (!corte) return null
    return {
      total: totalSaldoEnCorte(corte),
      porBanca: composicionPorCategoria(corte),
      porTipo: composicionPorTipoFinanciamiento(corte),
      porAcreedor: composicionAcreedorConCreditos(corte),
      comparativo: comparativoSaldoAnioAnterior(corte),
    }
  }, [corte])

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

  if (!corte || !datos) {
    return (
      <div className="space-y-6">
        {encabezado}
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
        <SimulatedDataNotice />
      </div>
    )
  }

  const subtituloSaldo = `Saldo insoluto en pesos (MXN) · ${resuelto.saldoEsCierreDelPeriodo ? 'cierre' : 'último cierre disponible'} de ${mesMin(corte)}`
  const totalFila = (etiqueta: string, extra = 0) => [etiqueta, ...Array(extra).fill(''), formatCurrency(datos.total), '100.0 %']
  const comunes = { periodo: periodoId, etiquetaPeriodo: resuelto.etiqueta }

  const filasAcreedor: FilaBarra[] = datos.porAcreedor.map((a: AcreedorConCreditos) => ({
    clave: a.acreedor,
    segmentos: a.creditos.map((c) => ({
      id: c.id,
      label: c.nombre,
      valor: c.saldo,
      color: COLOR_CATEGORIA[a.categoria],
      detalle: c.liquidado ? 'Liquidado · $0.00' : `${formatCurrency(c.saldo)} · ${pct(c.porcentaje)} del total`,
    })),
    etiquetaValor:
      a.saldo > 0
        ? `${formatMillones(a.saldo)} · ${pct(a.porcentaje)}${etiquetaCreditos(a)}`
        : 'Liquidado',
  }))

  const tablaAcreedor: FilaAcreedorTabla[] = datos.porAcreedor.flatMap((a) => [
    { key: a.acreedor, nombre: a.acreedor, banca: a.categoria, saldo: a.saldo, porcentaje: a.porcentaje, esCredito: false, liquidado: a.saldo <= 0 },
    ...(a.creditos.length > 1
      ? a.creditos.map((c) => ({ key: c.id, nombre: c.nombre, banca: '', saldo: c.saldo, porcentaje: c.porcentaje, esCredito: true, liquidado: c.liquidado }))
      : []),
  ])

  const comp = datos.comparativo
  const maxComp = comp ? Math.max(...comp.porAcreedor.flatMap((f) => [f.anterior, f.actual]), 1) : 1

  return (
    <div className="space-y-6">
      {encabezado}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartFrame
          graficaId="composicion-banca"
          fichaId="participacion"
          titulo="Participación por tipo de banca"
          subtitulo={subtituloSaldo}
          {...comunes}
          tabla={<TablaDatos columnas={columnasSimples('Tipo de banca')} filas={datos.porBanca} filaKey={(i) => i.clave} total={totalFila('Total')} />}
        >
          <HBarChart filas={filasSimples(datos.porBanca)} />
        </ChartFrame>

        <ChartFrame
          graficaId="composicion-financiamiento"
          fichaId="participacion"
          titulo="Participación por tipo de financiamiento"
          subtitulo={subtituloSaldo}
          {...comunes}
          tabla={<TablaDatos columnas={columnasSimples('Tipo de financiamiento')} filas={datos.porTipo} filaKey={(i) => i.clave} total={totalFila('Total')} />}
        >
          <HBarChart filas={filasSimples(datos.porTipo)} />
        </ChartFrame>
      </div>

      <ChartFrame
        graficaId="composicion-acreedor"
        fichaId="participacion"
        titulo="Participación por acreedor y crédito"
        subtitulo={`${subtituloSaldo} · cada segmento es un crédito`}
        {...comunes}
        leyenda={[
          { color: COLOR_CATEGORIA['Banca comercial'], label: 'Banca comercial' },
          { color: COLOR_CATEGORIA['Banca de desarrollo'], label: 'Banca de desarrollo' },
        ]}
        ayuda="Pasa el cursor o enfoca un segmento para ver el crédito."
        tabla={
          <TablaDatos
            columnas={[
              { header: 'Acreedor / crédito', render: (f: FilaAcreedorTabla) => (f.esCredito ? <span className="pl-4 text-ink-600">↳ {f.nombre}</span> : f.nombre) },
              { header: 'Tipo de banca', render: (f) => f.banca },
              { header: 'Saldo (MXN)', align: 'right', render: (f) => (f.liquidado ? 'Liquidado' : formatCurrency(f.saldo)) },
              { header: '% del total', align: 'right', render: (f) => pct(f.porcentaje) },
            ]}
            filas={tablaAcreedor}
            filaKey={(f) => f.key}
            claseFila={(f) => (f.esCredito ? 'text-ink-600' : 'font-medium')}
            total={totalFila('Total', 1)}
          />
        }
      >
        <HBarChart filas={filasAcreedor} />
      </ChartFrame>

      {comp ? (
        <ChartFrame
          graficaId="comparativo-saldo-anio-anterior"
          fichaId="variacion-saldo-dic"
          titulo={`Saldo a ${mesMin(comp.corteAnterior)} vs ${mesMin(comp.corteActual)}`}
          subtitulo="Saldo insoluto en pesos (MXN) · reducción absoluta y porcentual por acreedor"
          {...comunes}
          leyenda={[
            { color: SERIE_2, label: `Cierre ${mesMin(comp.corteAnterior)}` },
            { color: SERIE_1, label: `Cierre ${mesMin(comp.corteActual)}` },
          ]}
          tabla={
            <TablaDatos
              columnas={[
                { header: 'Acreedor', render: (f: FilaComparativo) => f.clave },
                { header: `Saldo ${mesMin(comp.corteAnterior)}`, align: 'right', render: (f) => formatCurrency(f.anterior) },
                { header: `Saldo ${mesMin(comp.corteActual)}`, align: 'right', render: (f) => formatCurrency(f.actual) },
                { header: 'Diferencia', align: 'right', render: (f) => variacionTexto(f) },
              ]}
              filas={comp.porAcreedor}
              filaKey={(f) => f.clave}
              total={['Total', formatCurrency(comp.total.anterior), formatCurrency(comp.total.actual), variacionTexto(comp.total)]}
            />
          }
        >
          <div className="mb-5 grid grid-cols-1 gap-3 rounded-md bg-ink-50 px-4 py-3 sm:grid-cols-3">
            <div>
              <div className="text-[11px] uppercase tracking-wide text-ink-500">Cierre {mesMin(comp.corteAnterior)}</div>
              <div className="text-lg font-semibold tabular-nums text-ink-900">{formatCurrency(comp.total.anterior)}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wide text-ink-500">Cierre {mesMin(comp.corteActual)}</div>
              <div className="text-lg font-semibold tabular-nums text-ink-900">{formatCurrency(comp.total.actual)}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wide text-ink-500">
                {comp.total.diferencia <= 0 ? 'Reducción' : 'Aumento'}
              </div>
              <div className="text-lg font-semibold tabular-nums text-ink-900">{variacionTexto(comp.total)}</div>
            </div>
          </div>
          <ul className="space-y-4">
            {comp.porAcreedor.map((f) => (
              <li key={f.clave}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-ink-800">{f.clave}</span>
                  <span className="tabular-nums text-ink-600">{variacionTexto(f)}</span>
                </div>
                <HBarChart
                  anchoEtiqueta={64}
                  maxEscala={maxComp}
                  filas={[
                    {
                      clave: monthShortLabel(comp.corteAnterior),
                      segmentos: [{ id: 'anterior', label: f.clave, valor: f.anterior, color: SERIE_2, detalle: formatCurrency(f.anterior) }],
                      etiquetaValor: formatMillones(f.anterior),
                    },
                    {
                      clave: monthShortLabel(comp.corteActual),
                      segmentos: [{ id: 'actual', label: f.clave, valor: f.actual, color: SERIE_1, detalle: formatCurrency(f.actual) }],
                      etiquetaValor: formatMillones(f.actual),
                    },
                  ]}
                  vacio={<p className="text-xs text-ink-400">Sin saldo en ambos cortes.</p>}
                />
              </li>
            ))}
          </ul>
        </ChartFrame>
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
