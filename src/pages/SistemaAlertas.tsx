import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BentoGrid, Button, Divider, SegmentedButton, Tag, Text, Tile } from '@ds/index'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { Expandible } from '@/components/ui/Expandible'
import { useAppState } from '@/context/AppStateContext'
import {
  ENTIDAD_PROPIA,
  ETIQUETA_RANGO,
  ETIQUETA_RESULTADO,
  FECHA_DESCARGA_SDA,
  INDICADORES_SDA,
  PERIODOS_SDA,
  PERIODOS_SDA_CONSULTA,
  diferenciasIldEntreArchivos,
  estaPublicado,
  etiquetaPeriodoSda,
  fuenteMedicion,
  medicionPublicada,
  periodoSdaParaCorte,
  notasVariables,
  periodoAnteriorSda,
  reproducirCampeche,
  type ReproduccionIndicador,
} from '@/data/sda'
import { formatCurrency, formatDateLong } from '@/utils/format'
import { ComparativoEstatal } from '@/pages/alertas/ComparativoEstatal'
import { etiquetaPeriodo, periodoTrimestre, resolverPeriodo, serializarPeriodo } from '@/utils/periodos'
import { DISPONIBILIDAD } from '@/data'
import { NavegacionEstrategica } from '@/components/analitica/NavegacionEstrategica'
import { LecturaIndicador } from '@/components/analitica/LecturaIndicador'

const pct = (v: number | null) => (v === null ? 'No disponible' : `${v.toFixed(1)} %`)
const signo = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '')

/** Periodo del prototipo (trimestre) que corresponde a una medición 'YYYY-nT'. */
const periodoDeMedicion = (p: string) => periodoTrimestre(Number(p.slice(0, 4)), Number(p[5]))

/**
 * Modo embebido (página única de Inteligencia financiera): la vista es fija, la medición la controla la
 * página (una sola medición para Alertas y Comparativo) y se puede ocultar el selector o el pie.
 */
export interface SistemaAlertasEmbebido {
  vista: 'campeche' | 'comparativo'
  medicion: string
  setMedicion: (m: string) => void
  mostrarSelector: boolean
  mostrarPie: boolean
}

