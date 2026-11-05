import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { LogoBanco } from '@/components/ui/LogoBanco'
import { BentoGrid, Button, Card, Icon, SegmentedButton, Tag, Text, Tile, useTheme } from '@ds/index'
import { SaldoLineChart } from '@/components/charts/SaldoLineChart'
import { TablaDatos } from '@/components/charts/ChartFrame'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { ContadorMoneda, ContadorPorcentaje } from '@/components/ui/ContadorMoneda'
import { PeriodoFlotante } from '@/components/ui/PeriodoFlotante'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { useAppState } from '@/context/AppStateContext'
import { CORTES, CREDITOS, resumenPeriodo, composicionPorCategoria, composicionAcreedorConCreditos, evolucionSaldoTotal, saldoCreditoEnCorte, estatusCreditoEnCorte } from '@/data'
import { DataTable, ordenarFilas, type Column, type OrdenTabla } from '@/components/ui/Table'
import { TarjetaCredito } from '@/components/deuda/TarjetaCredito'
import { columnasCreditosDeuda, dispuestoAlCorte, porcentajePagado, type FilaCredito } from '@/components/deuda/columnasCreditos'
import { formatCurrency } from '@/utils/format'
import { addMonths, monthLabel, monthShortLabel } from '@/utils/dates'
import { PanelTrazabilidad } from '@/components/trazabilidad/PanelTrazabilidad'
import { AvisoUniverso } from '@/components/ui/Universo'
import { conciliarFormato02, trazaFlujo, trazaSaldoTotal } from '@/data/trazabilidad'
import { generarFormato02Institucional } from '@/data/reportes/formato02'
import { serializarPeriodo } from '@/utils/periodos'
import { conPeriodo } from '@/navegacion/enlaces'
import styles from './Inicio.module.css'

const mesMin = (mk: string) => monthLabel(mk).toLowerCase()
const pct = (v: number) => `${v.toFixed(1)} %`

/** Variación nominal frente a una referencia; sin colores de juicio (subir o bajar no es bueno o malo por sí mismo). */
function Variacion({ actual, referencia, etiqueta }: { actual: number; referencia: number | null; etiqueta: string }) {
  if (referencia === null) return <span>{etiqueta}: sin corte comparable</span>
  const diff = actual - referencia
  const p = referencia !== 0 ? (diff / referencia) * 100 : null
  const signo = diff > 0 ? '+' : diff < 0 ? '−' : ''
  return (
    <span>
      {etiqueta}:{' '}
      <span className={`whitespace-nowrap font-medium tabular-nums ${styles.valorVariacion}`}>
        {signo}
        {formatCurrency(Math.abs(diff))}
      </span>
      {p !== null && (
        <span className="whitespace-nowrap tabular-nums">
          {' '}
          ({signo}
          {Math.abs(p).toFixed(1)} %)
        </span>
      )}
    </span>
  )
}

/** Barra proporcional dentro de una celda: acompaña al porcentaje, nunca lo sustituye. */
function Proporcion({ valor }: { valor: number }) {
  return (
    <span className={styles.proporcion} aria-hidden>
      <span style={{ width: `${Math.max(valor, valor > 0 ? 1 : 0)}%` }} />
    </span>
  )
}

/** Acción «Ver detalle» de una fila del listado (bajo el nombre, para que quepa en cualquier ancho). */
function VerDetalle({ href, de }: { href: string; de: string }) {
  return (
    <Button variant="text" size="small" icon="visibility" href={href} aria-label={`Ver detalle de ${de}`} className="-ml-3">
      Ver detalle
    </Button>
  )
}

/** Saldo con su proporción del total debajo (barra + porcentaje), en una sola columna. */
function SaldoConProporcion({ saldo, porcentaje }: { saldo: number; porcentaje: number }) {
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span>{formatCurrency(saldo)}</span>
      <span className="inline-flex items-center gap-2 text-xs text-on-surface-variant">
        <Proporcion valor={porcentaje} />
        {pct(porcentaje)}
      </span>
    </span>
  )
}

/** Encabezado de un nivel de lectura, sobre el lienzo (no es un tile). */
function Nivel({ id, titulo, detalle, children }: { id: string; titulo: string; detalle?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Text variant="title-medium" as="h2" id={id}>
          {titulo}
        </Text>
        {detalle && (
          <Text variant="body-small" color="on-surface-variant">
            {detalle}
          </Text>
        )}
      </div>
      {children}
    </section>
  )
}

