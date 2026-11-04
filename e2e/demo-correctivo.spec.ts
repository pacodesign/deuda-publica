/**
 * IT07-C · E2E-C01 a E2E-C10: el reporte DEMO solo consolida revisiones vigentes; las desactualizadas se
 * conservan como históricas, se excluyen de los totales y las exportaciones lo declaran.
 */
import { expect, test, type Page } from '@playwright/test'
import { CLAVE_HISTORIAL_SIMULACION, ID, crudo, operarMensualidad, registrarSolicitud, seccion } from './ayudas-demo'

const operacion = (page: Page, mes: string) => page.goto(`/#/deuda/demo/${ID}/operacion-mensual?disposicion=D1&mes=${mes}`)
const doc = (page: Page) => page.locator('article.documento-imprimible')
const MESES = [
  ['2026-02', '80083.33', '$80,083.33', '$0.00'],
  ['2026-03', '64594.00', '$64,594.44', '+ $0.44'],
  ['2026-04', '63292.00', '$63,291.67', '− $0.33'],
] as const

async function tresMeses(page: Page) {
  await page.goto('/#/deuda/demo/nuevo')
  await page.getByRole('button', { name: /Cargar escenario DEMO-CRED-001/ }).click()
  for (const [mes, i, e, d] of MESES) {
    await operacion(page, mes)
    await registrarSolicitud(page, i, '1000000.00')
    await operarMensualidad(page, { intereses: e, dif: d })
  }
  // E2E-C01: reporte inicial completo.
  await page.goto(`/#/deuda/demo/${ID}/reporte`)
  await expect(doc(page)).toContainText('Reporte DEMO vigente completo')
  await expect(doc(page)).toContainText('$207,969.44')
}

/** Corrección retroactiva del monto por la interfaz: quitar D1, volver a agregarla con otro monto y regenerar calendario. */
async function corregirMonto(page: Page, monto: string) {
  await page.goto(`/#/deuda/demo/${ID}`)
  await page.getByRole('button', { name: 'Modificar condiciones' }).click()
  await page.getByRole('button', { name: 'Quitar', exact: true }).click()
  await page.getByLabel('Fecha de disposición').fill('2026-01-26')
  await page.getByLabel('Monto dispuesto (MXN)').fill(monto)
  await page.getByRole('button', { name: 'Agregar disposición' }).click()
  await page.getByRole('button', { name: 'Generar calendario DEMO de D1' }).click()
  await page.getByLabel('Fecha de referencia de la tasa del periodo 1 de D1').fill('2026-01-23')
  await page.getByLabel('Motivo del cambio respecto de v1').fill('Corrección retroactiva DEMO del monto dispuesto')
  await page.getByRole('button', { name: 'Registrar versión contractual v2' }).click()
  await expect(page.getByText('Versión contractual DEMO actualizada').first()).toBeVisible()
}