export default function SistemaAlertas({ embebido }: { embebido?: SistemaAlertasEmbebido } = {}) {
  // Medición inicial: la publicada que corresponde al periodo consultado (la del trimestre del corte o la
  // anterior más cercana). Si el periodo es anterior a toda publicación, la más reciente, con aviso.
  const { periodo: periodoConsulta, alternarEnReporte, estaEnReporte } = useAppState()
  const corteConsulta = resolverPeriodo(periodoConsulta, DISPONIBILIDAD).corteSaldo
  const medicionDelPeriodo = corteConsulta ? periodoSdaParaCorte(corteConsulta) : null
  const [medicionLocal, setMedicionLocal] = useState(medicionDelPeriodo ?? PERIODOS_SDA[PERIODOS_SDA.length - 1])
  const medicion = embebido?.medicion ?? medicionLocal
  const setMedicion = embebido?.setMedicion ?? setMedicionLocal
  // La vista vive en la URL: el menú enlaza directo al comparativo interestatal (?vista=comparativo).
  const [params] = useSearchParams()
  const vista: 'campeche' | 'comparativo' = embebido?.vista ?? (params.get('vista') === 'comparativo' ? 'comparativo' : 'campeche')
  const publicado = estaPublicado(medicion)
  const pub = useMemo(() => medicionPublicada(ENTIDAD_PROPIA, medicion), [medicion])
  const repro = useMemo(() => reproducirCampeche(medicion), [medicion])
  const fuente = fuenteMedicion(medicion)
  const anterior = periodoAnteriorSda(medicion)
  const pubAnterior = anterior ? medicionPublicada(ENTIDAD_PROPIA, anterior) : null
  const diferenciasArchivos = useMemo(() => diferenciasIldEntreArchivos(), [])
  const periodoReporte = serializarPeriodo(periodoDeMedicion(medicion))
  const enReporte = estaEnReporte('sda-indicadores', periodoReporte)

  return (
    <div className="flex flex-col gap-6">
      {!embebido && <NavegacionEstrategica />}
      {(!embebido || embebido.mostrarSelector) && (
      <div className="flex flex-col gap-3" role="group" aria-label="Medición del Sistema de Alertas">
          <div className="flex min-w-0 max-w-full flex-col gap-1.5">
            <Text variant="label-medium" color="on-surface-variant" id="medicion-label">
              Medición
            </Text>
            <SegmentedButton
              aria-labelledby="medicion-label"
              options={PERIODOS_SDA_CONSULTA.map((p) => ({
                value: p,
                label: `${etiquetaPeriodoSda(p)}${estaPublicado(p) ? '' : ' · sin archivo'}`,
              }))}
              value={medicion}
              onChange={setMedicion}
            />
          </div>
          {medicion !== medicionDelPeriodo && (
            <InlineNotice tone="info" bordered={false}>
              La medición mostrada ({etiquetaPeriodoSda(medicion)}) no corresponde al periodo consultado ({medicionDelPeriodo ? etiquetaPeriodoSda(medicionDelPeriodo) : etiquetaPeriodo(periodoConsulta)}
              {medicionDelPeriodo ? '' : ': no hay medición publicada para ese periodo'}). Los indicadores son publicaciones trimestrales de SHCP y
              no se recalculan a otro corte.
            </InlineNotice>
          )}
      </div>
      )}

      <div className="flex flex-col gap-6">
      {!publicado || !pub || !fuente ? (
        <EmptyState
          title={`${etiquetaPeriodoSda(medicion)} no está disponible en el prototipo`}
          description="No hay un archivo de resultados incorporado para esta medición. Consulta las mediciones disponibles; aquí no se estima un resultado."
        />
      ) : vista === 'comparativo' ? (
        <ComparativoEstatal medicion={medicion} />
      ) : (
        <>


          <BentoGrid>
          <Tile
            variant="accent"
            title={`Resultado publicado · ${etiquetaPeriodoSda(medicion)}`}
            icon="verified"
            actions={
              <div className="flex flex-wrap gap-2">
                <Button variant="outlined" size="small" icon="picture_as_pdf" href={`/reportes/seccion/sda-indicadores?p=${encodeURIComponent(periodoReporte)}`}>
                  PDF / Excel
                </Button>
                <Button
                  variant="filled"
                  size="small"
                  icon={enReporte ? 'check' : 'playlist_add'}
                  aria-pressed={enReporte}
                  onClick={() =>
                    alternarEnReporte({
                      graficaId: 'sda-indicadores',
                      titulo: 'Sistema de Alertas · indicadores de Campeche',
                      periodo: periodoReporte,
                      etiquetaPeriodo: `Medición ${etiquetaPeriodoSda(medicion)}`,
                    })
                  }
                >
                  {enReporte ? 'En el reporte' : 'Agregar al reporte'}
                </Button>
              </div>
            }
          >
            <Text variant="headline-medium" as="p" style={{ fontWeight: 'var(--md-ref-weight-semibold)' }}>
              Código {pub.resultadoCodigo}
            </Text>
            <Text variant="body-small" color="on-surface-variant">
              Permite consultar el seguimiento publicado de la entidad. La medición trimestral no determina por sí sola el
              techo de financiamiento: la vinculante es la de Cuenta Pública. No constituye autorización para contratar deuda.
            </Text>
          </Tile>

            {INDICADORES_SDA.map((d, i) => {
              const valor = [pub.ind1, pub.ind2, pub.ind3][i]
              const rango = [pub.rango1, pub.rango2, pub.rango3][i]
              const valorAnterior = pubAnterior ? [pubAnterior.ind1, pubAnterior.ind2, pubAnterior.ind3][i] : null
              return (
                <Tile key={d.numero} span={4} spanMedium={6} as="section" aria-labelledby={`ind-${d.numero}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Text variant="label-medium" color="on-surface-variant">
                        Indicador {d.numero} · {d.siglas}
                      </Text>
                      <Text variant="title-medium" as="h2" id={`ind-${d.numero}`}>
                        {d.nombre}
                      </Text>
                    </div>
                    <FichaBoton fichaId={d.fichaId} />
                  </div>

                  <div>
                  <div className="flex flex-wrap items-baseline gap-3">
                    <Text variant="display-small" as="span" className="tabular-nums">
                      {pct(valor)}
                    </Text>
                    <Tag label="Publicado por SHCP" icon="verified" tone="success" />
                  </div>
                  <p className="mt-1 text-xs text-on-surface-variant">Porcentaje (%) · medición {etiquetaPeriodoSda(medicion)}</p>
                  <p className="mt-1 text-[13px] text-on-surface-variant">
                    Rango publicado: {rango === null ? 'No disponible' : `${ETIQUETA_RANGO[rango] ?? '—'} (código ${rango}, etiqueta deducida)`}
                  </p>
                  {anterior && valor !== null && valorAnterior !== null && (
                    <p className="mt-1 text-[13px] text-on-surface-variant">
                      {etiquetaPeriodoSda(anterior)}: {pct(valorAnterior)} ·{' '}
                      <span className="tabular-nums">
                        {signo(valor - valorAnterior)}
                        {Math.abs(valor - valorAnterior).toFixed(1)} puntos porcentuales
                      </span>
                    </p>
                  )}
                  </div>

                  <Expandible>
                  <Divider />
                  <LecturaIndicador lectura={{
                    queMide: `(${d.numerador}) / (${d.denominador}) × 100.`,
                    periodo: `Medición ${etiquetaPeriodoSda(medicion)}. ${d.numero === 2 ? 'Pagos e ingresos de los últimos doce meses; no solo del trimestre.' : 'Numerador al cierre del trimestre e ingresos de los últimos doce meses.'}`,
                    interpretacion: d.queSignifica,
                    fuente: `${fuente.titulo} · ${fuente.archivo}`,
                    fuenteUrl: fuente.url,
                    limitaciones: 'El rango y el resultado tienen etiquetas deducidas. El recálculo propio no sustituye el valor publicado; las diferencias metodológicas siguen pendientes. Este universo no equivale a la cartera simulada del Poder Ejecutivo.',
                  }} />

                  {repro && <Recalculo r={repro[i]} />}
                  </Expandible>
                </Tile>
              )
            })}

          {diferenciasArchivos.length > 0 && (
            <Tile
              title="Diferencias entre archivos de SHCP"
              icon="difference"
              subtitle="Mismo trimestre, ingresos de libre disposición distintos según el archivo de cada medición. Por aclarar con la metodología (P-04)."
            >
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full border-collapse text-[13px] tabular-nums">
                  <thead>
                    <tr className="border-b border-divider-tabla text-xs text-on-surface-variant">
                      <th className="px-2 py-2 text-left">Trimestre</th>
                      {PERIODOS_SDA.map((p) => (
                        <th key={p} className="px-2 py-2 text-right">
                          ILD según archivo {etiquetaPeriodoSda(p)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {diferenciasArchivos.map((d) => (
                      <tr key={d.trimestre} className="border-b border-divider-tabla">
                        <td className="px-2 py-1.5">{etiquetaPeriodoSda(d.trimestre)}</td>
                        {PERIODOS_SDA.map((p) => (
                          <td key={p} className="px-2 py-1.5 text-right">
                            {d.valores[p] === undefined ? '—' : formatCurrency(d.valores[p])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Tile>
          )}

          <Tile title="Notas de la fuente" icon="notes" variant="tonal">
            <Expandible>
              <ul className="list-disc space-y-1.5 pl-5 text-[13px] text-on-surface-variant [overflow-wrap:anywhere]">
                <li>{fuente.notas}</li>
                {notasVariables(medicion).map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </Expandible>
          </Tile>
          </BentoGrid>

          <InlineNotice tone="info" bordered={false}>
            <strong>Dato oficial publicado por SHCP.</strong> {fuente.titulo}. Archivo{' '}
            <a href={fuente.url} target="_blank" rel="noreferrer" className="underline">
              {fuente.archivo}
            </a>
            , descargado el {formatDateLong(FECHA_DESCARGA_SDA)}. El archivo no indica fecha de publicación.
          </InlineNotice>
        </>
      )}
      </div>

      {(!embebido || embebido.mostrarPie) && (
      <p className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
        <Tag label="Valores publicados por SHCP" icon="verified" tone="success" /> con recálculos y referencias propios identificados. El resto de la
        plataforma usa datos de demostración: los saldos de ejemplo no corresponden a la deuda real de {ENTIDAD_PROPIA}.
      </p>
      )}
    </div>
  )
}

function Recalculo({ r }: { r: ReproduccionIndicador }) {
  return (
    <details className="rounded-nested border border-dashed border-outline-variant bg-surface-container-low px-4 py-3 text-[13px]">
      <summary className="cursor-pointer font-medium text-on-surface">Verificación propia · {r.reproducido ? 'coincide al decimal publicado' : 'difiere del publicado'}</summary>
      <div className="mt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-on-surface">Recálculo propio · verificación, no oficial</span>
        <Tag label={r.reproducido ? 'Se reproduce' : 'No se reproduce'} icon={r.reproducido ? 'check_circle' : 'help'} tone={r.reproducido ? 'success' : 'neutral'} />
      </div>
      <p className="mt-1 tabular-nums text-on-surface">
        {r.propio.toFixed(2)} %
        {r.diferenciaPp !== null && (
          <span className="text-on-surface-variant">
            {' '}
            · diferencia {signo(r.diferenciaPp)}
            {Math.abs(r.diferenciaPp).toFixed(2)} pp
          </span>
        )}
      </p>
      <details className="mt-1.5">
        <summary className="cursor-pointer text-on-surface-variant hover:text-on-surface">Ver numerador y denominador</summary>
        <table className="mt-2 w-full text-xs tabular-nums">
          <tbody>
            {r.numerador.map((m) => (
              <tr key={m.etiqueta}>
                <td className="py-0.5 pr-2 text-on-surface-variant">{m.etiqueta}</td>
                <td className="py-0.5 text-right">{formatCurrency(m.valor)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={2} className="border-t border-divider-tabla pt-1 text-xs font-medium text-on-surface-variant">
                Denominador
              </td>
            </tr>
            {r.denominador.map((m) => (
              <tr key={m.etiqueta}>
                <td className="py-0.5 pr-2 text-on-surface-variant">{m.etiqueta}</td>
                <td className="py-0.5 text-right">{formatCurrency(m.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {!r.reproducido && (
        <p className="mt-1.5 text-on-surface-variant">
          Con las variables publicadas y las fórmulas del handover no se obtiene el valor oficial. Se muestra el oficial; la
          diferencia queda para revisar con la metodología de SHCP.
        </p>
      )}
      </div>
    </details>
  )
}
