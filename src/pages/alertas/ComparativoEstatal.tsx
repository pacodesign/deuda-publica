import { useMemo, useState } from 'react'
import { BentoGrid, Chip, Text, Tile } from '@ds/index'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { GraficaComparativo, leyendaDeBloque } from '@/components/reportes/GraficaDeBloque'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { InlineNotice } from '@/components/ui/States'
import { ENTIDAD_PROPIA, INDICADORES_SDA, etiquetaPeriodoSda, fuenteMedicion } from '@/data/sda'
import { LecturaIndicador } from '@/components/analitica/LecturaIndicador'
import {
  ENTIDADES_FEDERATIVAS,
  ENTIDADES_INICIALES,
  MAX_ENTIDADES_COMPARADAS,
  comparativoIndicador,
  explicacionRelativa,
  idBloqueComparativo,
  posicionDe,
  type NumeroIndicador,
} from '@/data/sda/comparativo'
import { construirBloque } from '@/data/reportes/bloques'
import { periodoTrimestre, serializarPeriodo } from '@/utils/periodos'

/** Comparativo de Campeche contra otras entidades y la mediana nacional, dentro de una misma medición. */
export function ComparativoEstatal({ medicion }: { medicion: string }) {
  const [seleccion, setSeleccion] = useState<string[]>(ENTIDADES_INICIALES)
  const [esInicial, setEsInicial] = useState(true)
  const periodo = useMemo(() => periodoTrimestre(Number(medicion.slice(0, 4)), Number(medicion[5])), [medicion])
  const sinDato = useMemo(() => new Set(comparativoIndicador(medicion, 1)?.sinDato ?? []), [medicion])

  function alternar(e: string) {
    setEsInicial(false)
    setSeleccion((prev) => (prev.includes(e) ? prev.filter((x) => x !== e) : prev.length < MAX_ENTIDADES_COMPARADAS ? [...prev, e] : prev))
  }

  return (
    <div className="flex flex-col gap-6">
      <BentoGrid>
      <Tile as="section" aria-label="Entidades de referencia del comparativo">
        <fieldset className="m-0 border-0 p-0">
          <legend className="p-0">
            <Text variant="title-small" as="span">
              Entidades a comparar con {ENTIDAD_PROPIA} ({seleccion.length} de {MAX_ENTIDADES_COMPARADAS})
            </Text>
            {esInicial && (
              <Text variant="body-small" color="on-surface-variant" as="span" className="ml-2">
                Selección inicial: vecinos regionales; cámbiala.
              </Text>
            )}
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {ENTIDADES_FEDERATIVAS.filter((e) => e !== ENTIDAD_PROPIA).map((e) => {
              const activa = seleccion.includes(e)
              const noMedida = sinDato.has(e)
              const lleno = !activa && seleccion.length >= MAX_ENTIDADES_COMPARADAS
              return (
                <Chip
                  key={e}
                  variant="filter"
                  label={`${e}${noMedida ? ' · no medida' : ''}`}
                  selected={activa}
                  disabled={noMedida || lleno}
                  onClick={() => alternar(e)}
                  title={noMedida ? 'No medida en este periodo' : lleno ? `Máximo ${MAX_ENTIDADES_COMPARADAS} entidades` : undefined}
                />
              )
            })}
          </div>
        </fieldset>
        <InlineNotice tone="info" bordered={false}>
          Comparación dentro de la medición {etiquetaPeriodoSda(medicion)}: todas las entidades vienen del mismo archivo de SHCP,
          con la misma definición y el mismo corte. No se mezclan trimestres. La mediana nacional la calcula el prototipo con los
          valores publicados; el orden de menor a mayor no implica una calificación.
        </InlineNotice>
      </Tile>

      {INDICADORES_SDA.map((d) => {
        const bloque = construirBloque(idBloqueComparativo(d.numero as NumeroIndicador, seleccion), periodo)
        const c = comparativoIndicador(medicion, d.numero as NumeroIndicador)
        if (!bloque || !c) return null
        const campeche = posicionDe(c, ENTIDAD_PROPIA)
        const fuente = fuenteMedicion(medicion)
        return (
          <ChartFrame
            key={d.numero}
            graficaId={bloque.id}
            fichaId={d.fichaId}
            titulo={d.nombre}
            subtitulo={`Indicador ${d.numero} · ${d.siglas} · porcentaje (%) · ${etiquetaPeriodoSda(medicion)}`}
            periodo={serializarPeriodo(periodo)}
            etiquetaPeriodo={bloque.etiquetaPeriodo}
            leyenda={leyendaDeBloque(bloque.id, bloque.corte)}
            nota="Mediana calculada por el prototipo"
            origen={{ tipo: 'mixto', fuente: `SHCP, Sistema de Alertas ${etiquetaPeriodoSda(medicion)}. Mediana y posición: cálculo del prototipo` }}
            ayuda="Pasa el cursor o enfoca un punto para ver la entidad."
            tabla={<TablaBloqueVista tabla={bloque.tabla} />}
            lectura={<>
              <dl className="grid gap-4 rounded-nested bg-surface-container-low p-4 sm:grid-cols-3">
                <div><dt className="text-xs text-on-surface-variant">Campeche · valor SHCP</dt><dd className="text-2xl tabular-nums">{campeche ? `${campeche.valor.toFixed(1)} %` : 'Sin dato'}</dd></div>
                <div><dt className="text-xs text-on-surface-variant">Mediana nacional · cálculo propio</dt><dd className="text-2xl tabular-nums">{c.mediana.toFixed(1)} %</dd></div>
                <div><dt className="text-xs text-on-surface-variant">Posición · cálculo propio</dt><dd className="text-2xl tabular-nums">{campeche ? `${campeche.lugar} de ${campeche.total}` : 'Sin dato'}</dd><p className="text-xs text-on-surface-variant">De menor a mayor valor</p></div>
              </dl>
              <LecturaIndicador lectura={{
                queMide: d.queSignifica,
                periodo: `${etiquetaPeriodoSda(medicion)}; mismo archivo y definición para todas las entidades. ${d.numero === 2 ? 'Flujos e ingresos de los últimos doce meses.' : 'Compromisos al cierre e ingresos de los últimos doce meses.'}`,
                interpretacion: `${explicacionRelativa(c)} La selección destaca entidades; no cambia la mediana ni la posición nacional.`,
                fuente: fuente ? `${fuente.titulo} · descargar archivo SHCP` : 'SHCP · Sistema de Alertas',
                fuenteUrl: fuente?.url,
                limitaciones: `La posición no es una calificación de desempeño ni una autorización de financiamiento. Los empates comparten lugar. Sin dato: ${c.sinDato.join(', ') || 'ninguna entidad'}; se excluyen del orden y de la mediana, nunca se toman como cero. Las etiquetas de rango de la tabla son deducidas y están pendientes de validación.${d.numero === 3 ? ' Un valor negativo refleja efectivo superior a los compromisos considerados; no significa deuda negativa.' : ''}`,
              }} />
            </>}
          >
            <GraficaComparativo id={bloque.id} medicion={medicion} />
            <ul className="space-y-1 text-[13px] text-on-surface">
              {seleccion.map((e) => (
                <li key={e}>{explicacionRelativa(c, e)}</li>
              ))}
            </ul>
          </ChartFrame>
        )
      })}
      </BentoGrid>
    </div>
  )
}
