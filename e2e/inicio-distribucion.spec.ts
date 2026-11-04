/** Inicio · distribución del saldo: vistas Acreedores / Créditos / Tipo de banca y presentación Tabla / Tarjetas. */
import { expect, test } from '@playwright/test'

test('Créditos: tabla por omisión y tarjetas como opción, con los mismos datos y orden', async ({ page }) => {
  await page.goto('/#/')
  const card = page.locator('section[aria-labelledby="titulo-acreedor"]')
  await expect(card.locator('table')).toBeVisible()
  const nombresTabla = await card.locator('tbody tr th').allInnerTexts()
  await card.getByText('Tarjetas', { exact: true }).click()
  await expect(page).toHaveURL(/presentacion=tarjetas/)
  await expect(card.locator('table')).toHaveCount(0)
  const tarjetas = card.locator('article')
  await expect(tarjetas).toHaveCount(9)
  await expect(tarjetas.first()).toContainText('Banobras — Bono cupón cero')
  await expect(tarjetas.first()).toContainText('$350,000,000.00')
  await expect(tarjetas.first()).toContainText('30.8 % del total')
  expect(nombresTabla[0]).toContain('Banobras — Bono cupón cero')
  // Se conserva al recargar; «Ver detalle» abre el expediente.
  await page.reload()
  await expect(card.locator('article')).toHaveCount(9)
  await tarjetas.first().getByRole('link', { name: /Ver detalle de Banobras/ }).click()
  await expect(page).toHaveURL(/#\/deuda\/[^/?]+/)
})

test('Tipo de banca como tercera vista y «Ver detalle» del encabezado hacia el explorador en Créditos', async ({ page }) => {
  await page.goto('/#/?distribucion=tipo')
  const card = page.locator('section[aria-labelledby="titulo-acreedor"]')
  await expect(card).toContainText('Por tipo de banca')
  await expect(card).toContainText('Banca comercial')
  await card.getByRole('link', { name: 'Ver detalle en el explorador de la deuda' }).click()
  await expect(page).toHaveURL(/#\/deuda\?.*vista=creditos/)
})
