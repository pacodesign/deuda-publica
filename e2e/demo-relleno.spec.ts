/** Alta completa de un crédito DEMO usando solo los botones «Rellenar con datos demo». */
import { expect, test } from '@playwright/test'
import { ID, continuar, operarMensualidad, registrarSolicitud, seccion } from './ayudas-demo'

test('Rellenar con datos demo: alta guiada en 7 etapas sin teclear; el motor reproduce febrero', async ({ page }) => {
  await page.goto('/#/deuda/demo/nuevo')
  const rellenar = () => page.getByRole('button', { name: /^(Rellenar con datos demo|Registrar TIIE demo faltantes)$/ }).first().click()
  await expect(page.getByText('Paso 1 de 7 · Identificación')).toBeVisible()
  await rellenar()
  await expect(page.getByLabel('Identificador local')).toHaveValue(ID)
  await continuar(page)
  await rellenar()
  await expect(page.getByLabel('Monto contratado (MXN)')).toHaveValue('12000000.00')
  await continuar(page)
  await rellenar()
  await continuar(page, 'Crear crédito y continuar')
  await expect(page).toHaveURL(new RegExp(`credito=${ID}.*paso=4`))
  await rellenar()
  await expect(page.getByLabel('Fecha de referencia de la tasa del periodo 1 de D1')).toHaveValue('2026-01-23')
  await continuar(page)
  await rellenar()
  await expect(page.getByRole('status').filter({ hasText: 'TIIE simulada(s) registradas' }).first()).toBeVisible()
  await continuar(page)
  await continuar(page, 'Continuar sin documentos')
  await expect(page.getByText('Configuración completa: se puede confirmar como versión contractual DEMO.')).toBeVisible()
  await page.getByRole('button', { name: 'Confirmar contrato DEMO v1' }).click()
  await expect(page.getByText('Contrato DEMO configurado').first()).toBeVisible()
  // Las etapas completadas siguen visibles con su resumen.
  await expect(page.getByRole('button', { name: /Tasas de referencia.*12 de 12 fechas/ })).toBeVisible()
  await page.goto(`/#/deuda/demo/${ID}/operacion-mensual?disposicion=D1&mes=2026-02`)
  await registrarSolicitud(page, '80083.33', '1000000.00')
  await operarMensualidad(page, { intereses: '$80,083.33', dif: '$0.00' })
  await expect(seccion(page, 'Continuidad')).toContainText('Amortización simulada aplicada')
})
