/**
 * Memoria de la última búsqueda en el explorador de deuda (filtros, vista y orden en la URL).
 * Permite que "volver" desde un crédito o una disposición regrese a la misma lista sin
 * reconstruir la búsqueda. Vive en sessionStorage (solo esta pestaña); sin almacenamiento,
 * se usa la memoria del módulo.
 */
import { claveAlmacen } from '@/pruebas/espacio'

const CLAVE = claveAlmacen('deuda-proto:explorador:consulta')
let enMemoria = ''

/** Guarda la consulta del explorador (sin el periodo compartido, que ya vive en el estado global). */
export function recordarConsultaDeuda(search: string) {
  const params = new URLSearchParams(search)
  params.delete('periodo')
  const texto = params.toString()
  enMemoria = texto ? `?${texto}` : ''
  try {
    window.sessionStorage.setItem(CLAVE, enMemoria)
  } catch {
    // sin almacenamiento: queda en memoria del módulo
  }
}

export function consultaDeuda(): string {
  try {
    return window.sessionStorage.getItem(CLAVE) ?? enMemoria
  } catch {
    return enMemoria
  }
}

/** Enlace al explorador con la última búsqueda, o filtrado por banco conservando vista y orden. */
export function hrefExplorador(banco?: string): string {
  if (!banco) return `/deuda${consultaDeuda()}`
  const params = new URLSearchParams(consultaDeuda())
  params.set('banco', banco)
  params.set('vista', 'creditos')
  params.delete('q')
  return `/deuda?${params.toString()}`
}
