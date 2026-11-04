/** E2E-01 a E2E-04 y E2E-08: navegación, periodo y disposición, borradores, validación monetaria y operación bloqueada. */
import { expect, test } from '@playwright/test'
import { CLAVE_BORRADORES, PRIMERA, SEGUNDA, rutaOperacion } from './ayudas'

test('E2E-01 · Créditos → Detalle → Operación mensual, con recarga y atrás/adelante', async ({ page }) => {
  await page.goto('/#/deuda?banco=Banamex&vista=creditos')
  await page.getByRole('button', { name: 'Banamex BX 120' }).first().click()
  await expect(page).toHaveURL(/#\/deuda\/bx-120/)
  await page.getByRole('link', { name: 'Operación mensual' }).click()
  await expect(page).toHaveURL(/operacion-mensual/)
  await expect(page.getByText('Sin periodo seleccionado')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Banamex BX 120' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/#\/deuda\/bx-120(\?|$)/)
  await page.goForward()
  await expect(page).toHaveURL(/operacion-mensual/)
})

test('E2E-02 · periodo y disposición conservan contexto (URL, recarga, historial del navegador)', async ({ page }) => {
  await page.goto(rutaOperacion().replace('?mes=2026-06', ''))
  await page.getByLabel('Mes').selectOption('6')
  await page.getByLabel('Año').selectOption('2026')
  await expect(page).toHaveURL(/mes=2026-06/)
  await page.getByRole('button', { name: 'Primera', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`disposicion=${PRIMERA}`))
  await page.getByRole('button', { name: 'Segunda', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`disposicion=${SEGUNDA}`))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Segunda', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`disposicion=${PRIMERA}`))
  await page.getByRole('link', { name: 'Volver al detalle del crédito' }).click()
  await page.getByRole('link', { name: 'Operación mensual' }).click()
  await expect(page).toHaveURL(new RegExp(`mes=2026-06.*disposicion=${PRIMERA}|disposicion=${PRIMERA}.*mes=2026-06`))
})

test('E2E-03 · borrador por crédito · mes · disposición, sin contaminación y recuperable', async ({ page }) => {
  await page.goto(rutaOperacion(PRIMERA))
  await page.getByLabel('Intereses solicitados por el banco').fill('482093.96')
  await page.getByLabel('Mes').selectOption('7')
  await expect(page.getByLabel('Intereses solicitados por el banco')).toHaveValue('')
  await page.getByLabel('Mes').selectOption('6')
  await expect(page.getByLabel('Intereses solicitados por el banco')).toHaveValue('482093.96')
  await page.getByRole('button', { name: 'Segunda', exact: true }).click()
  await expect(page.getByLabel('Intereses solicitados por el banco')).toHaveValue('')
  await page.reload()
  await page.getByRole('button', { name: 'Primera', exact: true }).click()
  await expect(page.getByLabel('Intereses solicitados por el banco')).toHaveValue('482093.96')
  const borradores = await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k) ?? '{}'), CLAVE_BORRADORES)
  expect(Object.keys(borradores)).toEqual([`bx-120|2026-06|${PRIMERA}`])
})

test('E2E-04 · validación monetaria: inválidos con mensaje, sin redondeo; cero válido', async ({ page }) => {
  await page.goto(rutaOperacion(PRIMERA))
  const campo = page.getByLabel('Intereses solicitados por el banco')
  for (const [valor, mensaje] of [
    ['100.005', /Máximo dos decimales.*no se redondea/],
    ['-1', /No se admiten importes negativos/],
    ['abc', /Formato no válido/],
  ] as const) {
    await campo.fill(valor)
    await expect(campo).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByText(mensaje).first()).toBeVisible()
    await expect(campo).toHaveValue(valor)
  }
  await campo.fill('0')
  await expect(campo).not.toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Lectura: $0.00 MXN')).toBeVisible()
})

test('E2E-08 · operación del prototipo bloqueada: motivos y sin cálculo ficticio', async ({ page }) => {
  await page.goto(rutaOperacion(PRIMERA))
  await page.getByLabel('Intereses solicitados por el banco').fill('482093.96')
  await expect(page.getByText('Cálculo bloqueado')).toBeVisible()
  const op = page.locator('section', { has: page.getByRole('heading', { name: 'Revisión previa' }) }).first()
  await expect(op.getByText('Identidad del crédito confirmada: pendiente.')).toBeVisible()
  await expect(op.getByText('TIIE de referencia fechada: pendiente.')).toBeVisible()
  await expect(page.getByText('Intereses ordinarios calculados')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Guardar versión técnica' })).toHaveCount(0)
})
