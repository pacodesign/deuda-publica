/** Alta guiada (stepper en acordeón): validación por etapa, resumen de etapas completadas, edición y reanudación. */
import { expect, test } from '@playwright/test'
import { ID, continuar } from './ayudas-demo'

test('Alta guiada: valida cada etapa, muestra el avance, permite volver a editar y se reanuda tras recargar', async ({ page }) => {
  await page.goto('/#/deuda/demo/nuevo')
  const avance = page.getByRole('progressbar', { name: 'Avance del alta' })
  await expect(page.getByText('Paso 1 de 7 · Identificación')).toBeVisible()
  await expect(avance).toHaveAttribute('aria-valuenow', '0')
  // Las etapas futuras están bloqueadas.
  await expect(page.getByRole('button', { name: /Revisión y confirmación/ })).toBeDisabled()
  // Sin datos no avanza.
  await page.getByLabel('Nombre del financiamiento').fill('')
  await continuar(page)
  await expect(page.getByRole('status').filter({ hasText: 'Revisa los campos marcados.' })).toBeVisible()
  await expect(page.getByText('Paso 1 de 7 · Identificación')).toBeVisible()
  await page.getByLabel('Nombre del financiamiento').fill('Crédito hipotético de prueba')
  await page.getByLabel('Acreedor').fill('Banco Ejemplo')
  await continuar(page)
  await expect(page.getByText('Paso 2 de 7 · Términos del contrato')).toBeVisible()
  await expect(avance).toHaveAttribute('aria-valuenow', '1')
  // La etapa completada muestra su resumen y se puede volver a editar.
  const identificacion = page.getByRole('button', { name: /Identificación.*Crédito hipotético de prueba · Banco Ejemplo/ })
  await expect(identificacion).toBeVisible()
  await identificacion.click()
  await expect(page.getByText('Paso 1 de 7 · Identificación')).toBeVisible()
  await expect(page.getByLabel('Acreedor')).toHaveValue('Banco Ejemplo')
  await continuar(page)
  // Reanudación: lo capturado se conserva al recargar.
  await page.getByLabel('Monto contratado (MXN)').fill('5000000.00')
  await page.reload()
  await expect(page.getByText('Paso 2 de 7 · Términos del contrato')).toBeVisible()
  await expect(page.getByLabel('Monto contratado (MXN)')).toHaveValue('5000000.00')
  await expect(page.getByLabel('Identificador local')).toHaveCount(0)
  expect(ID).toBe('DEMO-CRED-001')
})

test('Los créditos del alta guiada son temporales: se operan pero no aparecen en la tabla; «Eliminar» quita un crédito DEMO', async ({ page }) => {
  await page.goto('/#/deuda/demo/nuevo')
  const rellenar = () => page.getByRole('button', { name: /^(Rellenar con datos demo|Registrar TIIE demo faltantes)$/ }).first().click()
  await rellenar()
  await continuar(page)
  await rellenar()
  await continuar(page)
  await rellenar()
  await continuar(page, 'Crear crédito y continuar')
  await rellenar()
  await continuar(page)
  await continuar(page)
  await continuar(page, 'Continuar sin documentos')
  await page.getByRole('button', { name: 'Confirmar contrato DEMO v1' }).click()
  await expect(page.getByText('crédito temporal de práctica')).toBeVisible()
  // Se puede operar…
  await page.getByRole('link', { name: 'Ir a operación mensual' }).click()
  await expect(page).toHaveURL(new RegExp(`#/deuda/demo/${ID}/operacion-mensual`))
  // …pero no se agrega a la tabla de créditos DEMO.
  await page.goto('/#/deuda?vista=creditos')
  await expect(page.locator('#creditos-demo')).toContainText('Aún no hay créditos DEMO')
  // Un escenario cargado sí se lista y se puede eliminar.
  await page.goto('/#/deuda/demo/nuevo')
  await page.getByRole('button', { name: /Cargar escenario DEMO-CRED-002/ }).click()
  await page.goto('/#/deuda?vista=creditos')
  const tabla = page.locator('#creditos-demo')
  await expect(tabla.locator('li')).toHaveCount(1)
  await tabla.getByRole('button', { name: /^Eliminar / }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(tabla).toContainText('Aún no hay créditos DEMO')
})
