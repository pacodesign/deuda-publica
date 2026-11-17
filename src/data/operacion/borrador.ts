/**
 * Borrador local de insumos bancarios por crédito · mes operativo · disposición. Vive en sessionStorage
 * (solo esta pestaña) con el texto tal como se capturó, válido o no. No es un registro institucional:
 * no guarda documentos, no genera pagos ni cortes. Sin almacenamiento, queda en la memoria del módulo.
 */
import type { CampoBancario } from './insumos'
import { claveAlmacen } from '@/pruebas/espacio'

export type ValoresBancarios = Partial<Record<CampoBancario['id'], string>>

export interface BorradorInsumos {
  valores: ValoresBancarios
  /** Hora local de la última modificación (ISO), solo informativa. */
  actualizado: string
}

const CLAVE = claveAlmacen('deuda-proto:operacion-mensual:borradores:v1')
let enMemoria: Record<string, BorradorInsumos> = {}

export const claveBorrador = (creditoId: string, mes: string, disposicion: string) => `${creditoId}|${mes}|${disposicion}`

function leerTodo(): Record<string, BorradorInsumos> {
  try {
    const crudo = window.sessionStorage.getItem(CLAVE)
    return crudo ? (JSON.parse(crudo) as Record<string, BorradorInsumos>) : enMemoria
  } catch {
    return enMemoria
  }
}

function escribirTodo(todo: Record<string, BorradorInsumos>) {
  enMemoria = todo
  try {
    window.sessionStorage.setItem(CLAVE, JSON.stringify(todo))
  } catch {
    // sin almacenamiento: queda en memoria del módulo
  }
}

export function leerBorrador(clave: string): BorradorInsumos | null {
  return leerTodo()[clave] ?? null
}

/** Guarda solo los campos con texto; si no queda ninguno, elimina el borrador. */
export function guardarBorrador(clave: string, valores: ValoresBancarios, ahora = new Date()): BorradorInsumos | null {
  const conTexto = Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== undefined && v !== '')) as ValoresBancarios
  const todo = { ...leerTodo() }
  if (Object.keys(conTexto).length === 0) {
    delete todo[clave]
    escribirTodo(todo)
    return null
  }
  const borrador = { valores: conTexto, actualizado: ahora.toISOString() }
  todo[clave] = borrador
  escribirTodo(todo)
  return borrador
}

export function descartarBorrador(clave: string) {
  const todo = { ...leerTodo() }
  delete todo[clave]
  escribirTodo(todo)
}
