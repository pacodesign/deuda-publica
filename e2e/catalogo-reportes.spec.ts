/** Iteración visual · catálogo de reportes: grid, vistas previas demo, descarga simulada, móvil y accesibilidad. */
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { sinDesbordamiento } from './ayudas'

test.use({ contextOptions: { reducedMotion: 'reduce' } })

test('catálogo: 19 tarjetas, filtros, 3 vistas previas, regreso y descarga demo', async ({ page }) => {
  await page.goto('/#/reportes')
  await expect(page.getByRole('heading', { name: 'Catálogo de reportes' })).toBeVisible()
  const tarjetas = page.locator('ul[aria-label="Reportes"] > li')
  await expect(tarjetas).toHaveCount(19)
  await page.getByRole('button', { name: /^Institucionales \(17\)/ }).click()
  await expect(tarjetas).toHaveCount(17)
  await expect(page).toHaveURL(/tipo=institucional/)
  for (const [codigo, texto] of [
    ['LDF Formato 2', 'Total deuda pública'],
    ['CACECAM 03', 'Deuda / PIB estatal'],
    ['Banobras 01', 'Fideicomiso de administración y pago'],
  ]) {
    await page.getByRole('link', { name: `Previsualizar ${codigo}`, exact: true }).click()
    const doc = page.locator('article.documento-imprimible')
    await expect(doc).toContainText(codigo)
    await expect(doc).toContainText(texto)
    await expect(page.getByText('Esta es una previsualización de demostración').first()).toBeVisible()
    await page.getByRole('link', { name: 'Volver al catálogo' }).click()
    await expect(tarjetas.first()).toBeVisible()
  }
  // Descarga demo: diálogo PDF/Excel y aviso; no se descarga ningún archivo.
  let descargas = 0
  page.on('download', () => descargas++)
  await page.getByRole('button', { name: 'Descargar Transparencia 02' }).click()
  await page.getByRole('button', { name: 'Descargar Excel (demo)' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Descarga demo simulada' })).toContainText('La generación institucional real está pendiente de implementación.')
  expect(descargas).toBe(0)
  // Los reportes con generador real siguen abriendo su vista funcional.
  await page.getByRole('link', { name: 'Previsualizar Formato 02', exact: true }).click()
  await expect(page).toHaveURL(/#\/reportes\/formato-02/)
  await expect(page.getByRole('button', { name: 'Descargar Excel' })).toBeEnabled()
})

test('vista previa: cambiar de reporte desde el selector', async ({ page }) => {
  await page.goto('/#/reportes/transparencia-01')
  await expect(page.locator('article.documento-imprimible')).toContainText('Endeudamiento neto')
  await page.getByLabel('Cambiar de reporte').selectOption('cacecam-02')
  await expect(page).toHaveURL(/#\/reportes\/cacecam-02/)
  await expect(page.locator('article.documento-imprimible')).toContainText('Reducción del saldo')
})

test('móvil 390 px sin desbordamiento y axe sin violaciones graves en catálogo y vista previa', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/reportes')
  await sinDesbordamiento(page)
  await page.goto('/#/reportes/ldf-f2')
  await sinDesbordamiento(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  for (const url of ['/#/reportes', '/#/reportes/ldf-f2', '/#/reportes/banobras-02']) {
    await page.goto(url)
    await page.waitForLoadState('networkidle')
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${url}: ${v.id}`)).toEqual([])
  }
})
