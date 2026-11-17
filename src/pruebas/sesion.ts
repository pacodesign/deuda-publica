/**
 * Ciclo de vida de una tarea de prueba: participante pseudónimo, preparación idempotente del espacio,
 * inicio, cumplimiento automático, reinicio seguro y cierre con retorno al cuestionario.
 */
import { actualizarCorrida, agregarEvento, corridaPorId, crearCorrida, type Cierre, type Corrida } from './bitacora'
import { espacioActivo, enSilencio, fijarEspacio, notificarPrueba, prefijoDe, vaciarEspacio, type EspacioActivo } from './espacio'
import { cumplida, type Criterio, type Tarea } from './tareas'
import { urlRetorno } from './destinos'

const CLAVE_PARTICIPANTE = 'deuda-proto:pruebas:participante'
const CLAVE_RETORNO = 'deuda-proto:pruebas:retorno'

/** Código pseudónimo válido: letras, números, guion y guion bajo (p. ej. P01). Nunca un nombre. */
export const codigoValido = (x: string | null | undefined): x is string => !!x && /^[A-Za-z0-9_-]{1,24}$/.test(x)

/**
 * Participante de esta prueba: el `pid` del enlace (si es válido), o el último usado en este navegador, o
 * uno generado. Devuelve null si el `pid` recibido no es válido (no se sustituye en silencio).
 */
export function participante(pid: string | null): string | null {
  if (pid !== null && pid !== '') {
    if (!codigoValido(pid)) return null
    try {
      localStorage.setItem(CLAVE_PARTICIPANTE, pid)
    } catch {
      /* sin almacenamiento */
    }
    return pid
  }
  const activo = espacioActivo()
  if (activo) return activo.sesion
  try {
    const previo = localStorage.getItem(CLAVE_PARTICIPANTE)
    if (codigoValido(previo)) return previo
    const nuevo = `S-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    localStorage.setItem(CLAVE_PARTICIPANTE, nuevo)
    return nuevo
  } catch {
    return `S-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
  }
}

/** Destino de retorno de esta pestaña (clave de la lista autorizada). */
export function fijarRetorno(clave: string | null) {
  try {
    if (clave) sessionStorage.setItem(CLAVE_RETORNO, clave)
  } catch {
    /* sin sessionStorage */
  }
}
export function retornoActual(): string | null {
  try {
    return sessionStorage.getItem(CLAVE_RETORNO)
  } catch {
    return null
  }
}

// ---------- Metadatos del espacio (fuera del alcance de claveAlmacen, dentro del prefijo) ----------

interface Meta {
  tarea: string
  version: number
  corrida: string
  preparadoEn: string
  problemas: string[]
}
const claveMeta = (sesion: string, tarea: string) => `${prefijoDe(sesion, tarea)}meta`

export function leerMeta(sesion: string, tarea: string): Meta | null {
  try {
    const d = JSON.parse(localStorage.getItem(claveMeta(sesion, tarea)) ?? 'null') as Meta | null
    return d && typeof d.corrida === 'string' && typeof d.version === 'number' ? d : null
  } catch {
    return null
  }
}
function escribirMeta(sesion: string, m: Meta) {
  localStorage.setItem(claveMeta(sesion, m.tarea), JSON.stringify(m))
}

/**
 * Corrida para un participante y una tarea: la que está en curso (misma versión del escenario) o una
 * nueva. Una corrida terminada o de otra versión no se retoma: el siguiente intento empieza limpio.
 */
export function corridaPara(sesion: string, tarea: Tarea): { corrida: string; nueva: boolean } {
  const activo = espacioActivo()
  const m = leerMeta(sesion, tarea.id)
  const enCurso = (id: string) => {
    const c = corridaPorId(id)
    return !c || !c.terminadaEn
  }
  if (activo && activo.sesion === sesion && activo.tarea === tarea.id && enCurso(activo.corrida) && (!m || (m.corrida === activo.corrida && m.version === tarea.version)))
    return { corrida: activo.corrida, nueva: false }
  if (m && m.version === tarea.version && enCurso(m.corrida)) return { corrida: m.corrida, nueva: false }
  return { corrida: `${sesion}-${tarea.id}-${Date.now().toString(36)}`, nueva: true }
}

export type Preparacion = { estado: 'listo'; corrida: Corrida; problemas: [] } | { estado: 'con-problemas'; corrida: Corrida; problemas: string[] }

/**
 * Prepara el estado inicial (idempotente). Requiere que la página ya haya cargado con el espacio de la
 * tarea. Si el espacio está preparado con esta versión y esta corrida, no vuelve a sembrar nada.
 */