test('E2E-C02/C03/C04 · monto retroactivo: deja de ser completo, sin cifras obsoletas, histórico consultable', async ({ page }) => {
  await tresMeses(page)
  const antes = await crudo(page, CLAVE_HISTORIAL_SIMULACION)
  await corregirMonto(page, '11000000.00')
  await page.goto(`/#/deuda/demo/${ID}/reporte`)
  const d = doc(page)
  await expect(d).toContainText('Solo diagnóstico')
  await expect(d).not.toContainText('Reporte DEMO vigente completo')
  await expect(page.locator('dl[aria-label="Cobertura del reporte"]')).toContainText('3 de 3')
  await expect(page.locator('dl[aria-label="Cobertura del reporte"]')).toContainText('0 de 3')
  // C03: los totales vigentes no muestran las cifras antiguas (que solo aparecen como históricas).
  const totales = d.locator('section[aria-labelledby="demo-resumen"]')
  await expect(totales).not.toContainText('$207,969.44')
  await expect(totales).toContainText('No disponible')
  await expect(totales).toContainText('último saldo histórico registrado: $9,000,000.00 — escenario desactualizado')
  await expect(d.locator('section[aria-labelledby="demo-mensual"]')).toContainText('Histórico (no suma): intereses $80,083.33')
  await expect(d.locator('section[aria-labelledby="demo-excluidas"]')).toContainText('Revisión desactualizada')
  // Exportación financiera deshabilitada (solo diagnóstico).
  await expect(page.getByRole('button', { name: 'Descargar Excel' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Imprimir / guardar PDF' })).toBeDisabled()
  // C04: la revisión anterior sigue consultable en el historial, sin cambios.
  await d.getByRole('link', { name: 'Revisar periodo' }).first().click()
  await expect(page).toHaveURL(/mes=2026-02/)
  const h = page.locator('section[aria-label="Historial y revisiones"]')
  await h.getByRole('button', { name: 'Ver detalle de v1' }).click()
  await expect(h.getByText('Versión v1 · solo lectura')).toBeVisible()
  await expect(h).toContainText('$80,083.33')
  expect(await crudo(page, CLAVE_HISTORIAL_SIMULACION)).toEqual(antes)
})

test('E2E-C05/C06/C07 · TIIE de marzo corregida: reporte parcial; Excel y PDF parciales sin marzo en los totales', async ({ page }) => {
  await tresMeses(page)
  await page.goto(`/#/deuda/demo/${ID}?seccion=tasas`)
  await page.getByLabel('Fecha de referencia', { exact: true }).fill('2026-02-25')
  await page.getByLabel('TIIE 28 simulada (% anual)').fill('6.90')
  await page.getByLabel('Motivo de la corrección').fill('Corrección DEMO de la TIIE')
  await page.getByRole('button', { name: 'Registrar corrección de la tasa' }).click()
  await page.goto(`/#/deuda/demo/${ID}/reporte`)
  const d = doc(page)
  await expect(d).toContainText('Reporte con revisiones desactualizadas')
  await expect(d.locator('section[aria-labelledby="demo-excluidas"]')).toContainText('D1 · marzo 2026')
  await expect(d.locator('section[aria-labelledby="demo-excluidas"]')).not.toContainText('febrero')
  await expect(d.locator('section[aria-labelledby="demo-resumen"]')).toContainText('$143,375.00')
  // C05: Excel parcial.
  const [x] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar reporte parcial (Excel)' }).click()])
  expect(x.suggestedFilename()).toBe(`simulacion-${ID}-2026-02-a-2026-04-PARCIAL.xlsx`)
  await expect(page.getByRole('status').filter({ hasText: 'Reporte parcial exportado' })).toBeVisible()
  // C06: el documento impreso declara el estado aunque se imprima desde el navegador.
  await page.emulateMedia({ media: 'print' })
  await expect(d).toContainText('Reporte con revisiones desactualizadas')
  await expect(d).not.toContainText('vigente completo')
  const pdf = await page.pdf({ preferCSSPageSize: true, path: test.info().outputPath('reporte-parcial-demo.pdf') })
  expect(pdf.byteLength).toBeGreaterThan(10_000)
})

test('E2E-C08 · sobretasa futura (0.90 desde mayo): febrero–abril siguen vigentes y el reporte completo', async ({ page }) => {
  await tresMeses(page)
  await page.goto(`/#/deuda/demo/${ID}`)
  await page.getByRole('button', { name: 'Modificar condiciones' }).click()
  await page.getByLabel('Sobretasa (puntos porcentuales)').fill('0.90')
  await page.getByLabel('Vigente desde').fill('2026-05-01')
  await page.getByLabel('Motivo o referencia').fill('Convenio DEMO')
  await page.getByRole('button', { name: 'Agregar sobretasa' }).click()
  await page.getByLabel('Motivo del cambio respecto de v1').fill('Sobretasa 0.90 desde mayo')
  await page.getByRole('button', { name: 'Registrar versión contractual v2' }).click()
  await page.goto(`/#/deuda/demo/${ID}/reporte`)
  await expect(doc(page)).toContainText('Reporte DEMO vigente completo')
  await expect(doc(page)).toContainText('$207,969.44')
})

test('E2E-C09 · reconstrucción: revertir, recalcular, guardar v2 y aplicar recupera el reporte completo', async ({ page }) => {
  test.setTimeout(120_000)
  await tresMeses(page)
  await corregirMonto(page, '11000000.00')
  for (const mes of ['2026-04', '2026-03', '2026-02']) {
    await operacion(page, mes)
    const c = seccion(page, 'Continuidad')
    await c.getByText('Revertir esta aplicación (reconstrucción controlada)').click()
    await c.getByLabel('Motivo de la reversión').fill('Reconstrucción tras corrección del monto')
    await c.getByRole('button', { name: 'Revertir aplicación' }).click()
    await expect(c.getByRole('status')).toContainText('Aplicación revertida')
  }
  for (const mes of ['2026-02', '2026-03', '2026-04']) {
    await operacion(page, mes)
    await seccion(page, 'Cálculo y comparación').getByRole('button', { name: 'Calcular intereses y capital' }).click()
    const h = page.locator('section[aria-label="Historial y revisiones"]')
    await h.getByLabel(/Motivo del cambio respecto de v1/).fill('Recalculado tras corrección del monto')
    await h.getByRole('button', { name: 'Guardar versión técnica' }).click()
    await expect(h.getByRole('status').first()).toContainText('v2 guardada')
    await seccion(page, 'Continuidad').getByRole('button', { name: 'Aplicar al escenario DEMO' }).click()
    await expect(seccion(page, 'Continuidad').getByText('Amortización simulada aplicada', { exact: true })).toBeVisible()
  }
  await page.goto(`/#/deuda/demo/${ID}/reporte`)
  await expect(doc(page)).toContainText('Reporte DEMO vigente completo')
  await expect(doc(page).locator('section[aria-labelledby="demo-resumen"]')).not.toContainText('$207,969.44')
  const sim = await crudo(page)
  expect(sim.aplicaciones.map((a: { tipo: string }) => a.tipo)).toEqual(['aplicacion', 'aplicacion', 'aplicacion', 'reversion', 'reversion', 'reversion', 'aplicacion', 'aplicacion', 'aplicacion'])
  expect((await crudo(page, CLAVE_HISTORIAL_SIMULACION)).versiones).toHaveLength(6)
})
