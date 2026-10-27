import { useEffect, useState } from 'react'
import { Select } from '@/components/ui/Select'
import { InlineNotice } from '@/components/ui/States'
import { useAppState } from '@/context/AppStateContext'
import { CORTES, DISPONIBILIDAD } from '@/data'
import { monthLabel } from '@/utils/dates'
import {
  convertirPeriodo,
  etiquetaPeriodo,
  periodoAnio,
  periodoMes,
  periodoRango,
  periodoTrimestre,
  serializarPeriodo,
  validarPeriodo,
  type PeriodoResuelto,
  type TipoPeriodo,
} from '@/utils/periodos'

const TIPOS: { id: TipoPeriodo; label: string }[] = [
  { id: 'mes', label: 'Mes' },
  { id: 'trimestre', label: 'Trimestre' },
  { id: 'anio', label: 'Año' },
  { id: 'rango', label: 'Personalizado' },
]

const MESES_DESC = [...CORTES].reverse()
const ANIO_INICIO = Number(DISPONIBILIDAD.primero.slice(0, 4))
const ANIO_FIN = Number(DISPONIBILIDAD.ultimo.slice(0, 4))
const ANIOS_DESC = Array.from({ length: ANIO_FIN - ANIO_INICIO + 1 }, (_, i) => ANIO_FIN - i)

const TRIMESTRES_DESC = ANIOS_DESC.flatMap((anio) =>
  [4, 3, 2, 1]
    .map((q) => periodoTrimestre(anio, q))
    .filter((p) => p.inicio <= DISPONIBILIDAD.ultimo && p.fin >= DISPONIBILIDAD.primero),
)

const sufijoParcial = (fin: string) => (fin > DISPONIBILIDAD.ultimo ? ' (en curso)' : '')

/** Opción para un periodo que llegó por URL y no tiene corte: se muestra tal cual en lugar de aparentar otro. */
function OpcionSinCorte({ valor, etiqueta, visible }: { valor: string; etiqueta: string; visible: boolean }) {
  return visible ? <option value={valor}>{etiqueta} (sin corte)</option> : null
}

/**
 * Selector de periodo compartido (mes, trimestre, año o rango personalizado).
 * Lee y escribe el periodo del contexto global, así la selección se conserva al navegar.
 */
