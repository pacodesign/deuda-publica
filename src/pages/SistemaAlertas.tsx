import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { FichaBoton } from '@/components/ui/FichaTecnica'
import { IconCheck } from '@/components/icons'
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
  notasVariables,
  periodoAnteriorSda,
  reproducirCampeche,
  type ReproduccionIndicador,
} from '@/data/sda'
import { formatCurrency, formatDateLong } from '@/utils/format'
import { ComparativoEstatal } from '@/pages/alertas/ComparativoEstatal'
import { periodoTrimestre, serializarPeriodo } from '@/utils/periodos'

const pct = (v: number | null) => (v === null ? 'No disponible' : `${v.toFixed(1)} %`)
const signo = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '')

/** Periodo del prototipo (trimestre) que corresponde a una medición 'YYYY-nT'. */
const periodoDeMedicion = (p: string) => periodoTrimestre(Number(p.slice(0, 4)), Number(p[5]))

export default function SistemaAlertas() {
  const [medicion, setMedicion] = useState(PERIODOS_SDA[PERIODOS_SDA.length - 1])
  const [vista, setVista] = useState<'campeche' | 'comparativo'>('campeche')
  const { alternarEnReporte, estaEnReporte } = useAppState()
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <p className="max-w-3xl text-xs text-on-surface-variant">
          Indicadores del Sistema de Alertas de {ENTIDAD_PROPIA} tal como los publica SHCP, con un recálculo propio separado
          para verificar que el método es reproducible. El prototipo no calcula un semáforo propio.
        </p>
        <div className="flex flex-col gap-1 text-xs">
          <span className="font-medium text-on-surface-variant" id="medicion-label">
            Medición
          </span>
          <div role="radiogroup" aria-labelledby="medicion-label" className="flex w-fit gap-1 rounded-md bg-surface-container-high p-0.5">
            {PERIODOS_SDA_CONSULTA.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={medicion === p}
                onClick={() => setMedicion(p)}
                className={`rounded px-3 py-1.5 text-xs font-medium ${medicion === p ? 'bg-tile text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'}`}
              >
                {etiquetaPeriodoSda(p)}
                {!estaPublicado(p) && ' · no publicado'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div role="tablist" aria-label="Vista" className="flex gap-4 border-b border-outline-variant">
        {(
          [
            ['campeche', ENTIDAD_PROPIA],
            ['comparativo', 'Comparativo entre estados'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={vista === id}
            onClick={() => setVista(id)}
            className={`-mb-px border-b-2 px-1 pb-2 text-sm font-medium ${vista === id ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {!publicado || !pub || !fuente ? (
        <EmptyState
          title={`${etiquetaPeriodoSda(medicion)} aún no está publicado por SHCP`}
          description="No se muestra ninguna estimación ni semáforo para un periodo sin publicación oficial."
        />
      ) : vista === 'comparativo' ? (
        <ComparativoEstatal medicion={medicion} />
      ) : (
        <>
          <InlineNotice tone="info">
            <strong>Dato oficial publicado por SHCP.</strong> {fuente.titulo}. Archivo{' '}
            <a href={fuente.url} target="_blank" rel="noreferrer" className="underline">
              {fuente.archivo}
            </a>
            , descargado el {formatDateLong(FECHA_DESCARGA_SDA)}. El archivo no indica fecha de publicación.
          </InlineNotice>

          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-on-surface-variant">Resultado publicado · {etiquetaPeriodoSda(medicion)}</p>
                <p className="mt-1 text-2xl font-semibold text-on-surface">{ETIQUETA_RESULTADO[pub.resultadoCodigo] ?? 'Sin etiqueta'}</p>
                <p className="mt-1 text-xs text-on-surface-variant">
                  Código {pub.resultadoCodigo} en el archivo de SHCP · etiqueta deducida (el archivo no trae leyenda) · medición
                  trimestral de seguimiento; la vinculante para el techo de financiamiento es la de Cuenta Pública.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
              <Link
                to={`/reportes/seccion/sda-indicadores?p=${encodeURIComponent(periodoReporte)}`}
                className="rounded-md border border-outline-variant bg-tile px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low"
              >
                PDF / Excel
              </Link>
              <button
                type="button"
                aria-pressed={enReporte}
                onClick={() =>
                  alternarEnReporte({
                    graficaId: 'sda-indicadores',
                    titulo: 'Sistema de Alertas · indicadores de Campeche',
                    periodo: periodoReporte,
                    etiquetaPeriodo: `Medición ${etiquetaPeriodoSda(medicion)}`,
                  })
                }
                className={`flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium ${enReporte ? 'border-outline-variant bg-primary-container text-primary' : 'border-outline-variant bg-tile text-on-surface hover:bg-surface-container-low'}`}
              >
                {enReporte && <IconCheck width={12} height={12} />}
                {enReporte ? 'En el reporte' : 'Agregar al reporte'}
              </button>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            {INDICADORES_SDA.map((d, i) => {
              const valor = [pub.ind1, pub.ind2, pub.ind3][i]
              const rango = [pub.rango1, pub.rango2, pub.rango3][i]
              const valorAnterior = pubAnterior ? [pubAnterior.ind1, pubAnterior.ind2, pubAnterior.ind3][i] : null
              return (
                <Card key={d.numero} className="flex flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-on-surface-variant">
                        Indicador {d.numero} · {d.siglas}
                      </p>
                      <h2 className="mt-0.5 text-sm font-semibold text-on-surface">{d.nombre}</h2>
                    </div>
                    <FichaBoton fichaId={d.fichaId} />
                  </div>

                  <div className="mt-3 flex items-baseline gap-3">
                    <span className="text-3xl font-semibold tabular-nums text-on-surface">{pct(valor)}</span>
                    <span className="text-xs text-on-surface-variant">publicado por SHCP</span>
                  </div>
                  <p className="mt-1 text-xs text-on-surface-variant">
                    Rango publicado: {rango === null ? 'No disponible' : `${ETIQUETA_RANGO[rango] ?? '—'} (código ${rango}, etiqueta deducida)`}
                  </p>
                  {anterior && valor !== null && valorAnterior !== null && (
                    <p className="mt-1 text-xs text-on-surface-variant">
                      {etiquetaPeriodoSda(anterior)}: {pct(valorAnterior)} ·{' '}
                      <span className="tabular-nums">
                        {signo(valor - valorAnterior)}
                        {Math.abs(valor - valorAnterior).toFixed(1)} pp
                      </span>
                    </p>
                  )}

                  <dl className="mt-4 space-y-2 text-xs">
                    <div>
                      <dt className="text-[10px] font-medium uppercase tracking-wide text-on-surface-variant">Qué significa</dt>
                      <dd className="text-on-surface">{d.queSignifica}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-medium uppercase tracking-wide text-on-surface-variant">Numerador</dt>
                      <dd className="text-on-surface">{d.numerador}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-medium uppercase tracking-wide text-on-surface-variant">Denominador</dt>
                      <dd className="text-on-surface">{d.denominador}</dd>
                    </div>
                  </dl>

                  {repro && <Recalculo r={repro[i]} />}
                </Card>
              )
            })}
          </div>

          {diferenciasArchivos.length > 0 && (
            <Card>
              <CardHeader
                title="Diferencias entre archivos de SHCP"
                subtitle="Mismo trimestre, ingresos de libre disposición distintos según el archivo de cada medición. Por aclarar con la metodología (P-04)."
              />
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full border-collapse text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-outline-variant text-[11px] uppercase text-on-surface-variant">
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
                      <tr key={d.trimestre} className="border-b border-outline-variant">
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
            </Card>
          )}

          <Card>
            <CardHeader title="Notas de la fuente" />
            <ul className="space-y-1.5 text-xs text-on-surface-variant">
              <li>• {fuente.notas}</li>
              {notasVariables(medicion).map((n) => (
                <li key={n}>• {n}</li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <p className="text-[11px] text-on-surface-variant">
        <span className="font-semibold uppercase tracking-wide">Datos oficiales de SHCP</span> en esta pantalla. El resto de la
        plataforma usa datos de demostración: los saldos de ejemplo no corresponden a la deuda real de {ENTIDAD_PROPIA}.
      </p>
    </div>
  )
}

function Recalculo({ r }: { r: ReproduccionIndicador }) {
  return (
    <div className="mt-4 rounded-md border border-dashed border-outline-variant bg-surface-container-low px-3 py-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-on-surface">Recálculo propio · verificación, no oficial</span>
        <Badge tone={r.reproducido ? 'brand' : 'neutral'}>{r.reproducido ? 'Se reproduce' : 'No se reproduce'}</Badge>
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
        <table className="mt-2 w-full text-[11px] tabular-nums">
          <tbody>
            {r.numerador.map((m) => (
              <tr key={m.etiqueta}>
                <td className="py-0.5 pr-2 text-on-surface-variant">{m.etiqueta}</td>
                <td className="py-0.5 text-right">{formatCurrency(m.valor)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={2} className="border-t border-outline-variant pt-1 text-[10px] uppercase text-on-surface-variant">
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
  )
}
