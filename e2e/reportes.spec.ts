/** E2E-16 a E2E-19, E2E-21, E2E-22, E2E-24 y E2E-25: reporte técnico, Excel, aislamiento, navegación y regresión. */
import { expect, test, type Page } from '@playwright/test'
import ExcelJS from 'exceljs'
import { CLAVE_HISTORIAL, PRIMERA, SEGUNDA, guardarVersionDocumental, rutaOperacion, rutaReporte } from './ayudas'

const consolidado = (p: Page) => p.locator('section[aria-labelledby="rep-consolidado"]')
const cifra = (p: Page, etiqueta: string) => consolidado(p).locator('div', { has: p.getByText(etiqueta, { exact: true }) }).last()

/**
 * Fixture E (reporte parcial): Primera con banco y Segunda calculada SIN importe del banco. La interfaz no permite
 * guardar un caso documental sin banco, así que se construye con los módulos de la propia aplicación (motor,
 * snapshot y repositorio) dentro del navegador de prueba.
 */
async function fixtureParcial(p: Page) {
  await p.goto('/#/')
  await p.evaluate(async () => {
    const imp = (r: string) => import(/* @vite-ignore */ `${location.origin}/src/data/operacion/${r}.ts`)
    const [{ CASOS_DOCUMENTALES }, { contextoDocumental }, { calcularIntereses }, { construirSnapshot }, { crearRepositorioHistorial, almacenLocal }] = await Promise.all(
      ['calculo/documental', 'calculo/contexto', 'calculo/motor', 'calculo/snapshot', 'historial/repositorio'].map(imp),
    )
    const repo = crearRepositorioHistorial(almacenLocal())
    for (const caso of CASOS_DOCUMENTALES) {
      const ctx = contextoDocumental(caso, 'bx-120')
      const conBanco = caso.hoja === '120_Primera'
      const r = repo.guardarVersion(
        construirSnapshot({ contexto: ctx, resultado: calcularIntereses(ctx), bancoIntereses: conBanco ? caso.banco.intereses : null, bancoCapital: caso.banco.amortizacion, resultadoArchivo: caso.esperado.interesesEstado }),
      )
      if (r.estado !== 'creada') throw new Error(JSON.stringify(r))
    }
  })
}

test('E2E-16 · reporte completo Banamex 120: cifras, cobertura 2 de 2 y exportación completa', async ({ page }) => {
  await guardarVersionDocumental(page, PRIMERA)
  await guardarVersionDocumental(page, SEGUNDA)
  await page.goto('/#/reportes')
  await page.locator('article[aria-labelledby="tarjeta-operacion-mensual"]').getByRole('link', { name: 'Previsualizar Técnico' }).click()
  await page.getByLabel('Financiamiento documental').selectOption({ label: 'Banamex 120 (archivo del área) · P04-0814128' })
  await page.getByRole('button', { name: 'Junio 2026' }).click()
  await expect(cifra(page, 'Intereses Estado · todas las calculadas')).toContainText('$489,811.71')
  await expect(cifra(page, 'Intereses Estado · disposiciones comparables')).toContainText('$489,811.71')
  await expect(cifra(page, 'Intereses Banco · disposiciones comparables')).toContainText('$489,809.93')
  await expect(cifra(page, 'Diferencia Estado − Banco · disposiciones comparables')).toContainText('+ $1.78')
  await expect(cifra(page, 'Capital solicitado por el banco (sin validación independiente)')).toContainText('$434,750.78')
  await expect(page.getByText('2 de 2 (100 %)')).toBeVisible()
  await expect(page.getByText('Exportación técnica completa')).toBeVisible()
})

test('E2E-17 · reporte parcial: base comparable homogénea (1 de 2) y Estado total (2 de 2)', async ({ page }) => {
  await fixtureParcial(page)
  await page.goto(rutaReporte())
  await expect(cifra(page, 'Intereses Estado · todas las calculadas')).toContainText('$489,811.71')
  await expect(cifra(page, 'Intereses Estado · todas las calculadas')).toContainText('2 de 2')
  await expect(cifra(page, 'Intereses Estado · disposiciones comparables')).toContainText('$482,095.74')
  await expect(cifra(page, 'Intereses Estado · disposiciones comparables')).toContainText('1 de 2')
  await expect(cifra(page, 'Intereses Banco · disposiciones comparables')).toContainText('$482,093.96')
  await expect(cifra(page, 'Diferencia Estado − Banco · disposiciones comparables')).toContainText('+ $1.78')
  await expect(page.getByText('Consolidado parcial', { exact: true })).toBeVisible()
  await expect(page.getByText('Exportación técnica parcial')).toBeVisible()
  await expect(page.getByText('120_Segunda: comparación con el banco no disponible.')).toBeVisible()
})

