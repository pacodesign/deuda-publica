/**
 * Accesibilidad automatizada (axe-core, reglas WCAG 2.0/2.1/2.2 A y AA) y responsive de las pantallas del
 * circuito. Un resultado automático sin errores NO demuestra accesibilidad completa: falta la revisión manual
 * con lector de pantalla (pendiente, ver informe IT06).
 */
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { PRIMERA, SEGUNDA, guardarVersionDocumental, historialDocumental, rutaOperacion, rutaReporte, sinDesbordamiento } from './ayudas'

const ETIQUETAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

// Las animaciones de entrada (opacidad 0→1) hacen que axe mida contraste sobre texto semitransparente y reporte
// falsos positivos. Se audita el estado final: movimiento reducido (la app ya lo respeta) y espera a la carga.
test.use({ contextOptions: { reducedMotion: 'reduce' } })

async function auditar(page: Page, nombre: string) {
  await page.waitForLoadState('networkidle')
  const r = await new AxeBuilder({ page }).withTags(ETIQUETAS).analyze()
  const resumen = r.violations.map((v) => ({ regla: v.id, impacto: v.impact, nodos: v.nodes.length, ejemplo: v.nodes[0]?.target.join(' ') }))
  await test.info().attach(`axe-${nombre}.json`, { body: JSON.stringify(resumen, null, 2), contentType: 'application/json' })
  return r.violations
}

async function pantallas(page: Page) {
  await guardarVersionDocumental(page, PRIMERA)
  await guardarVersionDocumental(page, SEGUNDA)
  return [
    ['operacion-mensual', async () => {
      await page.goto(rutaOperacion(PRIMERA))
      await page.getByRole('button', { name: 'Calcular intereses' }).click()
    }],
    ['historial-detalle', async () => {
      await page.goto(rutaOperacion(PRIMERA))
      await historialDocumental(page).getByRole('button', { name: 'Ver detalle de v1' }).click()
    }],
    ['reporte-tecnico', async () => page.goto(rutaReporte())],
    ['catalogo-reportes', async () => page.goto('/#/reportes')],
  ] as const
}

test('A11Y-01 · axe sin violaciones graves o críticas en las pantallas del circuito', async ({ page }) => {
  for (const [nombre, abrir] of await pantallas(page)) {
    await abrir()
    const v = await auditar(page, nombre)
    const graves = v.filter((x) => x.impact === 'critical' || x.impact === 'serious')
    expect(graves.map((x) => `${nombre}: ${x.id} (${x.nodes.length})`)).toEqual([])
  }
})

test('A11Y-02 · teclado: el cálculo, el guardado y el reporte se operan sin ratón, con foco visible', async ({ page }) => {
  await page.goto(rutaOperacion(PRIMERA))
  const boton = page.getByRole('button', { name: 'Calcular intereses' })
  await boton.focus()
  const contorno = await boton.evaluate((el) => {
    const s = getComputedStyle(el)
    return s.outlineStyle !== 'none' || s.boxShadow !== 'none'
  })
  expect(contorno).toBe(true)
  await page.keyboard.press('Enter')
  await expect(page.getByText('Intereses ordinarios calculados')).toBeVisible()
  const guardar = historialDocumental(page).getByRole('button', { name: 'Guardar versión técnica' })
  await guardar.focus()
  await page.keyboard.press('Enter')
  await expect(historialDocumental(page).getByRole('status').first()).toContainText('guardada en el historial local')
})

for (const [ancho, alto] of [
  [360, 780],
  [390, 844],
  [768, 1024],
  [1280, 900],
  [1440, 1000],
] as const) {
  test(`RESP · ${ancho}px: sin desbordamiento horizontal en operación, historial y reporte`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto })
    await guardarVersionDocumental(page, PRIMERA)
    await page.goto(rutaOperacion(PRIMERA))
    await page.getByRole('button', { name: 'Calcular intereses' }).click()
    await sinDesbordamiento(page)
    await historialDocumental(page).getByRole('button', { name: 'Ver detalle de v1' }).click()
    await sinDesbordamiento(page)
    await page.goto(rutaReporte())
    await sinDesbordamiento(page)
    // Las tablas anchas se desplazan dentro de su contenedor y siguen mostrando los importes.
    await expect(page.locator('section[aria-labelledby="rep-detalle"]')).toContainText('$482,095.74')
  })
}
