import { useMemo, useState } from 'react'
import { BentoGrid, SegmentedButton, Text, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { DocumentoImprimible, fechaGeneracionHoy } from '@/components/reportes/DocumentoImprimible'
import { AccionesReporte } from '@/components/reportes/AccionesReporte'
import { bloqueMunicipalMensual, bloqueMunicipalTrimestral, consolidadoMensual, consolidadoTrimestral } from '@/data/municipal/consolidado'
import { construirLibroEjecutivo, type MetadatosReporte } from '@/utils/excel'
import { nombreArchivo } from '@/utils/exportarGrafica'
import { monthLabel } from '@/utils/dates'
import type { EstadoMunicipalApi } from './useEstadoMunicipal'

/** Resumen mensual y vista trimestral de las capturas validadas, con salida BORRADOR. */
export function ConsolidadoMunicipal({ api }: { api: EstadoMunicipalApi }) {
  const { periodos } = api.estado
  const trimestres = useMemo(
    () => Array.from(new Set(periodos.map((m) => `${m.slice(0, 4)}-${Math.ceil(Number(m.slice(5)) / 3)}`))).sort(),
    [periodos],
  )
  const [vista, setVista] = useState<'mensual' | 'trimestral'>('trimestral')
  const [mes, setMes] = useState<string | null>(null)
  const [trim, setTrim] = useState<string | null>(null)
  const mesActivo = mes && periodos.includes(mes) ? mes : periodos[periodos.length - 1]
  const trimActivo = trim && trimestres.includes(trim) ? trim : trimestres[trimestres.length - 1]

  const bloque = useMemo(() => {
    if (vista === 'mensual') return mesActivo ? bloqueMunicipalMensual(consolidadoMensual(api.estado, mesActivo)) : null
    if (!trimActivo) return null
    const [a, q] = trimActivo.split('-').map(Number)
    return bloqueMunicipalTrimestral(consolidadoTrimestral(api.estado, a, q))
  }, [vista, mesActivo, trimActivo, api.estado])

  if (periodos.length === 0 || !bloque) {
    return <EmptyState title="Sin periodos abiertos" description="Abre un periodo o carga el escenario de demostración para ver el consolidado." />
  }

  const meta: MetadatosReporte = {
    titulo: 'Análisis municipal de deuda · BORRADOR',
    periodo: bloque.etiquetaPeriodo,
    corte: monthLabel(bloque.corte).toLowerCase(),
    generado: fechaGeneracionHoy(),
    fuente: 'Captura municipal simulada (guardada en el navegador)',
    estado: 'BORRADOR de análisis municipal · flujo conceptual por validar con SAFIN',
    advertencias: [
      'Universo: deuda de los municipios (flujo conceptual). No se suma a la deuda estatal del Poder Ejecutivo.',
      'Flujo conceptual: no es un proceso aprobado ni hay captura real de los municipios.',
      'Solo entran capturas validadas o congeladas; los municipios faltantes se listan.',
    ],
  }

  return (
    <div className="flex flex-col gap-6">
      <BentoGrid data-no-imprimir className="ds-no-print">
        <Tile as="section" aria-label="Periodo y vista del consolidado municipal">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex min-w-0 max-w-full flex-col gap-1.5">
              <Text variant="label-medium" color="on-surface-variant" id="vista-cons">
                Vista
              </Text>
              <SegmentedButton
                aria-labelledby="vista-cons"
                options={[
                  { value: 'trimestral', label: 'Trimestral' },
                  { value: 'mensual', label: 'Mensual' },
                ]}
                value={vista}
                onChange={setVista}
              />
            </div>
            {vista === 'mensual' ? (
              <Select label="Mes" value={mesActivo} onChange={(e) => setMes(e.target.value)}>
                {periodos.map((p) => (
                  <option key={p} value={p}>
                    {monthLabel(p)}
                  </option>
                ))}
              </Select>
            ) : (
              <Select label="Trimestre" value={trimActivo} onChange={(e) => setTrim(e.target.value)}>
                {trimestres.map((t) => (
                  <option key={t} value={t}>
                    {t.split('-')[1]}T {t.split('-')[0]}
                  </option>
                ))}
              </Select>
            )}
            <div className="ml-auto">
              <AccionesReporte nombreArchivo={nombreArchivo('analisis-municipal', bloque.etiquetaPeriodo)} construirExcel={() => construirLibroEjecutivo(meta, [bloque])} />
            </div>
          </div>
          <InlineNotice tone="info" bordered={false}>
            Solo entran capturas <strong>validadas o congeladas</strong>; cada municipio cuenta una vez por mes con su versión vigente. Saldos al
            cierre no se suman entre meses; los flujos sí. Los municipios faltantes aparecen sin cifras.
          </InlineNotice>
        </Tile>

        <Tile title={bloque.titulo} subtitle={bloque.subtitulo} icon="summarize">
          <TablaBloqueVista tabla={bloque.tabla} />
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-on-surface-variant">
            {bloque.notas.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Tile>
      </BentoGrid>

      <div className="hidden print:block">
        <DocumentoImprimible meta={meta} orientacion="horizontal">
          <section>
            <h2 className="text-sm font-semibold text-on-surface">{bloque.titulo}</h2>
            <p className="mb-3 text-xs text-on-surface-variant">{bloque.subtitulo}</p>
            <TablaBloqueVista tabla={bloque.tabla} />
            <ul className="mt-2 text-[10.5px] text-on-surface-variant">
              {bloque.notas.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </section>
        </DocumentoImprimible>
      </div>
    </div>
  )
}
