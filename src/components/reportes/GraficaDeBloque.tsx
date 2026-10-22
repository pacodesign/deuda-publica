/**
 * Gráficas de los bloques reportables. Se usan en la pantalla Composición y en la
 * vista previa del reporte ejecutivo, así ambas muestran exactamente lo mismo.
 */
import type { ReactNode } from 'react'
import { HBarChart, type FilaBarra } from '@/components/charts/HBarChart'
import { DotStripChart } from '@/components/charts/DotStripChart'
import { CostoFlujosChart, TasasCarteraChart } from '@/components/charts/CostoCharts'
import { ProyeccionChart } from '@/components/charts/ProyeccionChart'
import { COLOR_CATEGORIA, SERIE_1, SERIE_2 } from '@/components/charts/paleta'
import type { ElementoLeyenda } from '@/components/charts/ChartFrame'
import {
  composicionPorCategoria,
  composicionPorTipoFinanciamiento,
  composicionAcreedorConCreditos,
  comparativoSaldoAnioAnterior,
  type DesgloseItem,
  type AcreedorConCreditos,
  type FilaComparativo,
  serieCosto,
  type FilaCostoPeriodo,
  leerIdBloqueProyeccion,
  observadoUltimosMeses,
  proyectar,
} from '@/data'
import { ENTIDAD_PROPIA, periodoSdaParaCorte } from '@/data/sda'
import { comparativoIndicador, leerIdBloqueComparativo } from '@/data/sda/comparativo'
import { formatCurrency, formatMillones } from '@/utils/format'
import { monthLabel, monthShortLabel } from '@/utils/dates'

const pct = (v: number) => `${v.toFixed(1)} %`
const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

export function variacionTexto(f: FilaComparativo): string {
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

/** Franja de puntos de un indicador del Sistema de Alertas; Campeche y la selección destacados. */
export function GraficaComparativo({ id, medicion }: { id: string; medicion: string }) {
  const sel = leerIdBloqueComparativo(id)
  const c = sel ? comparativoIndicador(medicion, sel.numero) : null
  if (!sel || !c) return null
  return (
    <DotStripChart
      puntos={c.puntos.map((p) => ({ id: p.entidad, etiqueta: p.entidad, valor: p.valor }))}
      destacados={[{ id: ENTIDAD_PROPIA, color: SERIE_1 }, ...sel.entidades.map((e) => ({ id: e, color: SERIE_2 }))]}
      mediana={c.mediana}
      etiquetaMediana="Mediana nacional"
      formato={(v) => `${v.toFixed(1)} %`}
    />
  )
}

export function leyendaDeBloque(id: string, corte: string): ElementoLeyenda[] | undefined {
  if (leerIdBloqueComparativo(id)) {
    return [
      { color: SERIE_1, label: ENTIDAD_PROPIA },
      { color: SERIE_2, label: 'Entidades comparadas' },
      { color: '#B9BBBD', label: 'Resto de las entidades' },
    ]
  }
  if (id === 'composicion-acreedor') {
    return [
      { color: COLOR_CATEGORIA['Banca comercial'], label: 'Banca comercial' },
      { color: COLOR_CATEGORIA['Banca de desarrollo'], label: 'Banca de desarrollo' },
    ]
  }
  if (id === 'comparativo-saldo-anio-anterior') {
    const comp = comparativoSaldoAnioAnterior(corte)
    if (!comp) return undefined
    return [
      { color: SERIE_2, label: `Cierre ${mesMin(comp.corteAnterior)}` },
      { color: SERIE_1, label: `Cierre ${mesMin(comp.corteActual)}` },
    ]
  }
  return undefined
}

/** Gráfica del bloque al corte dado; null si el bloque no tiene gráfica. */
/** Gráficas de costo de la cartera: flujos y tasas por separado (unidades distintas, sin doble eje). */
export function GraficaCostoCartera({ filas }: { filas: FilaCostoPeriodo[] }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-1 text-xs font-medium text-ink-600">Capital e intereses pagados por periodo (MXN)</p>
        <CostoFlujosChart filas={filas} />
      </div>
      <div className="break-inside-avoid">
        <p className="mb-1 text-xs font-medium text-ink-600">Tasas (% anual)</p>
        <TasasCarteraChart filas={filas} />
      </div>
      {filas.some((f) => f.parcial) && <p className="text-[11px] text-ink-500">* Periodo parcial.</p>}
    </div>
  )
}

export function GraficaDeBloque({ id, corte }: { id: string; corte: string }): ReactNode {
  if (id === 'costo-cartera-trimestre' || id === 'costo-cartera-anio') {
    const filas = serieCosto(id === 'costo-cartera-anio' ? 'anio' : 'trimestre').filter((f) => f.corteCierre <= corte)
    return <GraficaCostoCartera filas={filas} />
  }
  if (id === 'costo-creditos') return null
  const supuestos = leerIdBloqueProyeccion(id)
  if (supuestos) return <ProyeccionChart observado={observadoUltimosMeses(12)} proyectado={proyectar(supuestos).porMes} />
  if (leerIdBloqueComparativo(id)) {
    const medicion = periodoSdaParaCorte(corte)
    return medicion ? <GraficaComparativo id={id} medicion={medicion} /> : null
  }
  switch (id) {
    case 'composicion-banca':
      return <HBarChart filas={filasSimples(composicionPorCategoria(corte))} />
    case 'composicion-financiamiento':
      return <HBarChart filas={filasSimples(composicionPorTipoFinanciamiento(corte))} />
    case 'composicion-acreedor': {
      const filas: FilaBarra[] = composicionAcreedorConCreditos(corte).map((a) => ({
        clave: a.acreedor,
        segmentos: a.creditos.map((c) => ({
          id: c.id,
          label: c.nombre,
          valor: c.saldo,
          color: COLOR_CATEGORIA[a.categoria],
          detalle: c.liquidado ? 'Liquidado · $0.00' : `${formatCurrency(c.saldo)} · ${pct(c.porcentaje)} del total`,
        })),
        etiquetaValor: a.saldo > 0 ? `${formatMillones(a.saldo)} · ${pct(a.porcentaje)}${etiquetaCreditos(a)}` : 'Liquidado',
      }))
      return <HBarChart filas={filas} />
    }
    case 'comparativo-saldo-anio-anterior': {
      const comp = comparativoSaldoAnioAnterior(corte)
      if (!comp) return null
      const maxComp = Math.max(...comp.porAcreedor.flatMap((f) => [f.anterior, f.actual]), 1)
      return (
        <>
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
              <div className="text-[11px] uppercase tracking-wide text-ink-500">{comp.total.diferencia <= 0 ? 'Reducción' : 'Aumento'}</div>
              <div className="text-lg font-semibold tabular-nums text-ink-900">{variacionTexto(comp.total)}</div>
            </div>
          </div>
          <ul className="space-y-4">
            {comp.porAcreedor.map((f) => (
              <li key={f.clave} className="break-inside-avoid">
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
        </>
      )
    }
    default:
      return null
  }
}
