/**
 * Gráficas de los bloques reportables. Se usan en la pantalla Composición y en la
 * vista previa del reporte ejecutivo, así ambas muestran exactamente lo mismo.
 */
import { useState, type ReactNode } from 'react'
import { Button } from '@ds/index'
import { HBarChart, type FilaBarra } from '@/components/charts/HBarChart'
import { DotStripChart } from '@/components/charts/DotStripChart'
import { CostoFlujosChart, TasasCarteraChart } from '@/components/charts/CostoCharts'
import { ProyeccionChart } from '@/components/charts/ProyeccionChart'
import { COLOR_CATEGORIA, CONTEXTO, SERIE_1, SERIE_2, colorEntidad } from '@/components/charts/paleta'
import { DonutChart, type SegmentoDona } from '@/components/charts/DonutChart'
import { variante } from '@/data/reportes/bloques'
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

// ---- Gráficas circulares (A02): mismas funciones de composición que las barras ----

function segmentosBanca(corte: string): SegmentoDona[] {
  return composicionPorCategoria(corte).map((i) => ({
    id: i.clave,
    label: i.clave,
    valor: i.saldo,
    porcentaje: i.porcentaje,
    color: COLOR_CATEGORIA[i.clave as keyof typeof COLOR_CATEGORIA],
  }))
}

function segmentosAcreedores(acreedores: AcreedorConCreditos[]): SegmentoDona[] {
  const universo = acreedores.map((a) => a.acreedor)
  return acreedores.map((a) => ({
    id: a.acreedor,
    label: a.acreedor,
    valor: a.saldo,
    porcentaje: a.porcentaje,
    color: colorEntidad(a.acreedor, universo),
    nota: a.saldo <= 0 ? 'liquidado' : a.creditos.length > 1 ? `${a.creditos.length} créditos` : undefined,
  }))
}

/** Créditos de un acreedor con su % respecto al saldo del acreedor. */
function segmentosCreditos(a: AcreedorConCreditos): SegmentoDona[] {
  const universo = a.creditos.map((c) => c.nombre)
  return a.creditos.map((c) => ({
    id: c.id,
    label: c.nombre,
    valor: c.saldo,
    porcentaje: c.porcentajeDelAcreedor,
    color: colorEntidad(c.nombre, universo),
    nota: c.liquidado ? 'liquidado' : undefined,
  }))
}

export function DonaBanca({ corte }: { corte: string }) {
  const segmentos = segmentosBanca(corte)
  return <DonutChart segmentos={segmentos} total={segmentos.reduce((s, x) => s + x.valor, 0)} etiquetaCentro="Saldo insoluto total" />
}

/**
 * Dona por acreedor. Interactiva: clic en un acreedor (o "Ver créditos") muestra la dona de sus
 * créditos con % sobre el acreedor. En reporte: la dona principal y el desglose de cada acreedor
 * con varios créditos.
 */
