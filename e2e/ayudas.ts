/**
 * Ayudas de las pruebas E2E. Todos los datos se crean en la propia prueba con las acciones de la interfaz
 * (fixtures deterministas): ningún registro previo del navegador, ningún archivo real modificado.
 * Las cifras esperadas provienen de los casos documentales verificados (Crédito BX.xlsm, filas 158 y 155).
 */
import { expect, type Page } from '@playwright/test'

export const CLAVE_HISTORIAL = 'deuda-proto:historial-tecnico:v1'
export const CLAVE_BORRADORES = 'deuda-proto:operacion-mensual:borradores:v1'
export const ID_DOCUMENTAL = 'banamex-120-p04-0814128'

export const rutaOperacion = (disposicion?: string, mes = '2026-06') =>
  `/#/deuda/bx-120/operacion-mensual?mes=${mes}${disposicion ? `&disposicion=${disposicion}` : ''}`
export const rutaReporte = (mes = '2026-06', extra = '') => `/#/reportes/operacion-mensual?naturaleza=documental&sujeto=${ID_DOCUMENTAL}&mes=${mes}${extra}`

export const PRIMERA = 'bx-120-hoja-primera'
export const SEGUNDA = 'bx-120-hoja-segunda'

/** Sección de historial del caso documental (la última de la página). */
export const historialDocumental = (p: Page) => p.locator('section[aria-label="Historial y revisiones"]').last()
/** Sección de historial de la operación del prototipo (la primera). */
export const historialOperacion = (p: Page) => p.locator('section[aria-label="Historial y revisiones"]').first()

/** Fixture C/D: calcula el caso documental de la disposición y guarda una versión técnica. */
export async function guardarVersionDocumental(p: Page, disposicion: string, o: { banco?: string; motivo?: string } = {}) {
  await p.goto(rutaOperacion(disposicion))
  await p.getByRole('button', { name: /Calcular intereses|Recalcular intereses/ }).click()
  if (o.banco) await p.getByLabel('Intereses del banco para esta revisión (opcional)').fill(o.banco)
  const h = historialDocumental(p)
  if (o.motivo) await h.getByLabel(/Motivo del cambio respecto de v\d/).fill(o.motivo)
  await h.getByRole('button', { name: 'Guardar versión técnica' }).click()
  await expect(h.getByRole('status').first()).toContainText(/guardada en el historial local/)
}

/** Lee el historial local tal como lo guardó la aplicación. */
export const historialCrudo = (p: Page) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), CLAVE_HISTORIAL)

/** Reescribe el historial local (fixtures de corrupción). */
export async function reescribirHistorial(p: Page, mutar: (d: { versiones: Record<string, unknown>[]; eventos: Record<string, unknown>[] }) => void) {
  const d = await historialCrudo(p)
  mutar(d)
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [CLAVE_HISTORIAL, JSON.stringify(d)] as const)
}

/** Sin desbordamiento horizontal de la página (las tablas pueden desplazarse dentro de su contenedor). */
export async function sinDesbordamiento(p: Page) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
}
