import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { CORTE_ACTUAL } from '@/data'

interface AppStateValue {
  usuario: { nombre: string; rol: string }
  corteSistema: string // corte más reciente cargado al sistema (fijo, informativo)
}

const AppStateContext = createContext<AppStateValue | null>(null)

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [usuario] = useState({ nombre: 'Ana Torres', rol: 'Analista de Deuda Pública' })
  const value = useMemo<AppStateValue>(
    () => ({ usuario, corteSistema: CORTE_ACTUAL }),
    [usuario],
  )
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

export function useAppState() {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState debe usarse dentro de AppStateProvider')
  return ctx
}
