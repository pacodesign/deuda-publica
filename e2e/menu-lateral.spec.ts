import { expect, test } from '@playwright/test'

test('MENU-01 · la barra lateral se oculta, se muestra y recuerda la preferencia (escritorio)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const menu = page.locator('#menu-lateral')
  await expect(menu).toBeVisible()
  await page.getByRole('button', { name: 'Ocultar menú lateral' }).click()
  await expect(menu).toBeHidden()
  await page.reload()
  await expect(menu).toBeHidden()
  await page.getByRole('button', { name: 'Mostrar menú lateral' }).click()
  await expect(menu).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ocultar menú lateral' })).toHaveAttribute('aria-expanded', 'true')
})

test('MENU-02 · en móvil se usa el menú desplegable, no el botón de ocultar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: /menú lateral/ })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Abrir menú de navegación' })).toBeVisible()
})
