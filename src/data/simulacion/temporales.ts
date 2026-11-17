/**
 * Créditos DEMO temporales: los que se dan de alta con el asistente viven solo mientras su pestaña esté
 * abierta. Se guardan en el almacén de la simulación (para operar sus meses con el mismo motor) pero se
 * registran como temporales: la tabla «Créditos DEMO» no los muestra y se eliminan, con todo lo suyo,
 * cuando su pestaña deja de estar activa.
 *
 * Mecánica: cada pestaña tiene un identificador de sesión (sessionStorage) y marca sus temporales con
 * él y una «última señal» que renueva cada 20 s. Al abrir la app se eliminan los temporales de otras
 * sesiones sin señal reciente (pestaña cerrada); los de otra pestaña abierta se respetan.
 */
import { eliminarHistorialSimulacionDe, repositorioSimulacion, type RepositorioSimulacion } from './almacen'
import { claveAlmacen } from '@/pruebas/espacio'

export const CLAVE_TEMPORALES = claveAlmacen('deuda-proto:demo-temporales:v1')
const CLAVE_SESION = claveAlmacen('deuda-proto:sesion-demo')
const SENAL_MS = 20_000
/** Sin señal durante este tiempo, la pestaña dueña se considera cerrada. */
const CADUCIDAD_MS = 90_000

type Registro = Record<string, { sesion: string; senal: number }>

function leerRegistro(): Registro {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE_TEMPORALES) ?? '{}')
    return d && typeof d === 'object' && !Array.isArray(d) ? (d as Registro) : {}
  } catch {
    return {}
  }
}
function escribirRegistro(r: Registro) {
  try {
    if (Object.keys(r).length) localStorage.setItem(CLAVE_TEMPORALES, JSON.stringify(r))
    else localStorage.removeItem(CLAVE_TEMPORALES)
  } catch {
    /* sin almacenamiento: el crédito simplemente no se registra como temporal */
  }
}

export function sesionActual(): string {
  try {
    let s = sessionStorage.getItem(CLAVE_SESION)
    if (!s) {
      s = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      sessionStorage.setItem(CLAVE_SESION, s)
    }
    return s
  } catch {
    return 'sin-sesion'
  }
}

/** Marca un crédito recién creado como temporal de esta pestaña. */
export function marcarTemporal(creditoId: string, ahora = Date.now()) {
  escribirRegistro({ ...leerRegistro(), [creditoId]: { sesion: sesionActual(), senal: ahora } })
}

export function esTemporal(creditoId: string): boolean {
  return creditoId in leerRegistro()
}

/** Quita un crédito del registro de temporales (p. ej. tras eliminarlo). */
export function olvidarTemporal(creditoId: string) {
  const r = leerRegistro()
  if (creditoId in r) {
    delete r[creditoId]
    escribirRegistro(r)
  }
}

/** Elimina un crédito DEMO con todo lo suyo, incluido su historial de simulación. */
export function eliminarCreditoDemo(creditoId: string, repo: RepositorioSimulacion = repositorioSimulacion()): string | null {
  const r = repo.eliminarCredito(creditoId)
  if (!r.ok) return r.motivo
  eliminarHistorialSimulacionDe(creditoId)
  olvidarTemporal(creditoId)
  return null
}

/** Renueva la señal de los temporales de esta pestaña. */
export function renovarSenal(ahora = Date.now()) {
  const r = leerRegistro()
  const s = sesionActual()
  let cambio = false
  for (const v of Object.values(r))
    if (v.sesion === s) {
      v.senal = ahora
      cambio = true
    }
  if (cambio) escribirRegistro(r)
}

/** Elimina los temporales de pestañas cerradas (otra sesión y sin señal reciente). Devuelve los eliminados. */
export function limpiarTemporalesCaducados(ahora = Date.now(), repo: RepositorioSimulacion = repositorioSimulacion()): string[] {
  const s = sesionActual()
  const eliminados: string[] = []
  for (const [id, v] of Object.entries(leerRegistro())) {
    if (v.sesion === s || ahora - v.senal < CADUCIDAD_MS) continue
    const existe = repo.estado().creditos.some((c) => c.id === id)
    if (!existe || eliminarCreditoDemo(id, repo) === null) {
      olvidarTemporal(id)
      eliminados.push(id)
    }
  }
  return eliminados
}

/** Al iniciar la app: limpia temporales caducados y mantiene viva la señal de esta pestaña. */
export function iniciarTemporales() {
  limpiarTemporalesCaducados()
  renovarSenal()
  window.setInterval(() => renovarSenal(), SENAL_MS)
}