export function prepararTarea(tarea: Tarea, esp: EspacioActivo): Preparacion {
  const corrida = crearCorrida({ id: esp.corrida, sesion: esp.sesion, tarea: tarea.id, versionEscenario: tarea.version })
  const m = leerMeta(esp.sesion, tarea.id)
  if (m && m.corrida === esp.corrida && m.version === tarea.version) {
    return m.problemas.length ? { estado: 'con-problemas', corrida, problemas: m.problemas } : { estado: 'listo', corrida, problemas: [] }
  }
  // Espacio nuevo o de otro intento: se vacía SOLO este prefijo y se siembra de nuevo.
  vaciarEspacio(esp.sesion, tarea.id)
  let problemas: string[]
  try {
    const error = enSilencio(() => tarea.preparar())
    problemas = error ? [error] : enSilencio(() => tarea.validar())
  } catch (e) {
    problemas = [`Error al preparar el escenario: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300)]
  }
  try {
    escribirMeta(esp.sesion, { tarea: tarea.id, version: tarea.version, corrida: esp.corrida, preparadoEn: new Date().toISOString(), problemas })
  } catch {
    problemas = [...problemas, 'El navegador no permite guardar el estado de la prueba (almacenamiento local no disponible).']
  }
  if (problemas.length) agregarEventoPreparacion(esp.corrida, problemas)
  return problemas.length ? { estado: 'con-problemas', corrida, problemas } : { estado: 'listo', corrida, problemas: [] }
}

function agregarEventoPreparacion(corrida: string, problemas: string[]) {
  actualizarCorrida(corrida, (c) => {
    c.errores += problemas.length
  })
}

/** Inicia la tarea (idempotente: si ya inició, no reinicia el tiempo). */
export function comenzar(corridaId: string, ahora = new Date()) {
  const c = actualizarCorrida(corridaId, (x) => {
    if (!x.iniciadaEn) x.iniciadaEn = ahora.toISOString()
  })
  if (c && c.eventos.length === 0) agregarEvento(corridaId, 'tarea-iniciada', { tarea: c.tarea, versionEscenario: c.versionEscenario }, ahora)
}

/** Evalúa los criterios y registra el cumplimiento automático la primera vez que se alcanza. */
export function evaluarCumplimiento(tarea: Tarea, corridaId: string): Criterio[] {
  const c = corridaPorId(corridaId)
  if (!c || !c.iniciadaEn || c.terminadaEn) return []
  let criterios: Criterio[]
  try {
    criterios = tarea.verificar(c.eventos)
  } catch {
    criterios = []
  }
  const ahora = new Date()
  let recienCumplida = false
  actualizarCorrida(corridaId, (x) => {
    x.criterios = criterios.map((k) => ({ id: k.id, ok: k.ok }))
    if (cumplida(criterios) && x.cumplimiento === 'pendiente') {
      x.cumplimiento = 'cumplida'
      x.cumplidaEn = ahora.toISOString()
      x.msHastaCumplir = ahora.getTime() - Date.parse(x.iniciadaEn!)
      recienCumplida = true
    }
  })
  if (recienCumplida) agregarEvento(corridaId, 'cumplimiento-automatico', { criterios: criterios.length }, ahora)
  return criterios
}

/** Reinicio seguro: registra el reinicio y vacía solo el espacio de esta tarea (la corrida continúa). */
export function reiniciar(esp: EspacioActivo) {
  notificarPrueba('reinicio')
  actualizarCorrida(esp.corrida, (c) => {
    c.reinicios += 1
    c.cumplimiento = 'pendiente'
    c.cumplidaEn = null
    c.msHastaCumplir = null
    c.criterios = []
  })
  vaciarEspacio(esp.sesion, esp.tarea)
}

/**
 * Termina la tarea (cumplida o no), sale del modo de evaluación en esta pestaña y devuelve la URL de
 * retorno autorizada (o null si no hay destino configurado).
 */
export function terminar(tarea: Tarea, esp: EspacioActivo, cierreSolicitado: Exclude<Cierre, null>, ahora = new Date()): string | null {
  const criterios = evaluarCumplimiento(tarea, esp.corrida)
  const url0 = retornoActual()
  const c = corridaPorId(esp.corrida)
  const resultado = cumplida(criterios) || c?.cumplimiento === 'cumplida' ? 'cumplida' : 'no-cumplida'
  const duracion = c?.iniciadaEn ? ahora.getTime() - Date.parse(c.iniciadaEn) : null
  const url = urlRetorno(url0, { pid: esp.sesion, tarea: tarea.id, resultado, duracion_s: duracion === null ? '' : String(Math.round(duracion / 1000)) })
  const cierre: Cierre = url ? cierreSolicitado : 'terminada-sin-retorno'
  agregarEvento(esp.corrida, 'tarea-terminada', { resultado, cierre }, ahora)
  actualizarCorrida(esp.corrida, (x) => {
    x.terminadaEn = ahora.toISOString()
    x.duracionMs = duracion
    if (x.cumplimiento !== 'cumplida') x.cumplimiento = resultado
    x.cierre = cierre
  })
  fijarEspacio(null)
  return url
}

/** Errores técnicos no controlados durante una tarea (mensaje truncado, sin datos capturados). */
export function iniciarSeguimientoErrores() {
  if (!espacioActivo()) return
  window.addEventListener('error', (e) => notificarPrueba('error-tecnico', { origen: 'error', mensaje: String(e.message ?? '').slice(0, 200) }))
  window.addEventListener('unhandledrejection', (e) => notificarPrueba('error-tecnico', { origen: 'promesa', mensaje: String((e.reason as Error)?.message ?? e.reason ?? '').slice(0, 200) }))
}
