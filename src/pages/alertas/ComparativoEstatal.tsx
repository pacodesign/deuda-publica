import { useMemo, useState } from 'react'
import { ChartFrame } from '@/components/charts/ChartFrame'
import { GraficaComparativo, leyendaDeBloque } from '@/components/reportes/GraficaDeBloque'
import { TablaBloqueVista } from '@/components/reportes/TablaBloqueVista'
import { InlineNotice } from '@/components/ui/States'
import { ENTIDAD_PROPIA, INDICADORES_SDA, etiquetaPeriodoSda } from '@/data/sda'
import {
  ENTIDADES_FEDERATIVAS,
  ENTIDADES_INICIALES,
  MAX_ENTIDADES_COMPARADAS,
  comparativoIndicador,
  explicacionRelativa,
  idBloqueComparativo,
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
    <div className="space-y-6">
      <InlineNotice tone="info">
        Comparación dentro de la medición {etiquetaPeriodoSda(medicion)}: todas las entidades vienen del mismo archivo de SHCP,
        con la misma definición y el mismo corte. No se mezclan trimestres. La mediana nacional la calcula el prototipo con los
        valores publicados; el orden de menor a mayor no implica una calificación.
      </InlineNotice>

      <fieldset>
        <legend className="text-xs font-medium text-on-surface-variant">
          Entidades a comparar con {ENTIDAD_PROPIA} ({seleccion.length} de {MAX_ENTIDADES_COMPARADAS})
          {esInicial && <span className="ml-2 font-normal text-on-surface-variant">Selección inicial: vecinos regionales; cámbiala.</span>}
        </legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {ENTIDADES_FEDERATIVAS.filter((e) => e !== ENTIDAD_PROPIA).map((e) => {
            const activa = seleccion.includes(e)
            const noMedida = sinDato.has(e)
            const lleno = !activa && seleccion.length >= MAX_ENTIDADES_COMPARADAS
            return (
              <button
                key={e}
                type="button"
                aria-pressed={activa}
                disabled={noMedida || lleno}
                onClick={() => alternar(e)}
                title={noMedida ? 'No medida en este periodo' : lleno ? `Máximo ${MAX_ENTIDADES_COMPARADAS} entidades` : undefined}
                className={`rounded-full border px-2.5 py-1 text-xs ${
                  activa ? 'border-secondary bg-success-container text-on-surface' : 'border-outline-variant bg-tile text-on-surface-variant hover:bg-surface-container-low'
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {e}
                {noMedida && ' · no medida'}
              </button>
            )
          })}
        </div>
      </fieldset>

      {INDICADORES_SDA.map((d) => {
        const bloque = construirBloque(idBloqueComparativo(d.numero as NumeroIndicador, seleccion), periodo)
        const c = comparativoIndicador(medicion, d.numero as NumeroIndicador)
        if (!bloque || !c) return null
        return (
          <ChartFrame
            key={d.numero}
            graficaId={bloque.id}
            fichaId={d.fichaId}
            titulo={bloque.titulo}
            subtitulo={bloque.subtitulo}
            periodo={serializarPeriodo(periodo)}
            etiquetaPeriodo={bloque.etiquetaPeriodo}
            leyenda={leyendaDeBloque(bloque.id, bloque.corte)}
            nota="Mediana calculada por el prototipo"
            origen={{ tipo: 'oficial', fuente: `SHCP, Sistema de Alertas ${etiquetaPeriodoSda(medicion)}` }}
            ayuda="Pasa el cursor o enfoca un punto para ver la entidad."
            tabla={<TablaBloqueVista tabla={bloque.tabla} />}
          >
            <GraficaComparativo id={bloque.id} medicion={medicion} />
            <ul className="mt-3 space-y-1 text-xs text-on-surface">
              {[ENTIDAD_PROPIA, ...seleccion].map((e) => (
                <li key={e}>{explicacionRelativa(c, e)}</li>
              ))}
            </ul>
          </ChartFrame>
        )
      })}
    </div>
  )
}
