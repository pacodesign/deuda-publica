import { useMemo, useState } from 'react'
import { BentoGrid, Button, Divider, MessageBanner, SegmentedButton, Text, Tile } from '@ds/index'
import { IndicadorEstrategico, LecturaIndicador } from '@/components/analitica/LecturaIndicador'
import { NavegacionEstrategica } from '@/components/analitica/NavegacionEstrategica'
import { Select } from '@/components/ui/Select'
import { InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { ChartFrame, TablaDatos } from '@/components/charts/ChartFrame'
import { ProyeccionChart } from '@/components/charts/ProyeccionChart'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import {
  DISPONIBILIDAD,
  CHOQUES_PB,
  HORIZONTES,
  SUPUESTOS_FIJOS,
  SUPUESTOS_INICIALES,
  idBloqueProyeccion,
  observadoUltimosMeses,
  proyectar,
  type Horizonte,
  type SupuestosProyeccion,
} from '@/data'
import { construirBloque, describirSupuestos } from '@/data/reportes/bloques'
import { formatCurrency } from '@/utils/format'
import { monthLabel } from '@/utils/dates'
import { etiquetaPeriodo, periodoMes, resolverPeriodo, serializarPeriodo } from '@/utils/periodos'
import { useAppState } from '@/context/AppStateContext'

const etiquetaHorizonte = (h: Horizonte) => (h === 'vencimiento' ? 'Hasta vencimiento' : `${h} meses`)
const etiquetaChoque = (pb: number) => (pb === 0 ? 'Sin choque (0 pb)' : `${pb > 0 ? '+' : ''}${pb} pb`)

/** `embebido`: dentro de la página única de Inteligencia financiera (sin la navegación interna propia). */
export default function Proyeccion({ embebido = false }: { embebido?: boolean } = {}) {
  const { periodo } = useAppState()
  const corteConsulta = resolverPeriodo(periodo, DISPONIBILIDAD).corteSaldo
  const [supuestos, setSupuestos] = useState<SupuestosProyeccion>(SUPUESTOS_INICIALES)
  const r = useMemo(() => proyectar(supuestos), [supuestos])
  const base = useMemo(() => proyectar({ choquePb: 0, horizonte: supuestos.horizonte }), [supuestos.horizonte])
  const observado = useMemo(() => observadoUltimosMeses(12), [])
  const bloque = useMemo(() => construirBloque(idBloqueProyeccion(supuestos), periodoMes(r.corteBase))!, [supuestos, r.corteBase])
  const esInicial = supuestos.choquePb === SUPUESTOS_INICIALES.choquePb && supuestos.horizonte === SUPUESTOS_INICIALES.horizonte
  const mesMin = (mk: string) => monthLabel(mk).toLowerCase()
  const cobertura = `${monthLabel(r.mesInicio)} a ${monthLabel(r.mesFin)}`
  const fuenteProyeccion = `Modelo de simulación del prototipo, a partir de saldos y tasas de demostración al corte de ${monthLabel(r.corteBase)}. No es una proyección oficial.`
  const diferenciaIntereses = r.totales.intereses - base.totales.intereses
  const diferenciaTexto = `${diferenciaIntereses > 0 ? '+' : diferenciaIntereses < 0 ? '−' : ''}${formatCurrency(Math.abs(diferenciaIntereses))}`
  const detalleMensual = [...observado.map((m) => ({ ...m, tipo: 'Histórico simulado' })), ...r.porMes.map((m) => ({ ...m, tipo: 'SIMULACIÓN futura' }))]

  return (
    <div className="flex flex-col gap-6">
      {!embebido && <NavegacionEstrategica />}

      <MessageBanner level="advertencia" title="Simulación · escenario hipotético">
        Pagos futuros calculados con supuestos declarados sobre datos de demostración. No es una obligación contractual ni un
        calendario confirmado ni una predicción oficial. Sirve para explorar sensibilidad bajo los supuestos elegidos.
      </MessageBanner>

      <BentoGrid>
      <Tile
        title="Supuestos"
        icon="tune"
        subtitle={`Base: saldos al corte de ${mesMin(r.corteBase)} · simulación de ${mesMin(r.mesInicio)} a ${mesMin(r.mesFin)}`}
        actions={
          <Button variant="text" size="small" icon="restart_alt" onClick={() => setSupuestos(SUPUESTOS_INICIALES)} disabled={esInicial}>
            Restablecer supuestos
          </Button>
        }
      >
        {corteConsulta !== r.corteBase && (
          <InlineNotice tone="info" bordered={false}>
            La simulación parte siempre del último corte cargado ({monthLabel(r.corteBase).toLowerCase()}). El periodo consultado (
            {etiquetaPeriodo(periodo)}) no se aplica aquí: proyectar desde un corte pasado mezclaría pagos ya observados con supuestos.
          </InlineNotice>
        )}
        <div className="flex flex-wrap items-end gap-6">
          <div className="flex flex-col gap-1">
            <Text variant="label-medium" color="on-surface-variant">
              TIIE 28 base (dato de demostración)
            </Text>
            <Text variant="body-large" className="tabular-nums">
              {r.tiieBase.toFixed(2)} % → supuesta {r.tiieSupuesta.toFixed(2)} %
            </Text>
          </div>
          <Select
            label="Choque sobre la TIIE"
            value={supuestos.choquePb}
            onChange={(e) => setSupuestos((s) => ({ ...s, choquePb: Number(e.target.value) }))}
          >
            {CHOQUES_PB.map((pb) => (
              <option key={pb} value={pb}>
                {etiquetaChoque(pb)}
              </option>
            ))}
          </Select>
          <div className="flex min-w-0 max-w-full flex-col gap-1.5">
            <Text variant="label-medium" color="on-surface-variant" id="horizonte-label">
              Horizonte
            </Text>
            <SegmentedButton
              aria-labelledby="horizonte-label"
              options={HORIZONTES.map((h) => ({ value: String(h), label: etiquetaHorizonte(h) }))}
              value={String(supuestos.horizonte)}
              onChange={(v) => setSupuestos((s) => ({ ...s, horizonte: HORIZONTES.find((h) => String(h) === v)! }))}
            />
          </div>
        </div>
        <Text variant="body-small" color="on-surface-variant">100 puntos base (pb) = 1 punto porcentual. El choque se mantiene en todos los meses simulados.</Text>
        <Divider />
        <div>
          <Text variant="label-large" color="on-surface-variant" as="h3" className="mb-1.5">
            Supuestos fijos
          </Text>
          <ul className="list-disc space-y-1 pl-5 text-[13px] text-on-surface-variant">
            {SUPUESTOS_FIJOS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </Tile>

        <IndicadorEstrategico nombre="Capital proyectado" valor={formatCurrency(r.totales.capital)} contexto={`MXN · ${cobertura}`} origen="simulacion" lectura={{
          queMide: 'Amortización de capital que resultaría del calendario lineal supuesto durante el horizonte elegido.',
          periodo: `${cobertura}; base ${monthLabel(r.corteBase)}.`,
          interpretacion: 'Permite explorar la devolución de principal en el horizonte. Cambiar solo la TIIE no modifica el capital porque el calendario supuesto permanece fijo.',
          fuente: fuenteProyeccion,
          limitaciones: 'Faltan tablas de amortización contractuales y disposiciones sin importes. No incluye el capital de bonos cupón cero ni nuevas operaciones.',
        }} />
        <IndicadorEstrategico nombre="Intereses proyectados" valor={formatCurrency(r.totales.intereses)} contexto={`MXN · ${cobertura}`} origen="simulacion" lectura={{
          queMide: 'Suma de intereses mensuales calculados sobre el saldo inicial de cada mes y la tasa supuesta.',
          periodo: `${cobertura}. ${describirSupuestos(supuestos, r.tiieBase)}.`,
          interpretacion: 'Permite explorar cuánto variarían los intereses ante un choque de TIIE; compara con el escenario sin choque para el mismo horizonte.',
          fuente: fuenteProyeccion,
          limitaciones: 'TIIE y sobretasa constantes; intereses = saldo × tasa anual / 12. Sin comisiones, refinanciamientos ni coberturas. El resultado puede subestimar pagos por información faltante.',
        }} />
        <IndicadorEstrategico nombre="Créditos que liquidarían en el horizonte" valor={`${r.porCredito.filter((c) => c.liquidaEnHorizonte).length} de ${r.porCredito.length}`} contexto="Créditos incluidos en la simulación" origen="simulacion" lectura={{
          queMide: 'Número de créditos incluidos cuyo saldo llegaría a cero dentro del horizonte con el calendario supuesto.',
          periodo: cobertura,
          interpretacion: 'Permite ubicar vencimientos dentro del escenario. El denominador solo cuenta créditos incluidos; no toda la cartera estatal.',
          fuente: fuenteProyeccion,
          limitaciones: 'Depende del calendario lineal y de las exclusiones. No confirma fechas de liquidación contractuales.',
        }} />

      <Tile title="Escenario elegido frente a escenario sin choque" icon="compare_arrows" subtitle={`SIMULACIÓN · mismo corte base, calendario y horizonte: ${cobertura}`}>
        <p className="text-[13px] text-on-surface" role="status" aria-atomic="true">Diferencia de intereses: <strong className="tabular-nums">{diferenciaTexto} MXN</strong> respecto a 0 pb. El capital no cambia al modificar solo la TIIE.</p>
        <TablaDatos columnas={[
          { header: 'Concepto', render: (f: { nombre: string; base: number; elegido: number }) => f.nombre },
          { header: 'Sin choque · 0 pb (MXN)', align: 'right', render: (f) => formatCurrency(f.base) },
          { header: `Elegido · ${etiquetaChoque(supuestos.choquePb)} (MXN)`, align: 'right', render: (f) => formatCurrency(f.elegido) },
        ]} filas={[
          { nombre: 'Capital proyectado', base: base.totales.capital, elegido: r.totales.capital },
          { nombre: 'Intereses proyectados', base: base.totales.intereses, elegido: r.totales.intereses },
        ]} filaKey={(f) => f.nombre} />
        <Text variant="body-small" color="on-surface-variant">Ambos escenarios se calculan con el mismo modelo y datos de demostración. «Sin choque» mantiene la TIIE constante; no representa un pronóstico de mercado.</Text>
      </Tile>

      <ChartFrame
        graficaId={bloque.id}
        titulo={bloque.titulo}
        subtitulo={`${bloque.subtitulo} · pesos (MXN) por mes`}
        periodo={serializarPeriodo(periodoMes(r.corteBase))}
        etiquetaPeriodo={bloque.etiquetaPeriodo}
        origen={{ tipo: 'simulacion' }}
        ayuda="Barras sólidas: histórico simulado. Barras claras: escenario futuro. La línea separa ambos periodos."
        lectura={<LecturaIndicador lectura={{
          queMide: 'Capital e intereses por mes. La tabla principal desglosa el escenario futuro por crédito; el detalle mensual distingue histórico simulado y futuro hipotético.',
          periodo: `Histórico de ${monthLabel(observado[0].mes)} a ${monthLabel(r.corteBase)}; simulación de ${cobertura}.`,
          interpretacion: 'La altura de cada barra representa los pagos de ese mes, con capital e intereses separados. El cambio de tono y la línea de inicio distinguen el escenario futuro; no indican un cambio confirmado en los pagos.',
          fuente: fuenteProyeccion,
          limitaciones: 'Sin intervalos de probabilidad ni validación contractual. Los supuestos fijos y las exclusiones se aplican también a tablas y exportaciones.',
        }} />}
        tabla={<>
          <TablaBloqueVista tabla={bloque.tabla} />
          <details className="mt-4"><summary className="cursor-pointer text-primary">Ver detalle mensual · histórico y simulación</summary>
            <TablaDatos columnas={[
              { header: 'Mes', render: (m: (typeof detalleMensual)[number]) => monthLabel(m.mes) },
              { header: 'Origen', render: (m) => m.tipo },
              { header: 'Capital (MXN)', align: 'right', render: (m) => formatCurrency(m.capital) },
              { header: 'Intereses (MXN)', align: 'right', render: (m) => formatCurrency(m.intereses) },
            ]} filas={detalleMensual} filaKey={(m) => m.mes} />
          </details>
        </>}
      >
        <ProyeccionChart observado={observado} proyectado={r.porMes} />
      </ChartFrame>
      </BentoGrid>

      {r.exclusiones.length > 0 && (
        <InlineNotice tone="warning">
          <strong>Exclusiones y faltantes de la simulación:</strong>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {r.exclusiones.map((e) => (
              <li key={e.credito + e.motivo}>
                {e.credito}: {e.motivo}
              </li>
            ))}
          </ul>
        </InlineNotice>
      )}

      <SimulatedDataNotice />
    </div>
  )
}
