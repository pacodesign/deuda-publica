import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BentoGrid, SegmentedButton, Text, Tile } from '@ds/index'
import { IndicadorEstrategico, LecturaIndicador } from '@/components/analitica/LecturaIndicador'
import { NavegacionEstrategica } from '@/components/analitica/NavegacionEstrategica'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { HBarChart } from '@/components/charts/HBarChart'
import { SERIE_1 } from '@/components/charts/paleta'
import { GraficaCostoCartera } from '@/components/reportes/GraficaDeBloque'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { EmptyState, InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { useAppState } from '@/context/AppStateContext'
import { DISPONIBILIDAD, costoPorCredito, serieCosto, type Granularidad } from '@/data'
import { construirBloque } from '@/data/reportes/bloques'
import { formatCurrency, formatMillones } from '@/utils/format'
import { resolverPeriodo, serializarPeriodo } from '@/utils/periodos'
import { monthLabel } from '@/utils/dates'

/** `embebido`: dentro de la página única de Inteligencia financiera (sin la navegación interna propia). */
export default function CostoFinanciero({ embebido = false }: { embebido?: boolean } = {}) {
  const { periodo } = useAppState()
  const [granularidad, setGranularidad] = useState<Granularidad>('trimestre')
  const resuelto = useMemo(() => resolverPeriodo(periodo, DISPONIBILIDAD), [periodo])
  const periodoId = serializarPeriodo(periodo)
  const bloqueCartera = useMemo(() => construirBloque(`costo-cartera-${granularidad}`, periodo), [granularidad, periodo])
  const bloqueCreditos = useMemo(() => construirBloque('costo-creditos', periodo), [periodo])
  const creditos = useMemo(() => costoPorCredito(periodo), [periodo])
  const filasCartera = useMemo(
    () => (bloqueCartera ? serieCosto(granularidad).filter((f) => f.corteCierre <= bloqueCartera.corte) : []),
    [bloqueCartera, granularidad],
  )
  const totalIntereses = creditos.reduce((s, c) => s + c.intereses, 0)
  const totalCapital = creditos.reduce((s, c) => s + c.capital, 0)
  const fuenteCosto = 'Pagos, saldos y tasas de demostración del prototipo; historial de sobretasas ilustrativo. No son cifras oficiales de SAFIN.'
  const meses = resuelto.mesesFlujo
  const cobertura = meses.length ? `${monthLabel(meses[0])} a ${monthLabel(meses[meses.length - 1])} · ${meses.length} mes(es) con datos` : 'Sin meses disponibles'

  return (
    <div className="flex flex-col gap-6">
      {!embebido && <NavegacionEstrategica />}
      <div className="flex flex-col gap-3">
        <Text variant="body-medium" color="on-surface-variant" className="max-w-3xl">
          Costo financiero descriptivo de la cartera y de cada crédito: lo pagado (capital e intereses), la tasa vigente al
          cierre y los cambios contractuales. La tasa implícita anualizada es una estimación y se señala como tal.
        </Text>
        <Tile as="section" aria-label="Periodo de consulta y frecuencia de la serie">
          <div className="flex flex-wrap items-end gap-4">
            <PeriodoSelector mostrarComparacion={false} />
            <div className="flex min-w-0 max-w-full flex-col gap-1.5">
              <Text variant="label-medium" color="on-surface-variant" id="granularidad-label">
                Serie de la cartera
              </Text>
              <SegmentedButton
                aria-labelledby="granularidad-label"
                options={[
                  { value: 'trimestre', label: 'Trimestral' },
                  { value: 'anio', label: 'Anual' },
                ]}
                value={granularidad}
                onChange={(g) => setGranularidad(g as Granularidad)}
              />
            </div>
          </div>
          <PeriodoEstadoNotice resuelto={resuelto} />
        </Tile>
      </div>

      <InlineNotice tone="info">
        <strong>Histórico simulado:</strong> pagos de capital e intereses, saldos, TIIE y sobretasas vigentes (datos de demostración).{' '}
        <strong>Estimación:</strong> tasa implícita anualizada (%) = intereses pagados / saldo promedio × 12 / meses del periodo × 100.
        Comisiones: sin dato en el prototipo.
      </InlineNotice>

      {!bloqueCreditos ? (
        <EmptyState title="Sin información para este periodo" description="Elige un periodo dentro de los cortes disponibles." />
      ) : (
        <>
          <BentoGrid>
            <IndicadorEstrategico nombre="Intereses pagados" valor={formatCurrency(totalIntereses)} contexto={`MXN · ${cobertura}`} origen="demostracion" fichaId="intereses-periodo" lectura={{
              queMide: 'Suma de los intereses pagados en los meses disponibles del periodo elegido.',
              periodo: cobertura,
              interpretacion: 'Permite identificar el gasto por intereses y profundizar en los créditos que lo explican. Un mayor importe puede responder a más saldo, más meses o tasas distintas.',
              fuente: fuenteCosto,
              limitaciones: 'No incluye comisiones ni otros costos sin información. Un periodo parcial no equivale a un año o trimestre completo.',
            }} />
            <IndicadorEstrategico nombre="Capital pagado" valor={formatCurrency(totalCapital)} contexto={`MXN · ${cobertura}`} origen="demostracion" fichaId="amortizaciones-periodo" lectura={{
              queMide: 'Suma de las amortizaciones de capital en los meses disponibles del periodo elegido.',
              periodo: cobertura,
              interpretacion: 'Muestra cuánto principal se amortizó. Se presenta junto a los intereses para distinguir devolución de capital y gasto financiero.',
              fuente: fuenteCosto,
              limitaciones: 'La amortización no es un interés ni un costo adicional. No determina por sí sola el cambio de saldo si existen disposiciones u otros movimientos.',
            }} />
            <Tile span={4} spanMedium={6} title="Comisiones y otros costos" variant="tonal">
              <Text variant="headline-small" as="p">Sin información</Text>
              <Text variant="body-small">El prototipo no incorpora una fuente para estos conceptos. «Sin dato» no equivale a $0.00; los intereses no representan el costo financiero integral.</Text>
              <Text variant="body-small" color="on-surface-variant">Pendiente con Víctor y Julia: fuente, cobertura y tratamiento antes de integrar estos importes.</Text>
            </Tile>
          </BentoGrid>

          <Text variant="title-medium" as="h2">Evolución histórica y detalle</Text>

          <BentoGrid>
          {bloqueCartera ? (
          <ChartFrame
            graficaId={bloqueCartera.id}
            fichaId="tasa-promedio-ponderada"
            titulo={bloqueCartera.titulo}
            subtitulo={`${bloqueCartera.subtitulo} · ${bloqueCartera.etiquetaPeriodo}`}
            periodo={periodoId}
            etiquetaPeriodo={resuelto.etiqueta}
            tabla={<TablaBloqueVista tabla={bloqueCartera.tabla} />}
            lectura={<LecturaIndicador lectura={{
              queMide: 'Flujos: capital e intereses por periodo. Tasa ponderada al cierre: suma de saldo × tasa vigente / suma de saldos de créditos variables. Tasa implícita anualizada (estimación): intereses / saldo promedio × 12 / meses × 100.',
              periodo: `Serie histórica ${bloqueCartera.etiquetaPeriodo}; hasta ${monthLabel(bloqueCartera.corte)}. La serie puede incluir periodos anteriores a la selección del resumen superior.`,
              interpretacion: 'Las barras comparan pagos en MXN. Las líneas muestran % anual: la continua es la tasa ponderada al cierre y la discontinua es una estimación del periodo. Su diferencia puede deberse al momento de medición y a cambios de tasas; no demuestra un error de cobro.',
              fuente: fuenteCosto,
              limitaciones: 'Los periodos parciales (*) tienen menos meses y no se comparan directamente con periodos completos. Las tasas y los saldos no se suman. La tasa implícita excluye comisiones y no sustituye la tasa contractual; el calendario usa tasa/12, pendiente de validación.',
            }}>
              <dl className="space-y-3">
                <div><dt className="font-medium">Tasa promedio ponderada · % anual · cálculo propio</dt><dd>Tasa vigente al cierre, ponderada por el saldo de cada crédito variable. Describe la cartera con saldo en ese cierre; no es la tasa media pagada durante el periodo.</dd></div>
                <div><dt className="font-medium">Tasa implícita anualizada · % anual · estimación</dt><dd>Intereses del periodo frente al promedio de saldos al inicio de cada mes, llevados a base anual. Sirve de contraste descriptivo; no prueba el cumplimiento del contrato.</dd></div>
                <div><dt className="font-medium">Sobretasa promedio ponderada · puntos porcentuales · cálculo propio</dt><dd>Margen vigente sobre la TIIE, ponderado por saldos al cierre. El historial del prototipo es ilustrativo; sin contratos no permite una comparación de condiciones de mercado.</dd></div>
              </dl>
            </LecturaIndicador>}
          >
            <GraficaCostoCartera filas={filasCartera} />
          </ChartFrame>
          ) : <Tile title="Sin cierres para esta granularidad"><Text variant="body-small">No hay periodos de la serie que cierren antes del corte elegido. Prueba la vista trimestral o consulta el detalle por crédito.</Text></Tile>}

          <ChartFrame
            graficaId={bloqueCreditos.id}
            fichaId="tasa-implicita"
            titulo={bloqueCreditos.titulo}
            subtitulo={`${bloqueCreditos.subtitulo} · ${bloqueCreditos.etiquetaPeriodo}`}
            periodo={periodoId}
            etiquetaPeriodo={resuelto.etiqueta}
            tabla={<TablaBloqueVista tabla={bloqueCreditos.tabla} />}
            lectura={<LecturaIndicador lectura={{
              queMide: 'Intereses pagados por crédito en MXN; la tabla añade capital, tasas al cierre, tasa implícita estimada y cambios de sobretasa.',
              periodo: `${cobertura}. Tasas vigentes al cierre de ${resuelto.corteSaldo ? monthLabel(resuelto.corteSaldo) : 'sin corte'}.`,
              interpretacion: 'Las barras se ordenan de mayor a menor importe para identificar qué créditos concentran los intereses. Abre la tabla para contrastar tasas y el expediente para consultar disposiciones y pagos.',
              fuente: fuenteCosto,
              limitaciones: 'Un crédito con más intereses no necesariamente tiene una tasa más alta: también influyen el saldo y el tiempo. Los cambios de sobretasa son ilustrativos y las comisiones no están disponibles.',
            }}>
              <dl className="space-y-3">
                <div><dt className="font-medium">TIIE de referencia · % anual</dt><dd>Valor de demostración correspondiente al mes de cierre. No es una cotización vigente de mercado; sin valor del mes se muestra «Sin dato».</dd></div>
                <div><dt className="font-medium">Sobretasa vigente · puntos porcentuales</dt><dd>Margen sobre la TIIE con vigencia al cierre. La tabla lista los cambios dentro del periodo; son ilustrativos y requieren validación contractual.</dd></div>
                <div><dt className="font-medium">Tasa integrada · % anual · cálculo propio</dt><dd>TIIE del mes de cierre más sobretasa vigente. No equivale a la tasa implícita del periodo. Para bonos cupón cero, la tabla marca «No aplica».</dd></div>
              </dl>
            </LecturaIndicador>}
          >
            <Text variant="body-small" color="on-surface-variant">
              Intereses pagados en el periodo por crédito · total {formatCurrency(totalIntereses)}
            </Text>
            <HBarChart
              anchoEtiqueta={170}
              filas={creditos
                .filter((c) => c.intereses > 0)
                .sort((a, b) => b.intereses - a.intereses)
                .map((c) => ({
                  clave: c.nombre,
                  segmentos: [{ id: c.creditoId, label: c.nombre, valor: c.intereses, color: SERIE_1, detalle: formatCurrency(c.intereses) }],
                  etiquetaValor: `${formatMillones(c.intereses)}${c.cambios.length ? ' · cambio de sobretasa en el periodo' : ''}`,
                }))}
              vacio={<p className="text-xs text-on-surface-variant">Sin intereses pagados en el periodo.</p>}
            />
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]" data-export-ignore>
              {creditos.map((c) => (
                <li key={c.creditoId}>
                  <Link to={`/deuda/${c.creditoId}?periodo=${encodeURIComponent(periodoId)}`} className="text-primary hover:underline">
                    {c.nombre}
                  </Link>
                </li>
              ))}
            </ul>
          </ChartFrame>
          </BentoGrid>
        </>
      )}

      <SimulatedDataNotice />
    </div>
  )
}
