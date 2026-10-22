import { useCallback, useEffect, useMemo, useState } from 'react'
import { capturaVacia, claveCaptura, crearAlmacen, ESTADO_MUNICIPAL_VACIO, type Captura, type EstadoMunicipal } from '@/data/municipal'

/** Estado de la captura municipal con borrador en el navegador (no es persistencia real). */
export function useEstadoMunicipal() {
  const almacen = useMemo(() => crearAlmacen(), [])
  const [estado, setEstado] = useState<EstadoMunicipal>(() => almacen.cargar())
  const [guardadoEn, setGuardadoEn] = useState<Date | null>(null)

  useEffect(() => {
    if (almacen.guardar(estado)) setGuardadoEn(new Date())
  }, [almacen, estado])

  const abrirPeriodo = useCallback((mes: string) => {
    setEstado((e) => (e.periodos.includes(mes) ? e : { ...e, periodos: [...e.periodos, mes].sort() }))
  }, [])

  const captura = useCallback(
    (mes: string, municipio: string): Captura => estado.capturas[claveCaptura(mes, municipio)] ?? capturaVacia(municipio, mes),
    [estado],
  )

  /** Aplica un cambio a la captura y la deja en borrador (una captura enviada no se modifica). */
  const actualizarCaptura = useCallback((mes: string, municipio: string, cambio: (c: Captura) => Captura) => {
    setEstado((e) => {
      const clave = claveCaptura(mes, municipio)
      const actual = e.capturas[clave] ?? capturaVacia(municipio, mes)
      if (actual.estado === 'enviado') return e
      const siguiente = { ...cambio(actual), estado: 'borrador' as const, actualizado: new Date().toISOString() }
      return { ...e, capturas: { ...e.capturas, [clave]: siguiente } }
    })
  }, [])

  const enviarCaptura = useCallback((mes: string, municipio: string) => {
    setEstado((e) => {
      const clave = claveCaptura(mes, municipio)
      const actual = e.capturas[clave]
      if (!actual || actual.estado === 'enviado') return e
      const ahora = new Date().toISOString()
      return { ...e, capturas: { ...e.capturas, [clave]: { ...actual, estado: 'enviado', enviado: ahora, actualizado: ahora } } }
    })
  }, [])

  const restablecer = useCallback(() => {
    almacen.borrar()
    setEstado(ESTADO_MUNICIPAL_VACIO)
  }, [almacen])

  return { estado, almacenDisponible: almacen.disponible, guardadoEn, abrirPeriodo, captura, actualizarCaptura, enviarCaptura, restablecer }
}

export type EstadoMunicipalApi = ReturnType<typeof useEstadoMunicipal>
