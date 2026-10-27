import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BentoGrid, Button, Card, Icon, SegmentedButton, Tag, Text, Tile } from '@ds/index'
import { SaldoLineChart } from '@/components/charts/SaldoLineChart'
import { TablaDatos } from '@/components/charts/ChartFrame'
import { EmptyState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { useAppState } from '@/context/AppStateContext'
import { CORTES, resumenPeriodo, composicionPorCategoria, composicionAcreedorConCreditos, evolucionSaldoTotal } from '@/data'
import { formatCurrency } from '@/utils/format'
import { addMonths, monthLabel, monthShortLabel } from '@/utils/dates'
import { PanelTrazabilidad } from '@/components/trazabilidad/PanelTrazabilidad'
import { AvisoUniverso } from '@/components/ui/Universo'
import { conciliarFormato02, trazaFlujo, trazaSaldoTotal } from '@/data/trazabilidad'
import { generarFormato02Institucional } from '@/data/reportes/formato02'
import { serializarPeriodo } from '@/utils/periodos'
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
      <span className="whitespace-nowrap font-medium tabular-nums text-on-surface">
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
  const { periodo, compararAnioAnterior, seleccionReporte } = useAppState()
  const [vistaEvolucion, setVistaEvolucion] = useState<'grafica' | 'tabla'>('grafica')
  const resumen = useMemo(() => resumenPeriodo(periodo), [periodo])
  const { resuelto, comparativo } = resumen
  const corteSaldo = resuelto.corteSaldo

  const porCategoria = useMemo(() => (corteSaldo ? composicionPorCategoria(corteSaldo) : []), [corteSaldo])
  const porAcreedor = useMemo(() => (corteSaldo ? composicionAcreedorConCreditos(corteSaldo) : []), [corteSaldo])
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
    <div className="flex flex-col gap-8">
      {/* Universo: deuda estatal del Poder Ejecutivo; lo municipal es un módulo aparte y no se suma. */}
      <AvisoUniverso
        universo="estatal"
        accion={
          <Button variant="outlined" size="small" icon="location_city" href="/municipal">
            Municipios · flujo conceptual
          </Button>
        }
      />

      {/* Contexto: periodo consultado y estado de los datos. */}
      <div className="flex flex-col gap-3">
        <PeriodoSelector />
        <PeriodoEstadoNotice resuelto={resuelto} />
      </div>

      {sinDatos ? (
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
      ) : (
        <>
          {/* NIVEL 1 · existencia al corte: el dato dominante. */}
          <BentoGrid>
            <Tile as="section" aria-labelledby="titulo-saldo" className={styles.heroe}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1">
                    <Text variant="title-medium" as="h2" id="titulo-saldo">
                      Saldo insoluto total · deuda estatal
                    </Text>
                    <FichaBoton fichaId="saldo-insoluto" />
                  </div>
                  <Text variant="body-medium" color="on-surface-variant">
                    {resuelto.saldoEsCierreDelPeriodo ? 'Al cierre de' : 'Al último cierre disponible:'} {mesMin(corteSaldo!)}
                  </Text>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Tag label="Existencia al cierre · no se suma entre periodos" icon="inventory_2" />
                  <Tag label="Demostración · datos no oficiales" icon="science" tone="warning" />
                </div>
              </div>

              <p className={styles.cifraPrincipal}>
                <span className="tabular-nums">{formatCurrency(resumen.saldoAlCierre!)}</span>
                <span className={styles.unidad}>MXN</span>
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Text variant="body-medium" color="on-surface-variant" as="div">
                  {resumen.creditosActivos ?? 0} créditos vigentes o próximos a vencer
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
                <div className="flex flex-wrap gap-2">
                  <PanelTrazabilidad
                    traza={trazaSaldo}
                    etiquetaBoton="¿De dónde sale este saldo?"
                    // Solo se concilia cuando el Formato 02 tiene el mismo corte que el saldo mostrado.
                    conciliacion={conciliacionF02 && conciliacionF02.corte === corteSaldo ? conciliacionF02 : null}
                  />
                  <Button variant="text" size="small" icon="donut_large" href="/composicion">
                    Composición
                  </Button>
                  <Button variant="text" size="small" icon="account_balance" href="/deuda?vista=bancos">
                    Saldo por banco y créditos
                  </Button>
                </div>
              </div>
            </Tile>
          </BentoGrid>

          {/* NIVEL 2 · flujos del periodo: lo pagado, con periodo y unidad explícitos. */}
          <Nivel
            id="titulo-flujos"
            titulo={`Pagado en el periodo · ${etiquetaFlujos}`}
            detalle={`Flujos: suma de los pagos de ${mesesTexto} · pesos (MXN)`}
          >
            <BentoGrid>
              {[
                { id: 'capital', titulo: 'Amortizaciones de capital', ficha: 'amortizaciones-periodo', valor: resumen.flujos.capital, ref: flujosRef?.flujos.capital ?? null, consulta: 'Amortizaciones' },
                { id: 'intereses', titulo: 'Intereses pagados', ficha: 'intereses-periodo', valor: resumen.flujos.intereses, ref: flujosRef?.flujos.intereses ?? null, consulta: 'Intereses' },
              ].map((f) => (
                <Tile key={f.id} span={6} spanMedium={3} as="section" aria-labelledby={`titulo-${f.id}`}>
                  <div className="flex items-center gap-1">
                    <Text variant="title-small" color="on-surface-variant" as="h3" id={`titulo-${f.id}`}>
                      {f.titulo}
                    </Text>
                    <FichaBoton fichaId={f.ficha} />
                  </div>
                  <p className={styles.cifraSecundaria}>
                    <span className="tabular-nums">{formatCurrency(f.valor)}</span>
                    <span className={styles.unidad}>MXN</span>
                  </p>
                  <Text variant="body-small" color="on-surface-variant" as="div">
                    Pagado de {etiquetaFlujos}
                    {compararAnioAnterior && (
                      <>
                        {' · '}
                        <Variacion actual={f.valor} referencia={f.ref} etiqueta={etiquetaFlujosRef} />
                      </>
                    )}
                  </Text>
                  <div className="-mb-2 -ml-3 mt-auto flex flex-wrap">
                    <PanelTrazabilidad traza={f.id === 'capital' ? trazaCapital : trazaIntereses} etiquetaBoton="Composición" />
                    <Button variant="text" size="small" trailingIcon="arrow_forward" href={`/pagos?consulta=${f.consulta}&agrupar=Banco`}>
                      {f.id === 'capital' ? 'Capital pagado por banco' : 'Intereses pagados por banco'}
                    </Button>
                  </div>
                </Tile>
              ))}
            </BentoGrid>
          </Nivel>

          {/* NIVEL 3 · resumen analítico: tablas que cuadran con el total + evolución. */}
          <Nivel id="titulo-distribucion" titulo="Distribución y evolución del saldo" detalle={`Saldo insoluto al cierre de ${mesMin(corteSaldo!)} · pesos (MXN)`}>
            <BentoGrid>
              <Tile
                span={7}
                spanMedium={6}
                padding="none"
                as="section"
                aria-labelledby="titulo-acreedor"
                title={<span id="titulo-acreedor">Por acreedor</span>}
                headingLevel={3}
                subtitle="Selecciona un acreedor para ver sus créditos"
              >
                <div className={`${styles.tabla} ${styles.sinCol2Movil}`}>
                  <TablaDatos
                    columnas={[
                      {
                        header: 'Acreedor',
                        render: (a) => (
                          <button type="button" className={styles.enlaceFila} onClick={() => navigate(`/deuda?banco=${encodeURIComponent(a.acreedor)}&vista=creditos`)}>
                            {a.acreedor}
                            <span className="ds-visually-hidden"> · ver créditos</span>
                          </button>
                        ),
                      },
                      { header: 'Créditos con saldo', align: 'right', render: (a) => a.creditos.filter((c) => !c.liquidado).length },
                      { header: 'Saldo', align: 'right', render: (a) => formatCurrency(a.saldo) },
                      {
                        header: '% del total',
                        align: 'right',
                        render: (a) => (
                          <span className="inline-flex items-center justify-end gap-2">
                            <Proporcion valor={a.porcentaje} />
                            {pct(a.porcentaje)}
                          </span>
                        ),
                      },
                    ]}
                    filas={porAcreedor.filter((a) => a.saldo > 0)}
                    filaKey={(a) => a.acreedor}
                    total={['Total', porAcreedor.reduce((s, a) => s + a.creditos.filter((c) => !c.liquidado).length, 0), formatCurrency(resumen.saldoAlCierre!), '100.0 %']}
                  />
                </div>
              </Tile>

              <Tile
                span={5}
                spanMedium={6}
                padding="none"
                as="section"
                aria-labelledby="titulo-banca"
                title={<span id="titulo-banca">Por tipo de banca</span>}
                headingLevel={3}
                subtitle="Comercial y de desarrollo"
              >
                <div className={styles.tabla}>
                  <TablaDatos
                    columnas={[
                      {
                        header: 'Tipo de banca',
                        render: (c) => (
                          <button type="button" className={styles.enlaceFila} onClick={() => navigate(`/deuda?tipo=${encodeURIComponent(c.clave)}&vista=bancos`)}>
                            {c.clave}
                            <span className="ds-visually-hidden"> · ver créditos</span>
                          </button>
                        ),
                      },
                      { header: 'Saldo', align: 'right', render: (c) => formatCurrency(c.saldo) },
                      { header: '% del total', align: 'right', render: (c) => pct(c.porcentaje) },
                    ]}
                    filas={porCategoria}
                    filaKey={(c) => c.clave}
                    total={['Total', formatCurrency(resumen.saldoAlCierre!), '100.0 %']}
                  />
                </div>
                <div className="mt-auto px-3 pb-4">
                  <Button variant="text" size="small" trailingIcon="arrow_forward" href="/composicion">
                    Gráficas, desglose por crédito y exportación
                  </Button>
                </div>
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
    </div>
  )
}
