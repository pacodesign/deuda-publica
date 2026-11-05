/**
 * IT07 · Prueba de aceptación principal (E2E-31) y E2E-01 a E2E-20: crear y operar DEMO-CRED-001 durante
 * febrero, marzo y abril de 2026 solo con la interfaz, desde un navegador limpio, sin ningún Excel como
 * dependencia de cálculo. Los valores esperados son fixtures; los importes los produce el motor.
 */
import { expect, test } from '@playwright/test'
import { CLAVE_HISTORIAL_SIMULACION, ID, configurarContrato, crearCreditoPorFormulario, crudo, operarMensualidad, registrarSolicitud, registrarTiie, seccion } from './ayudas-demo'

test('E2E-31 · journey completo de tres meses sin Excel (E2E-01 a E2E-20)', async ({ page }) => {
  test.setTimeout(120_000)
  const descargas: string[] = []
  page.on('request', (r) => {
    if (/\.xls[xm]?$/i.test(r.url())) descargas.push(r.url())
  })
  // Navegador limpio: sin créditos DEMO.
  await page.goto('/#/deuda?vista=creditos')
  expect(await crudo(page)).toBeNull()
  await expect(page.locator('#creditos-demo')).toContainText('Aún no hay créditos DEMO')

  // E2E-01 · alta.
  await crearCreditoPorFormulario(page)
  await expect(page.getByText('Paso 4 de 7 · Disposiciones y calendario')).toBeVisible()
  // E2E-02/03/04 · expediente, regla, calendario.
  await configurarContrato(page)
  const cal = page.locator('table:has(caption:text("Calendario DEMO de la disposición D1"))')
  await expect(cal.locator('tbody tr').first()).toContainText('26/01/2026')
  await expect(cal.locator('tbody tr').first()).toContainText('25/02/2026')
  await expect(cal.locator('tbody tr').first()).toContainText('31')
  await expect(cal.locator('tbody tr').nth(11)).toContainText('$1,000,000.00')
  // E2E-05 · TIIE simuladas.
  await registrarTiie(page, '2026-01-23', '7.00')
  await registrarTiie(page, '2026-02-25', '6.80')
  await registrarTiie(page, '2026-03-25', '6.60')
  await expect(page.getByText('Catálogo TIIE simulado — demostración.').first()).toBeVisible()

  // Operación mensual: febrero.
  await page.getByRole('link', { name: 'Operación mensual' }).first().click()
  await expect(page).toHaveURL(/operacion-mensual\?.*disposicion=D1/)
  await expect(page).toHaveURL(/mes=2026-02/)
  const cond = seccion(page, 'Condiciones aplicables')
  await expect(cond).toContainText('$12,000,000.00')
  await expect(cond).toContainText('0.75 pp')
  await expect(cond).toContainText('7 %')
  // E2E-06/07/08/09/10.
  await registrarSolicitud(page, '80083.33', '1000000.00')
  await operarMensualidad(page, { intereses: '$80,083.33', dif: '$0.00' })
  await expect(seccion(page, 'Cálculo y comparación').locator('tbody tr').filter({ has: page.getByRole('rowheader', { name: 'Capital', exact: true }) })).toContainText('$0.00')

  // E2E-11/12/13/14 · marzo con saldo actualizado, diferencia +0.44 y observación.
  await seccion(page, 'Continuidad').getByRole('button', { name: /Siguiente mensualidad/ }).click()
  await expect(page).toHaveURL(/mes=2026-03/)
  await expect(cond).toContainText('$11,000,000.00')
  await expect(cond).toContainText('Aplicación simulada')
  await registrarSolicitud(page, '64594.00', '1000000.00')
  await operarMensualidad(page, { intereses: '$64,594.44', dif: '+ $0.44' })
  const h = page.locator('section[aria-label="Historial y revisiones"]')
  await h.getByRole('button', { name: 'Ver detalle de v1' }).click()
  await h.getByRole('textbox', { name: /^Descripción\s*\*?$/ }).fill('Diferencia +0.44: el banco redondeó distinto (DEMO).')
  await h.getByRole('button', { name: 'Registrar observación' }).click()
  await expect(h.getByText('Observación registrada en el historial local.')).toBeVisible()

  // E2E-15/16 · abril, diferencia −0.33.
  await seccion(page, 'Continuidad').getByRole('button', { name: /Siguiente mensualidad/ }).click()
  await expect(cond).toContainText('$10,000,000.00')
  await registrarSolicitud(page, '63292.00', '1000000.00')
  await operarMensualidad(page, { intereses: '$63,291.67', dif: '− $0.33' })

  // E2E-17 · consolidado de tres meses.
  await seccion(page, 'Continuidad').getByRole('link', { name: 'Ver consolidado' }).click()
  await expect(page).toHaveURL(/reporte/)
  const doc = page.locator('article.documento-imprimible')
  for (const t of ['SIMULACIÓN — DATOS HIPOTÉTICOS — NO OFICIAL', '$207,969.44', '$207,969.33', '+ $0.11', '$3,000,000.00', '$9,000,000.00', 'Reporte DEMO vigente completo · universo DEMO conocido', 'Revisiones vigentes'])
    await expect(doc).toContainText(t)
  await expect(doc).not.toContainText('SECRETARÍA DE ADMINISTRACIÓN Y FINANZAS')

  // E2E-18 · Excel.
  const [descarga] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Excel' }).click()])
  expect(descarga.suggestedFilename()).toBe(`simulacion-${ID}-2026-02-a-2026-04.xlsx`)

  // E2E-19 · PDF.
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('section[aria-label="Filtros del reporte DEMO"]')).toBeHidden()
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, path: test.info().outputPath('simulacion-demo.pdf') })
  await test.info().attach('simulacion-demo.pdf', { body: pdf, contentType: 'application/pdf' })
  expect(pdf.byteLength).toBeGreaterThan(10_000)
  await page.emulateMedia({ media: 'screen' })

  // E2E-20/30 · histórico y recarga.
  await page.reload()
  await expect(doc).toContainText('$207,969.44')
  const hist = await crudo(page, CLAVE_HISTORIAL_SIMULACION)
  expect(hist.versiones.map((v: { snapshot: { schemaVersion: number; naturaleza: string } }) => [v.snapshot.schemaVersion, v.snapshot.naturaleza])).toEqual([
    [3, 'simulacion'],
    [3, 'simulacion'],
    [3, 'simulacion'],
  ])
  const sim = await crudo(page)
  expect(sim.aplicaciones.map((a: { saldoPosterior: string }) => a.saldoPosterior)).toEqual(['11000000.00', '10000000.00', '9000000.00'])
  // Ninguna hoja de cálculo se pidió como dependencia de ejecución (el único .xlsx es la exportación, generada en el navegador).
  expect(descargas).toEqual([])
  // El historial documental no recibió nada de la simulación.
  expect(await page.evaluate(() => localStorage.getItem('deuda-proto:historial-tecnico:v1'))).toBeNull()
})
