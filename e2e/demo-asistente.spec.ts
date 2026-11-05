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
