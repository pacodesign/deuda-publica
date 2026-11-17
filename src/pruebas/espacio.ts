/**
 * Espacio aislado de un escenario de prueba. Mientras una pestaña está en modo de evaluación, las claves
 * de almacenamiento de la aplicación (historial técnico, simulación DEMO, borradores, asistente…) se
 * resuelven dentro de un prefijo propio de «participante · tarea». Así:
 *
 * - los datos reales del navegador nunca se leen ni se escriben durante la prueba;
 * - cada tarea arranca de su estado inicial y no contamina a otra;
 * - reiniciar borra solo las claves de ese prefijo.
 *
 * El espacio se decide al cargar la página (sessionStorage de la pestaña), antes de que los repositorios
 * calculen sus claves; por eso activar o salir de un espacio recarga la página. Fuera del modo de pruebas
 * `claveAlmacen` devuelve la clave tal cual.
 *
 * Este módulo no importa nada de la aplicación: los repositorios del dominio lo usan sin dependencias
 * circulares para resolver claves y notificar eventos semánticos.
 */
import { MODO_PRUEBAS } from './habilitado'
import { agregarEvento, type DatoEvento } from './bitacora'

const CLAVE_ACTIVA = 'deuda-proto:pruebas:activa'
export const PREFIJO_ESPACIOS = 'deuda-proto:pruebas:esp:'
export const EVENTO_PRUEBA = 'deuda-proto:prueba-evento'

export interface EspacioActivo {
  sesion: string
  tarea: string
  corrida: string
}

const valido = (x: unknown): x is EspacioActivo =>
  !!x && typeof x === 'object' && ['sesion', 'tarea', 'corrida'].every((k) => typeof (x as Record<string, unknown>)[k] === 'string')

function leerActivo(): EspacioActivo | null {
  if (!MODO_PRUEBAS) return null
  try {
    const d: unknown = JSON.parse(sessionStorage.getItem(CLAVE_ACTIVA) ?? 'null')
    return valido(d) ? d : null
  } catch {
    return null
  }
}

/** Espacio con el que se cargó esta página (fijo hasta la siguiente carga). */
let activo: EspacioActivo | null = leerActivo()

export const espacioActivo = (): EspacioActivo | null => activo

export const prefijoDe = (sesion: string, tarea: string) => `${PREFIJO_ESPACIOS}${sesion}:${tarea}|`

/** Clave de almacenamiento efectiva: la base, o la base dentro del espacio del escenario activo. */
export function claveAlmacen(base: string): string {
  return activo ? `${prefijoDe(activo.sesion, activo.tarea)}${base}` : base
}

/** Fija el espacio de esta pestaña para la próxima carga (null: salir del modo de evaluación). */
export function fijarEspacio(e: EspacioActivo | null) {
  try {
    if (e) sessionStorage.setItem(CLAVE_ACTIVA, JSON.stringify(e))
    else sessionStorage.removeItem(CLAVE_ACTIVA)
  } catch {
    /* sin sessionStorage no hay modo de evaluación */
  }
}

/** ¿La página cargó ya con este espacio? (si no, hay que recargar para que los repositorios lo usen) */
export const cargadoCon = (e: EspacioActivo) => !!activo && activo.sesion === e.sesion && activo.tarea === e.tarea && activo.corrida === e.corrida

/**
 * Borra SOLO las claves del espacio de una tarea (localStorage y sessionStorage). Nunca toca datos fuera
 * del prefijo: ni los del navegador real ni los de otras tareas ni la bitácora.
 */
export function vaciarEspacio(sesion: string, tarea: string): number {
  const prefijo = prefijoDe(sesion, tarea)
  let n = 0
  for (const s of [localStorage, sessionStorage]) {
    try {
      const claves = Array.from({ length: s.length }, (_, i) => s.key(i)).filter((k): k is string => !!k && k.startsWith(prefijo))
      for (const k of claves) {
        s.removeItem(k)
        n++
      }
    } catch {
      /* almacenamiento no disponible */
    }
  }
  return n
}

/** Claves de todos los espacios de prueba de este navegador (para el panel del facilitador). */
export function clavesDeEspacios(): string[] {
  try {
    return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter((k): k is string => !!k && k.startsWith(PREFIJO_ESPACIOS))
  } catch {
    return []
  }
}

let silencio = 0
/** Ejecuta la preparación de un escenario sin registrar sus escrituras como acciones del participante. */
export function enSilencio<T>(fn: () => T): T {
  silencio++
  try {
    return fn()
  } finally {
    silencio--
  }
}

/**
 * Notifica un evento semántico del dominio (versión guardada, cálculo ejecutado, reporte consultado…).
 * Sin espacio activo, o durante la preparación, no hace nada. No admite textos libres del usuario: solo
 * identificadores, estados y conteos.
 */
export function notificarPrueba(tipo: string, datos?: Record<string, DatoEvento>) {
  if (!activo || silencio > 0) return
  if (agregarEvento(activo.corrida, tipo, datos)) {
    try {
      window.dispatchEvent(new CustomEvent(EVENTO_PRUEBA, { detail: { tipo } }))
    } catch {
      /* sin window (pruebas unitarias) */
    }
  }
}

/** Para pruebas unitarias: vuelve a leer el espacio de sessionStorage como si la página recargara. */
export function recargarEspacioParaPruebas() {
  activo = leerActivo()
}
