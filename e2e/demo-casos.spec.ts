/**
 * IT07 · E2E-21 a E2E-30: correcciones, cambio de sobretasa, aislamiento, bloqueos y almacenamiento dañado.
 * La preparación usa el botón «Cargar escenario» (solo datos de entrada); toda la operación es por la UI.
 */
import { expect, test, type Page } from '@playwright/test'
import { PRIMERA, rutaOperacion } from './ayudas'
import { CLAVE_HISTORIAL_SIMULACION, CLAVE_SIMULACION, ID, crearCreditoPorFormulario, crudo, operarMensualidad, registrarSolicitud, seccion } from './ayudas-demo'

async function cargarEscenario(page: Page, cual: '001' | '002') {
  await page.goto('/#/deuda/demo/nuevo')
  await page.getByRole('button', { name: new RegExp(`Cargar escenario DEMO-CRED-${cual}`) }).click()
  await expect(page).toHaveURL(new RegExp(`#/deuda/demo/DEMO-CRED-${cual}`))
}

const operacion = (page: Page, mes: string, disp = 'D1', id = ID) => page.goto(`/#/deuda/demo/${id}/operacion-mensual?disposicion=${disp}&mes=${mes}`)

async function tresMeses(page: Page) {
  await cargarEscenario(page, '001')
  for (const [mes, i, cap, esperado, dif] of [
    ['2026-02', '80083.33', '1000000.00', '$80,083.33', '$0.00'],
    ['2026-03', '64594.00', '1000000.00', '$64,594.44', '+ $0.44'],
    ['2026-04', '63292.00', '1000000.00', '$63,291.67', '− $0.33'],
  ]) {
    await operacion(page, mes)
    await registrarSolicitud(page, i, cap)
    await operarMensualidad(page, { intereses: esperado, dif })
  }
}

test('E2E-21 · modificar la solicitud bancaria genera v2 con motivo; v1 se conserva', async ({ page }) => {
  await tresMeses(page)
  await operacion(page, '2026-03')
  await registrarSolicitud(page, '64594.44', '1000000.00', 'Aclaración DEMO del banco')
  await expect(seccion(page, 'Solicitud bancaria')).toContainText('Versión 2')
  await operarMensualidad(page, { intereses: '$64,594.44', dif: '$0.00' }, { aplicar: false, motivo: 'Solicitud corregida por el banco (DEMO)' })
  const h = page.locator('section[aria-label="Historial y revisiones"]')
  await expect(h.locator('table tbody tr')).toHaveCount(2)
  await expect(h.locator('table tbody tr').last()).toContainText('+ $0.44')
  // La aplicación ya hecha no se duplica.
  await expect(seccion(page, 'Continuidad').getByText('Amortización simulada aplicada', { exact: true })).toBeVisible()
  const sim = await crudo(page)
  expect(sim.solicitudes.filter((s: { periodo: string }) => s.periodo === '2026-03').map((s: { version: number }) => s.version)).toEqual([1, 2])
})

