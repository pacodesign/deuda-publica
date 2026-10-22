import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CORTE_ACTUAL } from '@/data'
import { parsePeriodo, periodoMes, serializarPeriodo, type Periodo } from '@/utils/periodos'

interface AppStateValue {
  usuario: { nombre: string; rol: string }
  corteSistema: string // corte más reciente cargado al sistema (fijo, informativo)
  /** Periodo de consulta compartido entre pantallas; se refleja en la URL como ?periodo=. */
  periodo: Periodo
  setPeriodo: (p: Periodo) => void
  compararAnioAnterior: boolean
  setCompararAnioAnterior: (v: boolean) => void
  /** Gráficas y tablas elegidas para la previsualización ejecutiva (la consume A04). */
  seleccionReporte: ElementoReporte[]
  alternarEnReporte: (elemento: Omit<ElementoReporte, 'id'>) => void
  estaEnReporte: (graficaId: string, periodo: string) => boolean
}

export interface ElementoReporte {
  id: string // `${graficaId}|${periodo}`
  graficaId: string
  titulo: string
  periodo: string // periodo serializado, p. ej. '2026-Q3'
  etiquetaPeriodo: string
}

const idElemento = (graficaId: string, periodo: string) => `${graficaId}|${periodo}`

const AppStateContext = createContext<AppStateValue | null>(null)

const PARAM_PERIODO = 'periodo'

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [usuario] = useState({ nombre: 'Ana Torres', rol: 'Analista de Deuda Pública' })
  const [searchParams, setSearchParams] = useSearchParams()
  const [periodo, setPeriodoState] = useState<Periodo>(
    () => parsePeriodo(searchParams.get(PARAM_PERIODO)) ?? periodoMes(CORTE_ACTUAL),
  )
  const [compararAnioAnterior, setCompararAnioAnterior] = useState(false)

  // Un enlace compartido con ?periodo= válido manda sobre la selección en memoria.
  const periodoEnUrl = searchParams.get(PARAM_PERIODO)
  useEffect(() => {
    const desdeUrl = parsePeriodo(periodoEnUrl)
    if (desdeUrl) setPeriodoState(desdeUrl)
  }, [periodoEnUrl])

  const setPeriodo = useCallback(
    (p: Periodo) => {
      setPeriodoState(p)
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set(PARAM_PERIODO, serializarPeriodo(p))
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const [seleccionReporte, setSeleccionReporte] = useState<ElementoReporte[]>([])

  const alternarEnReporte = useCallback((elemento: Omit<ElementoReporte, 'id'>) => {
    const id = idElemento(elemento.graficaId, elemento.periodo)
    setSeleccionReporte((prev) => (prev.some((e) => e.id === id) ? prev.filter((e) => e.id !== id) : [...prev, { ...elemento, id }]))
  }, [])

  const estaEnReporte = useCallback(
    (graficaId: string, p: string) => seleccionReporte.some((e) => e.id === idElemento(graficaId, p)),
    [seleccionReporte],
  )

  const value = useMemo<AppStateValue>(
    () => ({
      usuario,
      corteSistema: CORTE_ACTUAL,
      periodo,
      setPeriodo,
      compararAnioAnterior,
      setCompararAnioAnterior,
      seleccionReporte,
      alternarEnReporte,
      estaEnReporte,
    }),
    [usuario, periodo, setPeriodo, compararAnioAnterior, seleccionReporte, alternarEnReporte, estaEnReporte],
  )
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState debe usarse dentro de AppStateProvider')
  return ctx
}