export function DonaAcreedores({ corte, interactiva }: { corte: string; interactiva: boolean }) {
  const acreedores = composicionAcreedorConCreditos(corte)
  const [abierto, setAbierto] = useState<string | null>(null)
  const total = acreedores.reduce((s, a) => s + a.saldo, 0)
  const seleccionado = acreedores.find((a) => a.acreedor === abierto && a.saldo > 0)

  if (interactiva && seleccionado) {
    return (
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs" data-export-ignore>
          <Button variant="text" size="small" icon="arrow_back" onClick={() => setAbierto(null)}>
            Todos los acreedores
          </Button>
          <span className="text-on-surface-variant">/</span>
          <span className="font-medium text-on-surface">{seleccionado.acreedor}</span>
        </div>
        <p className="mb-2 text-xs text-on-surface-variant">
          {seleccionado.acreedor}: {formatCurrency(seleccionado.saldo)} ({pct(seleccionado.porcentaje)} del saldo total). Porcentajes sobre el saldo del acreedor.
        </p>
        <DonutChart segmentos={segmentosCreditos(seleccionado)} total={seleccionado.saldo} etiquetaCentro={`Saldo de ${seleccionado.acreedor}`} />
        <div className="mt-3 flex flex-wrap items-center gap-2" data-export-ignore>
          <Button variant="outlined" size="small" icon="account_balance" href={`/deuda?banco=${encodeURIComponent(seleccionado.acreedor)}`}>
            {`Créditos de ${seleccionado.acreedor} en Deuda`}
          </Button>
          {seleccionado.creditos.map((c) => (
            <Button key={c.id} variant="text" size="small" trailingIcon="arrow_forward" href={`/deuda/${c.id}?periodo=${corte}`}>
              {`Expediente ${c.nombre}`}
            </Button>
          ))}
        </div>
      </div>
    )
  }

  const conVarios = acreedores.filter((a) => a.saldo > 0 && a.creditos.length > 1)
  return (
    <div className="space-y-5">
      <DonutChart
        segmentos={segmentosAcreedores(acreedores)}
        total={total}
        etiquetaCentro="Saldo insoluto total"
        onSeleccionar={interactiva ? setAbierto : undefined}
        seleccionables={acreedores.filter((a) => a.saldo > 0).map((a) => a.acreedor)}
      />
      {!interactiva && conVarios.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-on-surface-variant">Desglose de créditos dentro de cada acreedor (% sobre el acreedor)</p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {conVarios.map((a) => (
              <div key={a.acreedor} className="no-cortar rounded-md border border-outline-variant p-3">
                <p className="mb-2 text-xs font-semibold text-on-surface">
                  {a.acreedor} · {pct(a.porcentaje)} del total
                </p>
                <DonutChart segmentos={segmentosCreditos(a)} total={a.saldo} etiquetaCentro={a.acreedor} alto={150} compacta />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function leyendaDeBloque(id: string, corte: string): ElementoLeyenda[] | undefined {
  // Las donas llevan su propia leyenda con valores.
  if (variante(id).circular) return undefined
  if (leerIdBloqueComparativo(id)) {
    return [
      { color: SERIE_1, label: ENTIDAD_PROPIA },
      { color: SERIE_2, label: 'Entidades comparadas' },
      { color: CONTEXTO, label: 'Resto de las entidades' },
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
        <p className="mb-1 text-xs font-medium text-on-surface-variant">Capital e intereses pagados por periodo (MXN)</p>
        <CostoFlujosChart filas={filas} />
      </div>
      <div className="break-inside-avoid">
        <p className="mb-1 text-xs font-medium text-on-surface-variant">Tasas (% anual)</p>
        <TasasCarteraChart filas={filas} />
      </div>
      {filas.some((f) => f.parcial) && <p className="text-[11px] text-on-surface-variant">* Periodo parcial.</p>}
    </div>
  )
}

export function GraficaDeBloque({ id, corte }: { id: string; corte: string }): ReactNode {
  const v = variante(id)
  if (v.circular) return v.base === 'composicion-banca' ? <DonaBanca corte={corte} /> : <DonaAcreedores corte={corte} interactiva={false} />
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
          <div className="mb-5 grid grid-cols-1 gap-3 rounded-md bg-surface-container-low px-4 py-3 sm:grid-cols-3">
            <div>
              <div className="text-[11px] uppercase tracking-wide text-on-surface-variant">Cierre {mesMin(comp.corteAnterior)}</div>
              <div className="text-lg font-semibold tabular-nums text-on-surface">{formatCurrency(comp.total.anterior)}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wide text-on-surface-variant">Cierre {mesMin(comp.corteActual)}</div>
              <div className="text-lg font-semibold tabular-nums text-on-surface">{formatCurrency(comp.total.actual)}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wide text-on-surface-variant">{comp.total.diferencia <= 0 ? 'Reducción' : 'Aumento'}</div>
              <div className="text-lg font-semibold tabular-nums text-on-surface">{variacionTexto(comp.total)}</div>
            </div>
          </div>
          <ul className="space-y-4">
            {comp.porAcreedor.map((f) => (
              <li key={f.clave} className="break-inside-avoid">
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-on-surface">{f.clave}</span>
                  <span className="tabular-nums text-on-surface-variant">{variacionTexto(f)}</span>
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
                  vacio={<p className="text-xs text-on-surface-variant">Sin saldo en ambos cortes.</p>}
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
