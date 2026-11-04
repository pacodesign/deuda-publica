/**
 * E2E-20 · PDF real del reporte técnico con el motor de impresión de Chromium (page.pdf con el @page del
 * documento). Se verifica el archivo (tamaño de página, número de páginas) y, con la emulación de impresión,
 * lo que se imprime (controles ocultos, cifras, advertencias). La revisión visual se hace sobre el PDF guardado.
 * El diálogo nativo de impresión no se automatiza: el PDF sale del mismo motor de impresión.
 */
import { expect, test, type Page } from '@playwright/test'
import { PRIMERA, SEGUNDA, guardarVersionDocumental, rutaReporte } from './ayudas'

/** Tamaños de página (MediaBox) y número de páginas leídos del PDF. */
function paginasPdf(pdf: Buffer) {
  const texto = pdf.toString('latin1')
  const paginas = texto.match(/\/Type\s*\/Page[^s]/g)?.length ?? 0
  const cajas = [...texto.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((m) => [Math.round(Number(m[1])), Math.round(Number(m[2]))])
  return { paginas, cajas }
}

async function imprimir(page: Page, nombre: string) {
  await page.emulateMedia({ media: 'print' })
  // Controles de UI ocultos en impresión; el documento visible.
  await expect(page.locator('section[aria-label="Filtros del reporte"]')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Descargar Excel' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Imprimir / guardar PDF' })).toBeHidden()
  await expect(page.locator('nav[aria-label="Navegación principal"]').first()).toBeHidden()
  await expect(page.locator('article.documento-imprimible')).toBeVisible()
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, path: test.info().outputPath(nombre) })
  await test.info().attach(nombre, { body: pdf, contentType: 'application/pdf' })
  return paginasPdf(pdf)
}

test('E2E-20 · PDF del reporte completo: carta horizontal, cifras, advertencias y sin controles', async ({ page }) => {
  await guardarVersionDocumental(page, PRIMERA)
  await guardarVersionDocumental(page, SEGUNDA)
  await page.goto(rutaReporte())
  const doc = page.locator('article.documento-imprimible')
  for (const t of ['BORRADOR / NO OFICIAL', '$489,811.71', '$489,809.93', '+ $1.78', '$434,750.78', '2 de 2 (100 %)', 'No validado por SAFIN.', 'Sin integración contable institucional.', 'hora local del navegador; no es un sello oficial'])
    await expect(doc).toContainText(t)
  await expect(doc.getByText('Firmantes')).toHaveCount(0)
  const { paginas, cajas } = await imprimir(page, 'reporte-completo.pdf')
  expect(paginas).toBeGreaterThanOrEqual(1)
  expect(new Set(cajas.map((c) => c.join('x')))).toEqual(new Set(['792x612']))
})

test('E2E-20b · PDF del reporte parcial: bases distinguidas y advertencia de consolidado parcial', async ({ page }) => {
  await guardarVersionDocumental(page, PRIMERA)
  await page.goto(rutaReporte('2026-06', '&disp=120_Primera'))
  const doc = page.locator('article.documento-imprimible')
  await expect(doc).toContainText('Intereses Estado · disposiciones comparables')
  await expect(doc).toContainText('Consolidado parcial')
  await expect(doc).toContainText('Selección parcial de disposiciones.')
  const { paginas, cajas } = await imprimir(page, 'reporte-parcial.pdf')
  expect(paginas).toBeGreaterThanOrEqual(1)
  expect(cajas.every(([w, h]) => w === 792 && h === 612)).toBe(true)
})
