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
}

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

  const value = useMemo<AppStateValue>(
    () => ({
      usuario,
      corteSistema: CORTE_ACTUAL,
      periodo,
      setPeriodo,
      compararAnioAnterior,
      setCompararAnioAnterior,
    }),
    [usuario, periodo, setPeriodo, compararAnioAnterior],
  )
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState debe usarse dentro de AppStateProvider')
  return ctx
}
