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

// ---------- IT07 · pantallas de la simulación DEMO ----------

async function demoOperada(page: Page) {
  await page.goto('/#/deuda/demo/nuevo')
  await page.getByRole('button', { name: /Cargar escenario DEMO-CRED-001/ }).click()
  await page.goto('/#/deuda/demo/DEMO-CRED-001/operacion-mensual?disposicion=D1&mes=2026-02')
  const s = page.locator('section[aria-label="Solicitud bancaria"]')
  await s.getByLabel('Intereses solicitados (MXN)').fill('80083.33')
  await s.getByLabel('Capital solicitado (MXN)').fill('1000000.00')
  await s.getByRole('button', { name: 'Registrar solicitud bancaria' }).click()
  await page.getByRole('button', { name: 'Calcular intereses y capital' }).click()
  await page.locator('section[aria-label="Historial y revisiones"]').getByRole('button', { name: 'Guardar versión técnica' }).click()
}

test('A11Y-03 · axe sin violaciones graves o críticas en las pantallas DEMO', async ({ page }) => {
  await page.goto('/#/deuda/demo/nuevo')
  const graves: string[] = []
  const revisar = async (nombre: string) => {
    const v = await auditar(page, nombre)
    graves.push(...v.filter((x) => x.impact === 'critical' || x.impact === 'serious').map((x) => `${nombre}: ${x.id} (${x.nodes.length})`))
  }
  await revisar('demo-nuevo')
  await demoOperada(page)
  await revisar('demo-operacion')
  await page.goto('/#/deuda/demo/DEMO-CRED-001')
  await revisar('demo-expediente')
  await page.goto('/#/deuda/demo/DEMO-CRED-001/reporte')
  await revisar('demo-reporte')
  expect(graves).toEqual([])
})

for (const [ancho, alto] of [
  [360, 780],
  [768, 1024],
  [1440, 1000],
] as const) {
  test(`RESP-DEMO · ${ancho}px: sin desbordamiento horizontal en expediente, operación y reporte DEMO`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto })
    await demoOperada(page)
    await sinDesbordamiento(page)
    await page.goto('/#/deuda/demo/DEMO-CRED-001')
    await sinDesbordamiento(page)
    await page.goto('/#/deuda/demo/DEMO-CRED-001/reporte')
    await sinDesbordamiento(page)
    await expect(page.locator('article.documento-imprimible')).toContainText('$80,083.33')
  })
}
