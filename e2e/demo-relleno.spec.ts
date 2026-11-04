/** Alta completa de un crédito DEMO usando solo los botones «Rellenar con datos demo». */
import { expect, test } from '@playwright/test'
import { ID, operarMensualidad, registrarSolicitud, seccion } from './ayudas-demo'

test('Rellenar con datos demo: alta, condiciones y TIIE sin teclear; el motor reproduce febrero', async ({ page }) => {
  await page.goto('/#/deuda/demo/nuevo')
  const alta = page.locator('section[aria-label="Alta de crédito DEMO"]')
  await alta.getByRole('button', { name: 'Rellenar con datos demo' }).click()
  await expect(page.getByLabel('Identificador local')).toHaveValue(ID)
  await expect(page.getByLabel('Monto contratado (MXN)')).toHaveValue('12000000.00')
  await page.getByRole('button', { name: 'Crear crédito DEMO' }).click()
  await expect(page).toHaveURL(new RegExp(`#/deuda/demo/${ID}`))
  await page.locator('#seccion-condiciones').getByRole('button', { name: 'Rellenar con datos demo' }).click()
  await expect(page.getByText('Configuración completa: se puede confirmar como versión contractual DEMO.')).toBeVisible()
  await expect(page.getByLabel('Fecha de referencia de la tasa del periodo 1 de D1')).toHaveValue('2026-01-23')
  await page.getByRole('button', { name: 'Confirmar contrato DEMO v1' }).click()
  await expect(page.getByText('Contrato DEMO configurado').first()).toBeVisible()
  const tasas = page.locator('#seccion-tasas')
  for (const [fecha, valor] of [['2026-01-23', '7.00'], ['2026-02-25', '6.80'], ['2026-03-25', '6.60']]) {
    await tasas.getByRole('button', { name: 'Rellenar con datos demo' }).click()
    await expect(page.getByLabel('Fecha de referencia', { exact: true })).toHaveValue(fecha)
    await expect(page.getByLabel('TIIE 28 simulada (% anual)')).toHaveValue(valor)
    await tasas.getByRole('button', { name: 'Registrar TIIE simulada' }).click()
    await expect(tasas.getByRole('status').filter({ hasText: 'registrada' })).toBeVisible()
  }
  await page.goto(`/#/deuda/demo/${ID}/operacion-mensual?disposicion=D1&mes=2026-02`)
  await registrarSolicitud(page, '80083.33', '1000000.00')
  await operarMensualidad(page, { intereses: '$80,083.33', dif: '$0.00' })
  await expect(seccion(page, 'Continuidad')).toContainText('Amortización simulada aplicada')
})
