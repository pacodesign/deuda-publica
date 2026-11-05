/** Inicio · distribución del saldo: vistas Acreedores / Créditos / Tipo de banca y presentación Tabla / Tarjetas. */
import { expect, test } from '@playwright/test'

test('Créditos: tarjetas por omisión, agrupadas por tipo de banca, y tabla como opción con los mismos datos', async ({ page }) => {
  await page.goto('/#/')
  const card = page.locator('section[aria-labelledby="titulo-acreedor"]')
  const tarjetas = card.locator('article')
  await expect(tarjetas).toHaveCount(9)
  await expect(card.locator('table')).toHaveCount(0)
  // Grupos por tipo de banca con su saldo, % del total y % pagado.
  const comercial = card.getByRole('region', { name: 'Banca comercial' })
  const desarrollo = card.getByRole('region', { name: 'Banca de desarrollo' })
  await expect(comercial.locator('article')).toHaveCount(5)
  await expect(desarrollo.locator('article')).toHaveCount(4)
  await expect(comercial).toContainText('$682,203,597.48')
  await expect(comercial).toContainText('60.0 %')
  await expect(comercial).toContainText('72.9 %')
  await expect(desarrollo).toContainText('$453,916,666.67')
  await expect(desarrollo).toContainText('45.6 %')
  const banobras = desarrollo.locator('article').first()
  await expect(banobras).toContainText('Banobras — Bono cupón cero')
  await expect(banobras).toContainText('30.8 % del total')
  await expect(banobras).toContainText('0.0 % pagado')
  // Tabla como opción; se conserva al recargar.
  await card.getByText('Tabla', { exact: true }).click()
  await expect(page).toHaveURL(/presentacion=tabla/)
  await expect(card.locator('table')).toBeVisible()
  await expect(card.locator('tbody tr')).toHaveCount(9)
  await page.reload()
  await expect(card.locator('table')).toBeVisible()
  await card.getByText('Tarjetas', { exact: true }).click()
  await expect(page).not.toHaveURL(/presentacion=/)
  await expect(banobras.getByRole('link', { name: 'Banobras — Bono cupón cero', exact: true })).toBeVisible()
  // Toda la tarjeta es clicable: un clic en el cuerpo (fuera del nombre) abre el expediente.
  await banobras.click({ position: { x: 24, y: 140 } })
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
