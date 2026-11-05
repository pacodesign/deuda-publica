/** Detalle de crédito: navegación lateral entre los créditos registrados (selector en móvil). */
import { expect, test } from '@playwright/test'

test('Panel lateral: lista los créditos por tipo de banca, marca el actual y cambia de crédito conservando el periodo', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#/deuda/bbva-806?periodo=2024-01')
  const nav = page.getByRole('navigation', { name: 'Créditos registrados' })
  await expect(nav.getByRole('link')).toHaveCount(10)
  await expect(nav.getByRole('link', { name: /BBVA 806/ })).toHaveAttribute('aria-current', 'page')
  await expect(nav).toContainText('Banca comercial')
  await expect(nav).toContainText('Banca de desarrollo')
  await nav.getByRole('link', { name: /Santander 800/ }).click()
  await expect(page).toHaveURL(/#\/deuda\/santander-800\?periodo=2024-01/)
  await expect(page.getByRole('heading', { level: 2, name: 'Santander 800' })).toBeVisible()
  await expect(nav.getByRole('link', { name: /Santander 800/ })).toHaveAttribute('aria-current', 'page')
})

test('Móvil: selector «Ir a otro crédito» en lugar del panel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/#/deuda/bbva-806')
  await expect(page.getByRole('navigation', { name: 'Créditos registrados' })).toBeHidden()
  await page.getByLabel('Ir a otro crédito').selectOption('fonrec-1')
  await expect(page).toHaveURL(/#\/deuda\/fonrec-1/)
})
