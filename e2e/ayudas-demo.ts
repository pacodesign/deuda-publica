/** Ayudas de las pruebas E2E de la simulación DEMO (IT07). Todo se opera por la interfaz real. */
import { expect, type Page } from '@playwright/test'

export const CLAVE_SIMULACION = 'deuda-proto:simulacion:v1'
export const CLAVE_HISTORIAL_SIMULACION = 'deuda-proto:simulacion-historial:v1'
export const ID = 'DEMO-CRED-001'

export const seccion = (p: Page, nombre: string) => p.locator(`section[aria-label="${nombre}"]`)

/** Botón principal de la etapa abierta del alta guiada. */
export const continuar = (page: Page, nombre = 'Continuar') => page.getByRole('button', { name: nombre, exact: true }).click()

/**
 * Alta guiada de DEMO-CRED-001 (pasos 1–3: identificación, términos y condiciones con la sobretasa
 * inicial). Al terminar, el crédito queda creado con su borrador y el asistente abre el paso 4.
 */
export async function crearCreditoPorFormulario(page: Page, datos: Partial<Record<string, string>> = {}) {
  await page.goto('/#/deuda?vista=creditos')
  await page.getByRole('link', { name: 'Nuevo crédito DEMO' }).first().click()
  await expect(page).toHaveURL(/#\/deuda\/demo\/nuevo/)
  const f = { id: ID, nombre: 'Crédito DEMO 001 — Financiamiento hipotético de tasa variable', acreedor: 'Banco Ejemplo', contratacion: '2026-01-15', vencimiento: '2027-01-25', monto: '12000000.00', primera: '2026-01-26', disposiciones: '1', ...datos }
  await page.getByLabel('Identificador local').fill(f.id!)
  await page.getByLabel('Nombre del financiamiento').fill(f.nombre!)
  await page.getByLabel('Acreedor').fill(f.acreedor!)
  await continuar(page)
  await page.getByLabel('Fecha de contratación').fill(f.contratacion!)
  await page.getByLabel('Fecha de vencimiento').fill(f.vencimiento!)
  await page.getByLabel('Monto contratado (MXN)').fill(f.monto!)
  await page.getByLabel('Fecha de primera disposición').fill(f.primera!)
  await page.getByLabel('Número de disposiciones').fill(f.disposiciones!)
  await continuar(page)
  await page.getByLabel('Sobretasa (puntos porcentuales)').fill('0.75')
  await page.getByLabel('Vigente desde').fill(f.contratacion!)
  await page.getByLabel('Motivo o referencia').fill('Contrato DEMO (condición inicial)')
  await page.getByRole('button', { name: 'Agregar sobretasa' }).click()
  await continuar(page, 'Crear crédito y continuar')
  await expect(page).toHaveURL(new RegExp(`credito=${f.id}.*paso=4`))
}

/** Paso 4: disposición D1 con su calendario (opcionalmente sin generar) del escenario de referencia. */
export async function registrarDisposicion(page: Page, opciones: { calendario?: boolean; ajustarReferencia?: boolean } = {}) {
  await page.getByLabel('Fecha de disposición').fill('2026-01-26')
  await page.getByLabel('Monto dispuesto (MXN)').fill('12000000.00')
  await page.getByLabel('Número de amortizaciones').fill('12')
  await page.getByRole('button', { name: 'Agregar disposición' }).click()
  if (opciones.calendario === false) return
  await page.getByRole('button', { name: 'Generar calendario DEMO de D1' }).click()
  if (opciones.ajustarReferencia !== false) await page.getByLabel('Fecha de referencia de la tasa del periodo 1 de D1').fill('2026-01-23')
}

/** Pasos 4–7: disposición y calendario, sin TIIE ni documentos, y confirmación del contrato v1; abre el expediente. */
export async function configurarContrato(page: Page, opciones: { ajustarReferencia?: boolean } = {}) {
  await registrarDisposicion(page, opciones)
  await continuar(page)
  await continuar(page) // Tasas: se registran después en el expediente.
  await continuar(page, 'Continuar sin documentos')
  await expect(page.getByText('Configuración completa: se puede confirmar como versión contractual DEMO.')).toBeVisible()
  await page.getByRole('button', { name: 'Confirmar contrato DEMO v1' }).click()
  await expect(page.getByText('Contrato DEMO configurado').first()).toBeVisible()
  await page.getByRole('link', { name: 'Ver expediente' }).click()
  await expect(page).toHaveURL(new RegExp(`#/deuda/demo/${ID}(\\?|$)`))
}

export async function registrarTiie(page: Page, fecha: string, valor: string) {
  await page.getByLabel('Fecha de referencia', { exact: true }).fill(fecha)
  await page.getByLabel('TIIE 28 simulada (% anual)').fill(valor)
  await page.getByRole('button', { name: 'Registrar TIIE simulada' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'registrada' })).toBeVisible()
}

/** Paso 3: solicitud bancaria simulada (si ya existe, la modifica con motivo). */
export async function registrarSolicitud(page: Page, intereses: string, capital: string, motivo?: string) {
  const s = seccion(page, 'Solicitud bancaria')
  if (motivo) await s.getByRole('button', { name: 'Modificar solicitud' }).click()
  await s.getByLabel('Intereses solicitados (MXN)').fill(intereses)
  await s.getByLabel('Capital solicitado (MXN)').fill(capital)
  await s.getByLabel('Referencia documental').fill('Aviso DEMO de cobro')
  if (motivo) await s.getByLabel(/Motivo del cambio respecto de la versión/).fill(motivo)
  await s.getByRole('button', { name: 'Registrar solicitud bancaria' }).click()
  await expect(s.getByRole('status')).toContainText('No implica que el Estado haya realizado el pago')
}

/** Pasos 4–9 de una mensualidad: calcular, comparar, guardar versión y aplicar la amortización simulada. */
export async function operarMensualidad(page: Page, esperado: { intereses: string; dif: string }, opciones: { aplicar?: boolean; motivo?: string } = {}) {
  const calc = seccion(page, 'Cálculo y comparación')
  await calc.getByRole('button', { name: 'Calcular intereses y capital' }).click()
  await expect(calc.getByRole('status').first()).toContainText(esperado.intereses)
  const fila = calc.locator('tbody tr').filter({ has: page.getByRole('rowheader', { name: 'Intereses', exact: true }) })
  await expect(fila).toContainText(esperado.dif)
  const h = page.locator('section[aria-label="Historial y revisiones"]')
  if (opciones.motivo) await h.getByLabel(/Motivo del cambio respecto de v/).fill(opciones.motivo)
  await h.getByRole('button', { name: 'Guardar versión técnica' }).click()
  await expect(h.getByRole('status').first()).toContainText('guardada en el historial local')
  if (opciones.aplicar !== false) {
    const c = seccion(page, 'Continuidad')
    await c.getByRole('button', { name: 'Aplicar al escenario DEMO' }).click()
    await expect(c.getByText('Amortización simulada aplicada', { exact: true })).toBeVisible()
  }
}

export const crudo = (page: Page, clave = CLAVE_SIMULACION) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), clave)
