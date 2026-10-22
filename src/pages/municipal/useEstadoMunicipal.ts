import { useCallback, useEffect, useMemo, useState } from 'react'
import { capturaVacia, claveCaptura, crearAlmacen, ESTADO_MUNICIPAL_VACIO, type Captura, type EstadoMunicipal, type Observacion } from '@/data/municipal'
import { congelar, editar, enviar, observar, validar, TransicionInvalida } from '@/data/municipal/flujo'
import { escenarioDemostracion } from '@/data/municipal/escenario'

/**
 * Estado de la captura municipal con borrador en el navegador (no es persistencia real).
 * Todas las acciones pasan por la máquina de estados de `flujo.ts`.
 */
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

  /** Aplica una transición; devuelve el mensaje de error si no procede. */
  const aplicar = useCallback(
    (mes: string, municipio: string, transicion: (c: Captura, ahora: string) => Captura): string | null => {
      const clave = claveCaptura(mes, municipio)
      const actual = estado.capturas[clave] ?? capturaVacia(municipio, mes)
      try {
        const siguiente = transicion(actual, new Date().toISOString())
        setEstado((e) => ({ ...e, capturas: { ...e.capturas, [clave]: siguiente } }))
        return null
      } catch (err) {
        if (err instanceof TransicionInvalida) return err.message
        throw err
      }
    },
    [estado],
  )

  const actualizarCaptura = useCallback(
    (mes: string, municipio: string, cambio: (c: Captura) => Captura) => aplicar(mes, municipio, (c, ahora) => editar(c, cambio, ahora)),
    [aplicar],
  )
  const enviarCaptura = useCallback((mes: string, municipio: string) => aplicar(mes, municipio, enviar), [aplicar])
  const observarCaptura = useCallback(
    (mes: string, municipio: string, obs: Omit<Observacion, 'fecha' | 'version' | 'atendida'>[]) => aplicar(mes, municipio, (c, ahora) => observar(c, obs, ahora)),
    [aplicar],
  )
  const validarCapturaSafin = useCallback((mes: string, municipio: string) => aplicar(mes, municipio, (c, ahora) => validar(c, ahora)), [aplicar])
  const congelarCaptura = useCallback((mes: string, municipio: string) => aplicar(mes, municipio, congelar), [aplicar])

  const cargarEscenario = useCallback(() => setEstado(escenarioDemostracion()), [])

  const restablecer = useCallback(() => {
    almacen.borrar()
    setEstado(ESTADO_MUNICIPAL_VACIO)
  }, [almacen])

  return {
    estado,
    almacenDisponible: almacen.disponible,
    guardadoEn,
    abrirPeriodo,
    captura,
    actualizarCaptura,
    enviarCaptura,
    observarCaptura,
    validarCapturaSafin,
    congelarCaptura,
    cargarEscenario,
    restablecer,
  }
}

export type EstadoMunicipalApi = ReturnType<typeof useEstadoMunicipal>
