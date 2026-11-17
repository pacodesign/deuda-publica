/**
 * Destinos de retorno autorizados (Typeform). El enlace de cada tarea trae `?retorno=<clave>` y la
 * aplicación solo regresa a una URL de esta lista: nunca a una URL recibida por parámetro.
 *
 * Configuración (cualquiera de las dos; la variable de entorno se suma a la lista):
 *  1. Editar DESTINOS_RETORNO abajo, p. ej. `cuestionario: 'https://form.typeform.com/to/AbCdEf'`.
 *  2. Build con VITE_PRUEBAS_RETORNOS='{"cuestionario":"https://form.typeform.com/to/AbCdEf"}'.
 *
 * Solo se aceptan URL https de typeform.com (incluidos subdominios propios *.typeform.com).
 */
export const DESTINOS_RETORNO: Record<string, string> = {
  // cuestionario: 'https://form.typeform.com/to/XXXXXXXX',
}

function desdeEntorno(): Record<string, string> {
  try {
    const crudo = import.meta.env.VITE_PRUEBAS_RETORNOS
    const d: unknown = crudo ? JSON.parse(crudo) : {}
    return d && typeof d === 'object' && !Array.isArray(d) ? Object.fromEntries(Object.entries(d).filter(([, v]) => typeof v === 'string')) : {}
  } catch {
    return {}
  }
}

export function urlPermitida(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && (u.hostname === 'typeform.com' || u.hostname.endsWith('.typeform.com'))
  } catch {
    return false
  }
}

export function destinos(): Record<string, string> {
  return Object.fromEntries(Object.entries({ ...DESTINOS_RETORNO, ...desdeEntorno() }).filter(([, v]) => urlPermitida(v)))
}

export const claveRetornoValida = (clave: string | null | undefined): clave is string => !!clave && /^[a-z0-9_-]{1,40}$/i.test(clave) && clave in destinos()

/**
 * URL de retorno con campos ocultos de Typeform en el fragmento (#pid=…&tarea=…): Typeform los lee como
 * hidden fields y no viajan al servidor en la petición. Solo identificadores y resultado, sin datos personales.
 */
export function urlRetorno(clave: string | null | undefined, campos: Record<string, string>): string | null {
  if (!claveRetornoValida(clave)) return null
  const base = destinos()[clave]
  const u = new URL(base)
  const previos = new URLSearchParams(u.hash.replace(/^#/, ''))
  for (const [k, v] of Object.entries(campos)) previos.set(k, v)
  u.hash = previos.toString()
  return u.toString()
}