export function PeriodoSelector({ mostrarComparacion = true }: { mostrarComparacion?: boolean }) {
  const { periodo, setPeriodo, compararAnioAnterior, setCompararAnioAnterior } = useAppState()
  const [rangoBorrador, setRangoBorrador] = useState({ inicio: periodo.inicio, fin: periodo.fin })

  useEffect(() => {
    if (periodo.tipo === 'rango') setRangoBorrador({ inicio: periodo.inicio, fin: periodo.fin })
  }, [periodo])

  const errorRango = periodo.tipo === 'rango' ? validarPeriodo(periodoRango(rangoBorrador.inicio, rangoBorrador.fin)) : null

  function actualizarRango(campo: 'inicio' | 'fin', valor: string) {
    const siguiente = { ...rangoBorrador, [campo]: valor }
    setRangoBorrador(siguiente)
    const p = periodoRango(siguiente.inicio, siguiente.fin)
    if (validarPeriodo(p) === null) setPeriodo(p)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1 text-xs">
          <span className="font-medium text-on-surface-variant" id="periodo-tipo-label">
            Periodo
          </span>
          <div role="radiogroup" aria-labelledby="periodo-tipo-label" className="flex gap-1 rounded-md bg-surface-container-high p-0.5">
            {TIPOS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={periodo.tipo === t.id}
                onClick={() => setPeriodo(convertirPeriodo(periodo, t.id, DISPONIBILIDAD))}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  periodo.tipo === t.id ? 'bg-tile text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {periodo.tipo === 'mes' && (
          <div className="w-48">
            <Select label="Corte mensual" value={periodo.inicio} onChange={(e) => setPeriodo(periodoMes(e.target.value))}>
              <OpcionSinCorte valor={periodo.inicio} etiqueta={etiquetaPeriodo(periodo)} visible={!MESES_DESC.some((c) => c.id === periodo.inicio)} />
              {MESES_DESC.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>
        )}

        {periodo.tipo === 'trimestre' && (
          <div className="w-72">
            <Select
              label="Trimestre"
              value={serializarPeriodo(periodo)}
              onChange={(e) => {
                const [anio, q] = e.target.value.split('-Q').map(Number)
                setPeriodo(periodoTrimestre(anio, q))
              }}
            >
              <OpcionSinCorte
                valor={serializarPeriodo(periodo)}
                etiqueta={etiquetaPeriodo(periodo)}
                visible={!TRIMESTRES_DESC.some((p) => p.inicio === periodo.inicio)}
              />
              {TRIMESTRES_DESC.map((p) => (
                <option key={serializarPeriodo(p)} value={serializarPeriodo(p)}>
                  {etiquetaPeriodo(p)}
                  {sufijoParcial(p.fin)}
                </option>
              ))}
            </Select>
          </div>
        )}

        {periodo.tipo === 'anio' && (
          <div className="w-44">
            <Select label="Año" value={periodo.inicio.slice(0, 4)} onChange={(e) => setPeriodo(periodoAnio(Number(e.target.value)))}>
              <OpcionSinCorte
                valor={periodo.inicio.slice(0, 4)}
                etiqueta={periodo.inicio.slice(0, 4)}
                visible={!ANIOS_DESC.includes(Number(periodo.inicio.slice(0, 4)))}
              />
              {ANIOS_DESC.map((anio) => (
                <option key={anio} value={anio}>
                  {anio}
                  {sufijoParcial(`${anio}-12`)}
                </option>
              ))}
            </Select>
          </div>
        )}

        {periodo.tipo === 'rango' && (
          <div className="grid grid-cols-2 gap-2">
            <div className="w-44">
              <Select label="Desde" value={rangoBorrador.inicio} onChange={(e) => actualizarRango('inicio', e.target.value)} aria-invalid={errorRango !== null}>
                <OpcionSinCorte
                  valor={rangoBorrador.inicio}
                  etiqueta={monthLabel(rangoBorrador.inicio)}
                  visible={!MESES_DESC.some((c) => c.id === rangoBorrador.inicio)}
                />
                {MESES_DESC.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-44">
              <Select label="Hasta" value={rangoBorrador.fin} onChange={(e) => actualizarRango('fin', e.target.value)} aria-invalid={errorRango !== null}>
                <OpcionSinCorte
                  valor={rangoBorrador.fin}
                  etiqueta={monthLabel(rangoBorrador.fin)}
                  visible={!MESES_DESC.some((c) => c.id === rangoBorrador.fin)}
                />
                {MESES_DESC.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        )}

        {mostrarComparacion && (
          <label className="flex items-center gap-2 pb-2 text-xs text-on-surface-variant">
            <input
              type="checkbox"
              checked={compararAnioAnterior}
              onChange={(e) => setCompararAnioAnterior(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-outline-variant text-primary focus:ring-primary"
            />
            Comparar con año anterior
          </label>
        )}
      </div>

      {errorRango && (
        <div role="alert">
          <InlineNotice tone="error">{errorRango} Se mantiene el último periodo válido.</InlineNotice>
        </div>
      )}
    </div>
  )
}

function listaMeses(meses: string[]): string {
  if (meses.length === 0) return ''
  if (meses.length === 1) return monthLabel(meses[0]).toLowerCase()
  return `${monthLabel(meses[0]).toLowerCase()} a ${monthLabel(meses[meses.length - 1]).toLowerCase()}`
}

/** Explica qué cortes cubre el periodo y si falta alguno. */
export function PeriodoEstadoNotice({ resuelto }: { resuelto: PeriodoResuelto }) {
  const { estado, etiqueta, mesesFlujo, mesesFaltantes, corteSaldo } = resuelto
  if (estado === 'no-disponible') {
    return (
      <InlineNotice tone="error">
        No hay cortes cerrados para {etiqueta.toLowerCase()}. Los cortes disponibles van de{' '}
        {listaMeses([DISPONIBILIDAD.primero, DISPONIBILIDAD.ultimo])}.
      </InlineNotice>
    )
  }
  if (estado === 'parcial') {
    return (
      <InlineNotice tone="warning">
        <strong>Periodo parcial.</strong> {etiqueta} no tiene corte publicado para {listaMeses(mesesFaltantes)}. Los flujos
        suman solo {listaMeses(mesesFlujo)} y el saldo corresponde al último cierre disponible ({monthLabel(corteSaldo!).toLowerCase()}),
        no al cierre del periodo.
      </InlineNotice>
    )
  }
  return (
    <InlineNotice tone="info">
      {etiqueta}: saldo al cierre de {monthLabel(corteSaldo!).toLowerCase()}; flujos suman{' '}
      {mesesFlujo.length === 1 ? 'el mes' : `${mesesFlujo.length} meses (${listaMeses(mesesFlujo)})`}.
    </InlineNotice>
  )
}
