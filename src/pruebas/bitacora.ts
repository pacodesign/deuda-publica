/**
 * Bitácora local de las pruebas de usabilidad. Vive en localStorage de este navegador (clave fuera de los
 * espacios de escenario, así que reiniciar una tarea no la borra) y se exporta en JSON o CSV.
 *
 * Datos mínimos: código pseudónimo de participante (nunca el nombre), tarea, versión del escenario,
 * tiempos, eventos semánticos del dominio, cumplimiento automático, reinicios y errores técnicos
 * (mensaje truncado). No guarda importes capturados, textos libres, observaciones ni motivos: solo que
 * ocurrieron. La comprensión y la ayuda recibida se evalúan aparte (Typeform y observador).
 */
export const CLAVE_BITACORA = 'deuda-proto:pruebas:bitacora:v1'
const MAX_EVENTOS = 400

export type DatoEvento = string | number | boolean | null
export interface EventoBitacora {
  /** ISO 8601 */
  en: string
  /** ms desde el inicio de la tarea */
  ms: number
  tipo: string
  datos?: Record<string, DatoEvento>
}

export type Cumplimiento = 'pendiente' | 'cumplida' | 'no-cumplida'
export type Cierre = 'retorno-cuestionario' | 'terminada-sin-retorno' | null

export interface Corrida {
  id: string
  sesion: string
  tarea: string
  versionEscenario: number
  preparadaEn: string
  iniciadaEn: string | null
  terminadaEn: string | null
  duracionMs: number | null
  reinicios: number
  cumplimiento: Cumplimiento
  cumplidaEn: string | null
  /** ms desde el inicio hasta el cumplimiento automático */
  msHastaCumplir: number | null
  criterios: { id: string; ok: boolean }[]
  cierre: Cierre
  errores: number
  eventos: EventoBitacora[]
}

export interface Bitacora {
  formato: 'bitacora-pruebas-usabilidad'
  esquema: 1
  corridas: Corrida[]
}

const vacia = (): Bitacora => ({ formato: 'bitacora-pruebas-usabilidad', esquema: 1, corridas: [] })

export function leerBitacora(): Bitacora {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE_BITACORA) ?? 'null') as Bitacora | null
    if (d && d.formato === 'bitacora-pruebas-usabilidad' && Array.isArray(d.corridas)) return d
  } catch {
    /* bitácora ilegible: se empieza otra sin borrar la anterior (queda en la clave de respaldo) */
    try {
      const crudo = localStorage.getItem(CLAVE_BITACORA)
      if (crudo) localStorage.setItem(`${CLAVE_BITACORA}:ilegible:${Date.now()}`, crudo)
    } catch {
      /* sin almacenamiento */
    }
  }
  return vacia()
}

function escribirBitacora(b: Bitacora) {
  try {
    localStorage.setItem(CLAVE_BITACORA, JSON.stringify(b))
  } catch {
    /* sin almacenamiento: la prueba sigue; la bitácora no se conserva */
  }
}

export function corridaPorId(id: string): Corrida | null {
  return leerBitacora().corridas.find((c) => c.id === id) ?? null
}

/** Modifica una corrida por id (si no existe, no hace nada). Devuelve la corrida resultante. */
export function actualizarCorrida(id: string, cambio: (c: Corrida) => void): Corrida | null {
  const b = leerBitacora()
  const c = b.corridas.find((x) => x.id === id)
  if (!c) return null
  cambio(c)
  escribirBitacora(b)
  return c
}

export function crearCorrida(c: Pick<Corrida, 'id' | 'sesion' | 'tarea' | 'versionEscenario'>, ahora = new Date()): Corrida {
  const b = leerBitacora()
  const existente = b.corridas.find((x) => x.id === c.id)
  if (existente) return existente
  const nueva: Corrida = {
    ...c,
    preparadaEn: ahora.toISOString(),
    iniciadaEn: null,
    terminadaEn: null,
    duracionMs: null,
    reinicios: 0,
    cumplimiento: 'pendiente',
    cumplidaEn: null,
    msHastaCumplir: null,
    criterios: [],
    cierre: null,
    errores: 0,
    eventos: [],
  }
  b.corridas.push(nueva)
  escribirBitacora(b)
  return nueva
}

/** Agrega un evento a una corrida iniciada y no terminada. Los eventos de preparación no se registran. */
export function agregarEvento(id: string, tipo: string, datos?: Record<string, DatoEvento>, ahora = new Date()): boolean {
  let ok = false
  actualizarCorrida(id, (c) => {
    if (!c.iniciadaEn || c.terminadaEn) return
    if (c.eventos.length >= MAX_EVENTOS) return
    c.eventos.push({ en: ahora.toISOString(), ms: ahora.getTime() - Date.parse(c.iniciadaEn), tipo, ...(datos ? { datos } : {}) })
    if (tipo === 'error-tecnico') c.errores += 1
    ok = true
  })
  return ok
}

export function borrarBitacora() {
  try {
    localStorage.removeItem(CLAVE_BITACORA)
  } catch {
    /* sin almacenamiento */
  }
}

// ---------- Exportación ----------

export function bitacoraJSON(b = leerBitacora()): string {
  return JSON.stringify({ ...b, exportadaEn: new Date().toISOString() }, null, 2)
}

const COLUMNAS_CSV = ['sesion', 'tarea', 'corrida', 'versionEscenario', 'preparadaEn', 'iniciadaEn', 'terminadaEn', 'duracionSeg', 'cumplimiento', 'segHastaCumplir', 'criteriosCumplidos', 'reinicios', 'errores', 'cierre', 'eventos'] as const

function celda(v: string | number | null): string {
  const t = v === null ? '' : String(v)
  return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

/** Una fila por corrida; la columna «eventos» resume la secuencia de tipos (el detalle está en el JSON). */
export function bitacoraCSV(b = leerBitacora()): string {
  const filas = b.corridas.map((c) =>
    [
      c.sesion,
      c.tarea,
      c.id,
      c.versionEscenario,
      c.preparadaEn,
      c.iniciadaEn,
      c.terminadaEn,
      c.duracionMs === null ? null : Math.round(c.duracionMs / 1000),
      c.cumplimiento,
      c.msHastaCumplir === null ? null : Math.round(c.msHastaCumplir / 1000),
      `${c.criterios.filter((x) => x.ok).length}/${c.criterios.length}`,
      c.reinicios,
      c.errores,
      c.cierre,
      c.eventos.map((e) => e.tipo).join(' > '),
    ]
      .map(celda)
      .join(','),
  )
  return [COLUMNAS_CSV.join(','), ...filas].join('\n')
}

/** Descarga un texto como archivo (bitácora JSON o CSV). */
export function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