test('E2E-22/23 · sobretasa 0.90 desde mayo: v2 del contrato; feb–abr intactos; mayo bloqueado o con 0.90 según la política', async ({ page }) => {
  await tresMeses(page)
  const antes = (await crudo(page, CLAVE_HISTORIAL_SIMULACION)).versiones
  await page.goto(`/#/deuda/demo/${ID}`)
  await page.getByRole('button', { name: 'Modificar condiciones' }).click()
  await page.getByLabel('Sobretasa (puntos porcentuales)').fill('0.90')
  await page.getByLabel('Vigente desde').fill('2026-05-01')
  await page.getByLabel('Motivo o referencia').fill('Convenio modificatorio DEMO')
  await page.getByRole('button', { name: 'Agregar sobretasa' }).click()
  // Vista previa del impacto: mayo en adelante; febrero–abril no.
  const impacto = page.getByText('Periodos que requieren recálculo si se registra esta versión').locator('..')
  await expect(impacto).toContainText('mayo 2026')
  await expect(impacto).not.toContainText('abril 2026')
  await page.getByLabel('Motivo del cambio respecto de v1').fill('Convenio DEMO: sobretasa 0.90 desde el 1 de mayo de 2026')
  await page.getByRole('button', { name: 'Registrar versión contractual v2' }).click()
  await expect(page.getByText('Versión contractual DEMO actualizada').first()).toBeVisible()
  await expect(page.locator('table:has(caption:text("Versiones contractuales"))')).toContainText('v2 (vigente)')
  // Abril sigue con 0.75 y la revisión guardada no queda desactualizada.
  await operacion(page, '2026-04')
  await expect(seccion(page, 'Condiciones aplicables')).toContainText('0.75 pp')
  // Mayo cruza el cambio: bloqueado con la política por omisión, con mensaje y acción.
  await operacion(page, '2026-05')
  await expect(page.getByText(/cruza el cambio de sobretasa vigente desde el 1 de mayo de 2026/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Revisar sobretasas y política de vigencia' })).toBeVisible()
  // E2E-23: snapshots anteriores idénticos (sin versiones nuevas ni cambios).
  expect((await crudo(page, CLAVE_HISTORIAL_SIMULACION)).versiones).toEqual(antes)
  await page.goto(`/#/deuda/demo/${ID}/reporte?desde=2026-02&hasta=2026-04`)
  await expect(page.locator('article.documento-imprimible')).toContainText('$207,969.44')
  await expect(page.locator('article.documento-imprimible')).not.toContainText('Revisión desactualizada')
})

test('E2E-24/25 · segundo crédito DEMO con dos disposiciones: independiente del primero', async ({ page }) => {
  await cargarEscenario(page, '001')
  await cargarEscenario(page, '002')
  await operacion(page, '2026-03', 'D2', 'DEMO-CRED-002')
  const cond = seccion(page, 'Condiciones aplicables')
  await expect(cond).toContainText('$5,000,000.00')
  await expect(cond).toContainText('10 de febrero de 2026 – 9 de marzo de 2026')
  await registrarSolicitud(page, '30333.33', '416666.66')
  await operarMensualidad(page, { intereses: '$30,333.33', dif: '$0.00' })
  // El crédito 001 sigue sin solicitudes ni aplicaciones.
  const sim = await crudo(page)
  expect(sim.solicitudes.every((s: { creditoId: string }) => s.creditoId === 'DEMO-CRED-002')).toBe(true)
  await operacion(page, '2026-02')
  await expect(seccion(page, 'Solicitud bancaria')).toContainText('Solicitud no capturada')
  await page.goto('/#/deuda?vista=creditos')
  await expect(page.locator('#creditos-demo li')).toHaveCount(2)
})

test('E2E-26 · aislamiento documental/demo: Banamex 120 y bx-120 no cambian; los DEMO no entran al reporte técnico', async ({ page }) => {
  await tresMeses(page)
  await page.goto(rutaOperacion(PRIMERA))
  await page.getByRole('button', { name: 'Calcular intereses' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Intereses ordinarios calculados' })).toContainText('$482,095.74')
  await page.goto('/#/reportes/operacion-mensual?mes=2026-02')
  await expect(page.locator('main')).not.toContainText('DEMO-CRED-001')
  await expect(page.locator('main')).not.toContainText('80,083.33')
  // El explorador no suma los DEMO a la deuda.
  await page.goto('/#/deuda?vista=creditos&q=DEMO')
  await expect(page.getByText(/^0 de \d+ créditos/)).toBeVisible()
})

test('E2E-27 · sin TIIE: el cálculo se bloquea con el mensaje y la acción «Configurar TIIE»', async ({ page }) => {
  await crearCreditoPorFormulario(page)
  await page.getByLabel('Sobretasa (puntos porcentuales)').fill('0.75')
  await page.getByLabel('Vigente desde').fill('2026-01-15')
  await page.getByLabel('Motivo o referencia').fill('Contrato DEMO')
  await page.getByRole('button', { name: 'Agregar sobretasa' }).click()
  await page.getByLabel('Fecha de disposición').fill('2026-01-26')
  await page.getByLabel('Monto dispuesto (MXN)').fill('12000000.00')
  await page.getByRole('button', { name: 'Agregar disposición' }).click()
  await page.getByRole('button', { name: 'Generar calendario DEMO de D1' }).click()
  await page.getByRole('button', { name: 'Confirmar contrato DEMO v1' }).click()
  await operacion(page, '2026-03')
  await expect(page.getByText('No es posible calcular marzo 2026: falta la TIIE simulada correspondiente a la fecha de referencia 25 de febrero de 2026.')).toBeVisible()
  await page.getByRole('link', { name: 'Configurar TIIE' }).click()
  await expect(page).toHaveURL(/seccion=tasas/)
  // Sin la aplicación de febrero, marzo tampoco tiene saldo.
  await operacion(page, '2026-03')
  await expect(page.getByRole('alert').getByText(/falta aplicar la amortización simulada de febrero 2026/)).toBeVisible()
})

test('E2E-28 · sin calendario: no se confirma el contrato y la operación lo explica', async ({ page }) => {
  await crearCreditoPorFormulario(page)
  await page.getByLabel('Fecha de disposición').fill('2026-01-26')
  await page.getByLabel('Monto dispuesto (MXN)').fill('12000000.00')
  await page.getByRole('button', { name: 'Agregar disposición' }).click()
  await expect(page.getByText('Disposición D1: falta generar el calendario DEMO.')).toBeVisible()
  await page.getByRole('button', { name: 'Confirmar contrato DEMO v1' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'La configuración está incompleta' })).toBeVisible()
  await operacion(page, '2026-02')
  await expect(page.getByText('El crédito DEMO no tiene un contrato configurado.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Configurar condiciones' })).toBeVisible()
})

test('E2E-29/30 · almacenamiento dañado: solo lectura, sin sobrescribir; recarga conserva datos', async ({ page }) => {
  await cargarEscenario(page, '001')
  await page.reload()
  await expect(page.getByText('Contrato DEMO configurado').first()).toBeVisible()
  await page.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k)!)
    d.contratos[0].procedencia.reglaIntereses = 99
    localStorage.setItem(k, JSON.stringify(d))
  }, CLAVE_SIMULACION)
  const danado = await page.evaluate((k) => localStorage.getItem(k), CLAVE_SIMULACION)
  await page.reload()
  await expect(page.getByText('Registros locales no verificados')).toBeVisible()
  await operacion(page, '2026-02')
  await expect(page.getByText('El crédito DEMO no tiene un contrato configurado.')).toBeVisible()
  expect(await page.evaluate((k) => localStorage.getItem(k), CLAVE_SIMULACION)).toBe(danado)
  // JSON ilegible: todo en solo lectura.
  await page.evaluate((k) => localStorage.setItem(k, '{roto'), CLAVE_SIMULACION)
  await page.goto('/#/deuda/demo/nuevo')
  await expect(page.getByText('Simulación en solo lectura')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Crear crédito DEMO' })).toBeDisabled()
  expect(await page.evaluate((k) => localStorage.getItem(k), CLAVE_SIMULACION)).toBe('{roto')
})
