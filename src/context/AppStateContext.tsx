import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CORTE_ACTUAL } from '@/data'
import { parsePeriodo, periodoMes, serializarPeriodo, type Periodo } from '@/utils/periodos'
import { FIRMANTES_INICIALES, type Firmante } from '@/data/reportes/plantilla'
import { claveAlmacen } from '@/pruebas/espacio'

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
  alternarEnReporte: (elemento: Omit<ElementoReporte, 'id' | 'vista'>) => void
  estaEnReporte: (graficaId: string, periodo: string) => boolean
  agregarAReporte: (elemento: Omit<ElementoReporte, 'id' | 'vista'>) => void
  quitarDeReporte: (id: string) => void
  moverEnReporte: (id: string, direccion: -1 | 1) => void
  cambiarVistaEnReporte: (id: string, vista: VistaElemento) => void
  /** Firmantes configurables de los reportes (preferencia de este navegador). */
  firmantes: Firmante[]
  setFirmantes: (f: Firmante[]) => void
}

const CLAVE_FIRMANTES = claveAlmacen('deuda-proto:reportes:firmantes:v1')

function cargarFirmantes(): Firmante[] {
  try {
    const crudo = window.localStorage.getItem(CLAVE_FIRMANTES)
    const f = crudo ? (JSON.parse(crudo) as Firmante[]) : null
    return Array.isArray(f) && f.every((x) => typeof x.cargo === 'string') ? f : FIRMANTES_INICIALES
  } catch {
    return FIRMANTES_INICIALES
  }
}

export type VistaElemento = 'grafica' | 'tabla' | 'ambas'

export interface ElementoReporte {
  id: string // `${graficaId}|${periodo}`
  graficaId: string
  titulo: string
  periodo: string // periodo serializado, p. ej. '2026-Q3'
  etiquetaPeriodo: string
  vista: VistaElemento
}

const idElemento = (graficaId: string, periodo: string) => `${graficaId}|${periodo}`

const AppStateContext = createContext<AppStateValue | null>(null)

const PARAM_PERIODO = 'periodo'

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [usuario] = useState({ nombre: 'Geovanni', rol: 'Director de Deuda Pública' })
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
  const [firmantes, setFirmantesEstado] = useState<Firmante[]>(cargarFirmantes)
  const setFirmantes = useCallback((f: Firmante[]) => {
    setFirmantesEstado(f)
    try {
      window.localStorage.setItem(CLAVE_FIRMANTES, JSON.stringify(f))
    } catch {
      // sin almacenamiento: la configuración dura la sesión
    }
  }, [])

  const alternarEnReporte = useCallback((elemento: Omit<ElementoReporte, 'id' | 'vista'>) => {
    const id = idElemento(elemento.graficaId, elemento.periodo)
    setSeleccionReporte((prev) =>
      prev.some((e) => e.id === id) ? prev.filter((e) => e.id !== id) : [...prev, { ...elemento, id, vista: 'ambas' }],
    )
  }, [])

  const agregarAReporte = useCallback((elemento: Omit<ElementoReporte, 'id' | 'vista'>) => {
    const id = idElemento(elemento.graficaId, elemento.periodo)
    setSeleccionReporte((prev) => (prev.some((e) => e.id === id) ? prev : [...prev, { ...elemento, id, vista: 'ambas' }]))
  }, [])

  const quitarDeReporte = useCallback((id: string) => setSeleccionReporte((prev) => prev.filter((e) => e.id !== id)), [])

  const moverEnReporte = useCallback((id: string, direccion: -1 | 1) => {
    setSeleccionReporte((prev) => {
      const i = prev.findIndex((e) => e.id === id)
      const j = i + direccion
      if (i < 0 || j < 0 || j >= prev.length) return prev
      const copia = [...prev]
      ;[copia[i], copia[j]] = [copia[j], copia[i]]
      return copia
    })
  }, [])

  const cambiarVistaEnReporte = useCallback(
    (id: string, vista: VistaElemento) => setSeleccionReporte((prev) => prev.map((e) => (e.id === id ? { ...e, vista } : e))),
    [],
  )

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
      agregarAReporte,
      quitarDeReporte,
      moverEnReporte,
      cambiarVistaEnReporte,
      firmantes,
      setFirmantes,
    }),
    [
      firmantes,
      setFirmantes,
      usuario,
      periodo,
      setPeriodo,
      compararAnioAnterior,
      seleccionReporte,
      alternarEnReporte,
      estaEnReporte,
      agregarAReporte,
      quitarDeReporte,
      moverEnReporte,
      cambiarVistaEnReporte,
    ],
  )
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
}

/**
 * Periodo compartido serializado, o null fuera del proveedor. Lo usan los enlaces internos para
 * llevar ?periodo= y que recargar o compartir una URL conserve el mismo corte.
 */
export function usePeriodoEnEnlaces(): string | null {
  const ctx = useContext(AppStateContext)
  return ctx ? serializarPeriodo(ctx.periodo) : null
}

export function useAppState() {
  const ctx = useContext(AppStateContext)
  if (!ctx) throw new Error('useAppState debe usarse dentro de AppStateProvider')
  return ctx
}