/**
 * Inicio · panorama ejecutivo. Cuatro niveles de lectura:
 * 1) corte y saldo total (existencia), 2) capital e intereses pagados (flujos del periodo),
 * 3) distribución y evolución del saldo, 4) accesos a expedientes, consultas y reportes.
 * Todas las cifras salen de las funciones de datos existentes; no se calcula nada nuevo.
 */
export default function Inicio() {
  const navigate = useNavigate()
  const anclaPeriodo = useRef<HTMLDivElement>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const { theme } = useTheme()
  const { periodo, compararAnioAnterior, seleccionReporte, usuario } = useAppState()
  const periodoActual = serializarPeriodo(periodo)
  const [periodoEntrada] = useState(periodoActual)
  const [vistaEvolucion, setVistaEvolucion] = useState<'grafica' | 'tabla'>('grafica')
  // Por omisión se muestran los créditos; ?distribucion=acreedores muestra el resumen por acreedor.
  const parametroDistribucion = searchParams.get('distribucion')
  const vistaDistribucion: 'creditos' | 'acreedores' | 'tipo' = parametroDistribucion === 'acreedores' || parametroDistribucion === 'tipo' ? parametroDistribucion : 'creditos'
  const resumen = useMemo(() => resumenPeriodo(periodo), [periodo])
  const { resuelto, comparativo } = resumen
  const corteSaldo = resuelto.corteSaldo

  const porCategoria = useMemo(() => (corteSaldo ? composicionPorCategoria(corteSaldo) : []), [corteSaldo])
  const porAcreedor = useMemo(() => (corteSaldo ? composicionAcreedorConCreditos(corteSaldo) : []), [corteSaldo])
  const porCredito = useMemo(
    () => porAcreedor
      .flatMap((a) => a.creditos.map((c) => ({ ...c, acreedor: a.acreedor })))
      .filter((c) => c.saldo > 0)
      .sort((a, b) => b.saldo - a.saldo),
    [porAcreedor],
  )
  // Filas de créditos con el mismo modelo que el explorador (saldo y estatus al corte).
  const filasCreditos: (FilaCredito & { porcentaje: number })[] = useMemo(() => {
    if (!corteSaldo) return []
    const pct = new Map(porCredito.map((c) => [c.id, c.porcentaje]))
    return CREDITOS.map((credito) => ({ credito, saldo: saldoCreditoEnCorte(credito, corteSaldo), estatus: estatusCreditoEnCorte(credito, corteSaldo), porcentaje: pct.get(credito.id) ?? 0 })).filter((f) => f.saldo > 0)
  }, [corteSaldo, porCredito])
  const [ordenCreditos, setOrdenCreditos] = useState<OrdenTabla>({ columnId: 'saldo', direction: 'desc' })
  // Presentación de la vista Créditos: tarjetas (por omisión) o tabla (?presentacion=tabla). Mismos datos y orden.
  const presentacion: 'tabla' | 'tarjetas' = searchParams.get('presentacion') === 'tabla' ? 'tabla' : 'tarjetas'
  const columnasInicio = useMemo((): Column<FilaCredito & { porcentaje: number }>[] => {
    const base = columnasCreditosDeuda({ corte: corteSaldo }) as Column<FilaCredito & { porcentaje: number }>[]
    // «Ver detalle» bajo el nombre y el % del total bajo el saldo: mismas columnas que el explorador, sin ensancharlo.
    return base.map((c): Column<FilaCredito & { porcentaje: number }> => {
      if (c.key === 'credito')
        return {
          ...c,
          render: (r) => (
            <span className="flex flex-col items-start gap-0.5">
              {/* Enlace propio en lugar de fila clicable: evita controles anidados con «Ver detalle». */}
              <Link to={conPeriodo(`/deuda/${r.credito.id}`, periodoActual)} className="min-w-[8rem] font-semibold text-primary underline-offset-2 hover:underline">
                {c.render(r)}
              </Link>
              <VerDetalle href={conPeriodo(`/deuda/${r.credito.id}`, periodoActual)} de={r.credito.nombre} />
            </span>
          ),
        }
      if (c.key === 'saldo')
        return {
          ...c,
          render: (r) => (
            <span className="flex flex-col items-end gap-1">
              {c.render(r)}
              <span className="inline-flex items-center gap-2 text-xs text-on-surface-variant">
                <Proporcion valor={r.porcentaje} />
                {pct(r.porcentaje)} del total
              </span>
            </span>
          ),
        }
      return c
    })
  }, [corteSaldo, periodoActual])
  // Tarjetas agrupadas por tipo de banca: saldo del grupo, % del total y % pagado (1 − saldo / dispuesto al corte).
  const gruposBanca = useMemo(() => {
    if (!corteSaldo) return []
    const ordenadas = ordenarFilas(filasCreditos, columnasInicio, ordenCreditos)
    return (['Banca comercial', 'Banca de desarrollo'] as const)
      .map((categoria) => {
        const filas = ordenadas.filter((f) => f.credito.categoria === categoria)
        const saldo = filas.reduce((t, f) => t + f.saldo, 0)
        const dispuesto = filas.reduce((t, f) => t + dispuestoAlCorte(f.credito, corteSaldo), 0)
        const total = resumen.saldoAlCierre ?? 0
        return { categoria, filas, saldo, porcentajeTotal: total > 0 ? (saldo / total) * 100 : 0, pagado: porcentajePagado(saldo, dispuesto) }
      })
      .filter((g) => g.filas.length > 0)
  }, [corteSaldo, filasCreditos, columnasInicio, ordenCreditos, resumen.saldoAlCierre])
  const evolucion = useMemo(() => {
    if (!corteSaldo) return []
    const desde = addMonths(corteSaldo, -23)
    const inicioReal = desde < CORTES[0].id ? CORTES[0].id : desde
    return evolucionSaldoTotal(inicioReal, corteSaldo)
  }, [corteSaldo])

  const etiquetaFlujos =
    resuelto.mesesFlujo.length === 1
      ? mesMin(resuelto.mesesFlujo[0])
      : `${mesMin(resuelto.mesesFlujo[0] ?? periodo.inicio)} a ${mesMin(resuelto.mesesFlujo[resuelto.mesesFlujo.length - 1] ?? periodo.fin)}`
  const mesesTexto = `${resuelto.mesesFlujo.length} ${resuelto.mesesFlujo.length === 1 ? 'mes' : 'meses'}`
  const flujosRef = comparativo.flujosReferencia
  const etiquetaFlujosRef = flujosRef
    ? `vs ${flujosRef.meses.length === 1 ? mesMin(flujosRef.meses[0]) : `${mesMin(flujosRef.meses[0])} a ${mesMin(flujosRef.meses[flujosRef.meses.length - 1])}`}`
    : 'vs año anterior'
  const saldoRef = comparativo.saldoReferencia
  const sinDatos = resuelto.estado === 'no-disponible' || corteSaldo === null || resumen.saldoAlCierre === null

  // Trazabilidad: composición de cada cifra y conciliación del saldo con el Formato 02 (mismos cálculos, sin ajustes).
  const trazaSaldoBase = useMemo(() => trazaSaldoTotal(periodo, resumen.saldoAlCierre), [periodo, resumen.saldoAlCierre])
  const trazaCapital = useMemo(() => trazaFlujo(periodo, 'capital', resumen.flujos.capital), [periodo, resumen.flujos.capital])
  const trazaIntereses = useMemo(() => trazaFlujo(periodo, 'intereses', resumen.flujos.intereses), [periodo, resumen.flujos.intereses])
  const conciliacionF02 = useMemo(() => {
    const f = generarFormato02Institucional(periodo)
    return f ? { titulo: 'Formato 02', href: `/reportes/formato-02?periodo=${serializarPeriodo(periodo)}`, c: conciliarFormato02(f), corte: f.corteSaldo } : null
  }, [periodo])
  // El Formato 02 es trimestral: si su corte no es el del saldo mostrado, no se compara (se explica por qué).
  const trazaSaldo =
    conciliacionF02 && conciliacionF02.corte !== corteSaldo
      ? {
          ...trazaSaldoBase,
          avisos: [
            ...trazaSaldoBase.avisos,
            `El Formato 02 se genera por trimestre (corte de ${mesMin(conciliacionF02.corte)}); con este periodo no se concilia directamente con el saldo mostrado.`,
          ],
        }
      : trazaSaldoBase

  return (
    <div className="flex flex-col gap-8 pb-24">
      {/* Saludo de bienvenida: es el h1 de la página. */}
      <header className="flex flex-col gap-2 pt-2">
        <Text variant="display-small" as="h1" className={styles.saludo}>
          Hola, {usuario.nombre.split(' ')[0]}
        </Text>
        <Text variant="title-medium" as="p" color="on-surface-variant">
          Este es el estado de la Deuda Pública para el Estado de Campeche
        </Text>
      </header>
      {/* Contexto: periodo consultado y estado de los datos. */}
      <div ref={anclaPeriodo}>
        <Tile as="section" aria-label="Periodo de consulta">
          <PeriodoSelector />
          <PeriodoEstadoNotice resuelto={resuelto} bordered={false} />
        </Tile>
      </div>
      {/* Al hacer scroll, el selector (sin el aviso) flota al pie de la pantalla. */}
      <PeriodoFlotante ancla={anclaPeriodo} />

      {sinDatos ? (
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
      ) : (
        <>
          {/* NIVELES 1 y 2 · saldo al corte (existencia) y flujos del periodo, en una fila de tres tarjetas cuadradas. */}
          <section aria-label="Indicadores principales" className={styles.contenedorKpis}>
          <div className={styles.filaKpis}>
            <Tile
              as="section"
              aria-labelledby="titulo-saldo"
              className={styles.heroe}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1">
                    <Text variant="title-medium" as="h2" id="titulo-saldo">
                      Saldo insoluto total · deuda estatal
                    </Text>
                    <FichaBoton fichaId="saldo-insoluto" className={styles.infoHeroe} presentacion="dialogo" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Tag label="Existencia al cierre" icon="inventory_2" className={styles.etiquetaHeroe} />
                </div>
              </div>

              <p className={styles.cifraPrincipal}>
                <ContadorMoneda valor={resumen.saldoAlCierre!} periodoEntrada={periodoEntrada} periodoActual={periodoActual} />
                <span className={styles.unidad}>MXN</span>
              </p>
              {/* Descripción de la cifra, justo debajo, como en las tarjetas de flujos. */}
              <div className="flex flex-col gap-1">
                <Text variant="body-small" as="div" className={styles.contextoHeroe}>
                  {resuelto.saldoEsCierreDelPeriodo ? 'Al cierre de' : 'Al último cierre disponible:'} {mesMin(corteSaldo!)} · no se suma entre periodos
                </Text>
                <Text variant="body-medium" className={styles.contextoHeroe} as="div">
                  <strong className="font-bold">{resumen.creditosActivos ?? 0} créditos</strong> vigentes o próximos a vencer
                  {compararAnioAnterior && (
                    <>
                      {' · '}
                      <Variacion
                        actual={resumen.saldoAlCierre!}
                        referencia={saldoRef?.saldo ?? null}
                        etiqueta={saldoRef ? `vs cierre de ${mesMin(saldoRef.corte)}` : 'vs diciembre anterior'}
                      />
                    </>
                  )}
                </Text>
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <PanelTrazabilidad
                    traza={trazaSaldo}
                    etiquetaBoton="Composición"
                    presentacion="dialogo"
                    botonClassName={styles.accionHeroe}
                    // Solo se concilia cuando el Formato 02 tiene el mismo corte que el saldo mostrado.
                    conciliacion={conciliacionF02 && conciliacionF02.corte === corteSaldo ? conciliacionF02 : null}
                  />
                  <Button variant="text" size="small" icon="donut_large" href="/composicion" className={styles.accionHeroe}>
                    Distribución
                  </Button>
                </div>
              </div>
            </Tile>

            {/* Flujos del periodo: lo pagado, con periodo y unidad explícitos. */}
              {[
                { id: 'capital', titulo: 'Amortizaciones de capital', ficha: 'amortizaciones-periodo', valor: resumen.flujos.capital, ref: flujosRef?.flujos.capital ?? null, consulta: 'Amortizaciones' },
                { id: 'intereses', titulo: 'Intereses pagados', ficha: 'intereses-periodo', valor: resumen.flujos.intereses, ref: flujosRef?.flujos.intereses ?? null, consulta: 'Intereses' },
              ].map((f) => (
                <Tile key={f.id} as="section" aria-labelledby={`titulo-${f.id}`} className={styles.kpiTonal}>
                  <div className="flex items-center gap-1">
                    <Text variant="title-medium" as="h2" id={`titulo-${f.id}`} className={styles.textoTonal}>
                      {f.titulo}
                    </Text>
                    <FichaBoton fichaId={f.ficha} presentacion="dialogo" />
                  </div>
                  <p className={styles.cifraSecundaria}>
                    <ContadorMoneda valor={f.valor} periodoEntrada={periodoEntrada} periodoActual={periodoActual} />
                    <span className={styles.unidad}>MXN</span>
                  </p>
                  <Text variant="body-small" as="div" className={styles.textoTonal}>
                    Pagado en {etiquetaFlujos} · suma de {mesesTexto}
                    {compararAnioAnterior && (
                      <>
                        {' · '}
                        <Variacion actual={f.valor} referencia={f.ref} etiqueta={etiquetaFlujosRef} />
                      </>
                    )}
                  </Text>
                  <div className="-mb-2 -ml-3 mt-auto flex flex-wrap">
                    <PanelTrazabilidad traza={f.id === 'capital' ? trazaCapital : trazaIntereses} etiquetaBoton="Composición" presentacion="dialogo" />
                    <Button variant="text" size="small" trailingIcon="arrow_forward" href={`/pagos?consulta=${f.consulta}&agrupar=Banco`}>
                      {f.id === 'capital' ? 'Capital pagado por banco' : 'Intereses pagados por banco'}
                    </Button>
                  </div>
                </Tile>
              ))}
          </div>
          </section>

          {/* NIVEL 3 · resumen analítico: tablas que cuadran con el total + evolución. */}
          <Nivel id="titulo-distribucion" titulo="Distribución y evolución del saldo" detalle={`Saldo insoluto al cierre de ${mesMin(corteSaldo!)} · pesos (MXN)`}>
            <BentoGrid>
              <Tile
                padding="none"
                as="section"
                aria-labelledby="titulo-acreedor"
                title={<span id="titulo-acreedor">{vistaDistribucion === 'acreedores' ? 'Por acreedor' : vistaDistribucion === 'tipo' ? 'Por tipo de banca' : 'Por crédito'}</span>}
                headingLevel={3}
                subtitle={
                  vistaDistribucion === 'acreedores'
                    ? 'Selecciona un acreedor para ver sus créditos'
                    : vistaDistribucion === 'tipo'
                      ? 'Banca comercial y de desarrollo · selecciona un tipo para ver sus bancos'
                      : 'Créditos con saldo al corte · selecciona uno para abrir su expediente'
                }
                actions={
                  <Button variant="tonal" size="small" trailingIcon="arrow_forward" href={conPeriodo('/deuda?vista=creditos', periodoActual)} aria-label="Ver detalle en el explorador de la deuda">
                    Ver detalle
                  </Button>
                }
              >
                <div className={`flex flex-wrap items-center justify-between gap-2 px-4 ${styles.selectorDistribucion}`}>
                  <SegmentedButton
                    size="small"
                    aria-label="Desglose de la distribución del saldo"
                    options={[
                      { value: 'acreedores', label: 'Acreedores', icon: 'account_balance' },
                      { value: 'creditos', label: 'Créditos', icon: 'request_quote' },
                      { value: 'tipo', label: 'Tipo de banca', icon: 'category' },
                    ]}
                    value={vistaDistribucion}
                    onChange={(vista) => setSearchParams((prev) => {
                      const next = new URLSearchParams(prev)
                      if (vista !== 'creditos') next.set('distribucion', vista)
                      else next.delete('distribucion')
                      next.set('periodo', periodoActual)
                      return next
                    }, { replace: true })}
                  />
                  {vistaDistribucion === 'creditos' && (
                    <SegmentedButton
                      size="small"
                      aria-label="Presentación de los créditos"
                      options={[
                        { value: 'tabla', label: 'Tabla', icon: 'table_rows' },
                        { value: 'tarjetas', label: 'Tarjetas', icon: 'grid_view' },
                      ]}
                      value={presentacion}
                      onChange={(v) => setSearchParams((prev) => {
                        const next = new URLSearchParams(prev)
                        if (v === 'tabla') next.set('presentacion', v)
                        else next.delete('presentacion')
                        next.set('periodo', periodoActual)
                        return next
                      }, { replace: true })}
                    />
                  )}
                </div>
                <div className={`${styles.tabla} ${vistaDistribucion === 'acreedores' ? styles.sinCol2Movil : ''}`}>
                  {vistaDistribucion === 'tipo' ? (
                    <TablaDatos
                      columnas={[
                        {
                          header: 'Tipo de banca',
                          render: (c) => (
                            <div className="flex flex-col items-start gap-0.5">
                              <button type="button" className={styles.enlaceFila} onClick={() => navigate(`/deuda?tipo=${encodeURIComponent(c.clave)}&vista=bancos`)}>
                                {c.clave}
                                <span className="ds-visually-hidden"> · ver bancos</span>
                              </button>
                              <VerDetalle href={`/deuda?tipo=${encodeURIComponent(c.clave)}&vista=bancos`} de={c.clave} />
                            </div>
                          ),
                        },
                        { header: 'Saldo · %', align: 'right', render: (c) => <SaldoConProporcion saldo={c.saldo} porcentaje={c.porcentaje} /> },
                      ]}
                      filas={porCategoria}
                      filaKey={(c) => c.clave}
                      total={['Total', formatCurrency(resumen.saldoAlCierre!)]}
                    />
                  ) : vistaDistribucion === 'acreedores' ? (
                  <TablaDatos
                    columnas={[
                      {
                        header: 'Acreedor',
                        render: (a) => (
                          <div className="flex items-center gap-2">
                            <LogoBanco acreedor={a.acreedor} />
                            <div className="flex flex-col items-start gap-0.5">
                              <Link className={styles.enlaceFila} to={conPeriodo(`/deuda?banco=${encodeURIComponent(a.acreedor)}&vista=creditos`, periodoActual)}>
                                {a.acreedor}
                                <span className="ds-visually-hidden"> · ver créditos</span>
                              </Link>
                              <VerDetalle href={conPeriodo(`/deuda?banco=${encodeURIComponent(a.acreedor)}&vista=creditos`, periodoActual)} de={a.acreedor} />
                            </div>
                          </div>
                        ),
                      },
                      { header: 'Créditos', align: 'right', render: (a) => a.creditos.filter((c) => !c.liquidado).length },
                      { header: 'Saldo · %', align: 'right', render: (a) => <SaldoConProporcion saldo={a.saldo} porcentaje={a.porcentaje} /> },
                    ]}
                    filas={porAcreedor.filter((a) => a.saldo > 0)}
                    filaKey={(a) => a.acreedor}
                    total={['Total', porAcreedor.reduce((s, a) => s + a.creditos.filter((c) => !c.liquidado).length, 0), formatCurrency(resumen.saldoAlCierre!)]}
                  />
                  ) : (
                    // Misma información por crédito que el explorador de la deuda (columnas compartidas) + % del total y «Ver detalle».
                    <div>
                      {presentacion === 'tarjetas' ? (
                        <div className="flex flex-col gap-4 pb-2 pt-3">
                          {gruposBanca.map((g) => (
                            <section key={g.categoria} aria-labelledby={`grupo-${g.categoria.replace(/\s+/g, '-')}`} className={styles.grupoBanca}>
                              <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                                <div>
                                  <Text variant="title-medium" as="h4" id={`grupo-${g.categoria.replace(/\s+/g, '-')}`}>
                                    {g.categoria}
                                  </Text>
                                  <Text variant="body-small" color="on-surface-variant">
                                    {g.filas.length} {g.filas.length === 1 ? 'crédito' : 'créditos'} con saldo
                                  </Text>
                                </div>
                                <dl className="flex flex-wrap gap-x-6 gap-y-1">
                                  <div>
                                    <dt className="text-xs text-on-surface-variant">Saldo al cierre</dt>
                                    <dd className="text-lg font-semibold tabular-nums"><ContadorMoneda valor={g.saldo} /></dd>
                                  </div>
                                  <div>
                                    <dt className="text-xs text-on-surface-variant">Del total</dt>
                                    <dd className="text-lg font-semibold tabular-nums"><ContadorPorcentaje valor={g.porcentajeTotal} /></dd>
                                  </div>
                                  <div>
                                    <dt className="text-xs text-on-surface-variant">Pagado</dt>
                                    <dd className="text-lg font-semibold tabular-nums">{g.pagado === null ? '—' : <ContadorPorcentaje valor={g.pagado} />}</dd>
                                  </div>
                                </dl>
                              </header>
                              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label={`Créditos de ${g.categoria.toLowerCase()}`}>
                                {g.filas.map((f) => (
                                  <li key={f.credito.id} className="flex">
                                    <TarjetaCredito fila={f} corte={corteSaldo} porcentaje={f.porcentaje} href={conPeriodo(`/deuda/${f.credito.id}`, periodoActual)} />
                                  </li>
                                ))}
                              </ul>
                            </section>
                          ))}
                        </div>
                      ) : (
                      <DataTable
                        caption="Créditos con saldo al corte"
                        columns={columnasInicio}
                        rows={filasCreditos}
                        rowKey={(r) => r.credito.id}
                        orden={ordenCreditos}
                        onOrdenChange={setOrdenCreditos}
                      />
                      )}
                      <p className="flex flex-wrap justify-between gap-2 border-t border-outline-variant px-4 py-3 text-sm font-medium">
                        <span>Total · {filasCreditos.length} créditos con saldo</span>
                        <span className="tabular-nums"><ContadorMoneda valor={resumen.saldoAlCierre!} /> · 100.0 %</span>
                      </p>
                    </div>
                  )}
                </div>
                {vistaDistribucion === 'tipo' && (
                  <div className="px-3 pb-4">
                    <Button variant="text" size="small" trailingIcon="arrow_forward" href="/composicion" className="!h-auto min-h-8 whitespace-normal text-left">
                      Gráficas, desglose por crédito y exportación
                    </Button>
                  </div>
                )}
              </Tile>

              <Tile
                as="section"
                aria-labelledby="titulo-evolucion"
                title={<span id="titulo-evolucion">Evolución del saldo</span>}
                headingLevel={3}
                subtitle={`Saldo al cierre de cada mes, ${mesMin(evolucion[0]?.mes ?? corteSaldo!)} a ${mesMin(corteSaldo!)} · cada punto es una existencia, no una suma`}
              >
                <SegmentedButton
                  size="small"
                  aria-label="Vista de la evolución"
                  options={[
                    { value: 'grafica', label: 'Gráfica' },
                    { value: 'tabla', label: 'Tabla' },
                  ]}
                  value={vistaEvolucion}
                  onChange={setVistaEvolucion}
                />
                {vistaEvolucion === 'grafica' ? (
                  <SaldoLineChart data={evolucion} />
                ) : (
                  <div className="max-h-[320px] overflow-y-auto scrollbar-thin">
                    <TablaDatos
                      columnas={[
                        { header: 'Mes', render: (p) => monthShortLabel(p.mes) },
                        { header: 'Saldo al cierre (MXN)', align: 'right', render: (p) => formatCurrency(p.saldo) },
                      ]}
                      filas={[...evolucion].reverse()}
                      filaKey={(p) => p.mes}
                    />
                  </div>
                )}
              </Tile>
            </BentoGrid>
          </Nivel>
        </>
      )}

      {/* NIVEL 4 · a dónde ir después. */}
      <Nivel id="titulo-accesos" titulo="Consultar y reportar">
        <BentoGrid as="ul">
          {[
            { icon: 'account_balance', titulo: 'Créditos y expedientes', detalle: 'Banco, crédito, disposición e información contractual', ruta: '/deuda' },
            { icon: 'query_stats', titulo: 'Saldos, pagos e intereses', detalle: 'Consultas por banco, crédito o tipo de deuda', ruta: '/pagos' },
            { icon: 'playlist_add_check', titulo: 'Reporte ejecutivo', detalle: seleccionReporte.length ? `${seleccionReporte.length} elementos seleccionados` : 'Arma un reporte con gráficas y tablas', ruta: '/reportes/ejecutivo' },
            { icon: 'description', titulo: 'Reportes institucionales', detalle: 'Formato 02, Formato 01 (preliminar) y formatos pendientes de definición', ruta: '/reportes' },
          ].map((a) => (
            <li key={a.ruta} className="col-span-full flex md:col-span-3 xl:col-span-3">
              <Card as="button" interactive className="flex w-full items-start gap-3 text-left" onClick={() => navigate(a.ruta)}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-nested bg-primary-container text-on-primary-container">
                  <Icon name={a.icon} />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <Text variant="title-small" as="span">
                    {a.titulo}
                  </Text>
                  <Text variant="body-small" color="on-surface-variant" as="span">
                    {a.detalle}
                  </Text>
                </span>
              </Card>
            </li>
          ))}
        </BentoGrid>
      </Nivel>

      <SimulatedDataNotice />

      {/* Universo: deuda estatal del Poder Ejecutivo; lo municipal es un módulo aparte y no se suma. */}
      <AvisoUniverso
        universo="estatal"
        accion={
          <Button variant="outlined" size="small" icon="location_city" href="/municipal">
            Municipios · flujo conceptual
          </Button>
        }
      />
    </div>
  )
}