test('E2E-18 · versión anterior elegida: advertencia, una versión por caso y URL deshacible', async ({ page }) => {
  await guardarVersionDocumental(page, PRIMERA)
  await guardarVersionDocumental(page, PRIMERA, { banco: '482094.00', motivo: 'Corrección controlada.' })
  await guardarVersionDocumental(page, SEGUNDA)
  await page.goto(rutaReporte())
  await expect(cifra(page, 'Intereses Banco · disposiciones comparables')).toContainText('$489,809.97')
  await page.getByLabel('Versión usada').selectOption({ label: 'v1' })
  await expect(page).toHaveURL(/usar=/)
  await expect(cifra(page, 'Intereses Banco · disposiciones comparables')).toContainText('$489,809.93')
  await expect(cifra(page, 'Intereses Estado · todas las calculadas')).toContainText('$489,811.71')
  await expect(page.getByText('elegida; no es la última')).toBeVisible()
  await expect(page.getByText('Exportación técnica parcial')).toBeVisible()
  await page.goBack()
  await expect(cifra(page, 'Intereses Banco · disposiciones comparables')).toContainText('$489,809.97')
})

test('E2E-19 · Excel descargado igual al modelo de pantalla', async ({ page }) => {
  await fixtureParcial(page)
  await page.goto(rutaReporte())
  const [descarga] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar Excel' }).click()])
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(await (await import('node:fs/promises')).readFile((await descarga.path())!))
  expect(wb.worksheets.map((w) => w.name)).toEqual(['Portada', 'Resumen', 'Detalle por disposición', 'Cobertura y pendientes', 'Fuentes y trazabilidad', 'Matriz de conciliación'])
  const resumen: Record<string, unknown> = {}
  wb.getWorksheet('Resumen')!.eachRow((r) => (resumen[String(r.getCell(1).value)] = r.getCell(2).value))
  expect(resumen).toMatchObject({
    'Intereses Estado · todas las calculadas': 489811.71,
    'Intereses Estado · disposiciones comparables': 482095.74,
    'Intereses Banco · disposiciones comparables': 482093.96,
    'Diferencia Estado − Banco · disposiciones comparables': 1.78,
    'Capital solicitado por el banco (sin validación independiente)': 434750.78,
  })
  const det = wb.getWorksheet('Detalle por disposición')!
  let segunda: unknown[] = []
  det.eachRow((r) => {
    if (r.getCell(1).value === '120_Segunda') segunda = [r.getCell(9).value, r.getCell(10).value]
  })
  expect(segunda).toEqual(['No disponible', 'No disponible'])
  expect(wb.getWorksheet('Portada')!.getRow(4).getCell(1).value).toBe('BORRADOR / NO OFICIAL')
})

test('E2E-21 · aislamiento documental/demo: el reporte de bx-120 (operación) no muestra cifras documentales', async ({ page }) => {
  await guardarVersionDocumental(page, PRIMERA)
  await page.goto('/#/reportes/operacion-mensual?naturaleza=operacion&sujeto=bx-120&mes=2026-06')
  await expect(page.getByText('Consolidado no disponible')).toBeVisible()
  await expect(page.locator('section[aria-labelledby="rep-detalle"]')).not.toContainText('$')
  await expect(page.locator('section[aria-labelledby="rep-detalle"]')).toContainText('Única')
  await page.goto(rutaReporte())
  await expect(page.locator('section[aria-labelledby="rep-detalle"]')).not.toContainText('Única')
})

test('E2E-22 · navegación documental segura: detalle en línea, sin enlace al crédito de demostración', async ({ page }) => {
  await guardarVersionDocumental(page, PRIMERA)
  await page.goto(rutaReporte())
  await expect(page.locator('a[href*="/deuda/bx-120"]')).toHaveCount(0)
  const fila = page.locator('section[aria-labelledby="rep-detalle"] tbody tr', { hasText: '120_Primera' })
  await fila.getByText('Ver versión documental').click()
  await expect(fila.getByText(/Huella del comparativo/)).toBeVisible()
  await expect(fila.getByText(/la correspondencia no está confirmada/)).toBeVisible()
  await page.goto('/#/reportes/operacion-mensual?naturaleza=operacion&sujeto=bx-120&mes=2026-06')
  await page.getByRole('link', { name: /Abrir crédito del prototipo/ }).first().click()
  await expect(page).toHaveURL(/#\/deuda\/bx-120\/operacion-mensual\?mes=2026-06/)
  await page.goBack()
  await expect(page).toHaveURL(/reportes\/operacion-mensual/)
})

test('E2E-16b · periodo sin versiones: consultable por mes/año, sin importes y exportación restringida', async ({ page }) => {
  await page.goto('/#/reportes/operacion-mensual?naturaleza=documental&sujeto=banamex-120-p04-0814128')
  await page.getByLabel('Mes', { exact: true }).selectOption('7')
  await page.getByLabel('Año').selectOption('2026')
  await expect(page).toHaveURL(/mes=2026-07/)
  await expect(page.getByText('Exportación restringida')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Descargar Excel' })).toBeDisabled()
  await expect(page.locator('section[aria-labelledby="rep-detalle"]')).toContainText('Sin versión técnica')
  await page.reload()
  await expect(page.getByText('Mes operativo 2026-07')).toBeVisible()
})

test('E2E-24 · regresión de reportes existentes (Formato 01 preliminar, Formato 02, Ejecutivo)', async ({ page }) => {
  await page.goto('/#/reportes')
  // Catálogo visual: el Formato 01 conserva su estado «Preliminar» y enlaza a su vista real.
  await expect(page.locator('article[aria-labelledby="tarjeta-formato-01"]')).toContainText('Preliminar')
  await page.goto('/#/reportes/formato-02')
  await expect(page.getByText('BORRADOR / NO OFICIAL').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Descargar Excel' })).toBeEnabled()
  await page.goto('/#/reportes/formato-01')
  await expect(page.locator('main').getByText(/preliminar/i).first()).toBeVisible()
  await page.goto('/#/reportes/ejecutivo')
  await expect(page.locator('main').getByText(/BORRADOR|Reporte ejecutivo/).first()).toBeVisible()
})

test('E2E-25 · errores de almacenamiento: JSON dañado y cuota excedida sin falsas confirmaciones', async ({ page }) => {
  await page.goto('/#/')
  await page.evaluate((k) => localStorage.setItem(k, '{dañado'), CLAVE_HISTORIAL)
  await page.goto(rutaOperacion(PRIMERA))
  await page.getByRole('button', { name: 'Calcular intereses' }).click()
  await expect(page.getByText('Historial local no disponible').last()).toBeVisible()
  await expect(page.locator('section[aria-label="Historial y revisiones"]').last().getByRole('button', { name: 'Guardar versión técnica' })).toBeDisabled()
  expect(await page.evaluate((k) => localStorage.getItem(k), CLAVE_HISTORIAL)).toBe('{dañado')
  await page.goto(rutaReporte())
  await expect(page.getByText('Exportación restringida')).toBeVisible()
})

test('E2E-25b · cuota excedida al guardar: error específico y nada guardado', async ({ page }) => {
  await page.addInitScript((k) => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (clave: string, valor: string) {
      if (clave === k) throw new DOMException('lleno', 'QuotaExceededError')
      return original.call(this, clave, valor)
    }
  }, CLAVE_HISTORIAL)
  await page.goto(rutaOperacion(PRIMERA))
  await page.getByRole('button', { name: 'Calcular intereses' }).click()
  const h = page.locator('section[aria-label="Historial y revisiones"]').last()
  await h.getByRole('button', { name: 'Guardar versión técnica' }).click()
  await expect(h.getByRole('status').first()).toContainText('El almacenamiento local está lleno: no se guardó.')
  await expect(h.getByText(/guardada en el historial local/)).toHaveCount(0)
  expect(await page.evaluate((k) => localStorage.getItem(k), CLAVE_HISTORIAL)).toBeNull()
})
