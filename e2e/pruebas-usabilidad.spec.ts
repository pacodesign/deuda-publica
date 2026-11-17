/**
 * Modo de pruebas de usabilidad (PU-01 … PU-12): enlaces desde navegador limpio, reproducibilidad,
 * recorridos esperados, estado final verificable, aislamiento entre tareas, reinicio seguro, retorno a
 * Typeform aunque no se cumpla la tarea y exportación de la bitácora.
 *
 * El servidor de pruebas declara el destino autorizado «cuestionario» → https://form.typeform.com/to/PRUEBA
 * (playwright.config.ts); las peticiones a Typeform se interceptan, no salen a internet.
 */
import { expect, test, type Page } from '@playwright/test'
import { historialDocumental } from './ayudas'
import { configurarContrato, crearCreditoPorFormulario, operarMensualidad, registrarSolicitud } from './ayudas-demo'

const TAREAS = ['DP-02', 'DP-03', 'DP-04', 'DP-05', 'DP-06', 'DP-07', 'DP-08', 'DP-09'] as const
const BITACORA = 'deuda-proto:pruebas:bitacora:v1'

/** Abre el enlace de una tarea (como desde Typeform), espera la preparación y comienza. */
async function iniciarTarea(page: Page, tarea: string, pid = 'P90', extra = '') {
  await page.goto(`/#/pruebas/${tarea}?pid=${pid}&retorno=cuestionario${extra}`)
  await expect(page.getByText('Escenario listo.')).toBeVisible()
  await page.getByRole('button', { name: /Comenzar la tarea|Continuar la tarea/ }).click()
  await expect(page.getByRole('complementary', { name: 'Modo de evaluación' })).toBeVisible()
}

type CorridaE2E = { tarea: string; sesion: string; cumplimiento: string; reinicios: number; cierre: string | null; criterios: { id: string; ok: boolean }[]; eventos: { tipo: string }[] }
const bitacora = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as { corridas: CorridaE2E[] } | null, BITACORA)
const corrida = async (page: Page, tarea: string) => (await bitacora(page))!.corridas.filter((c) => c.tarea === tarea).at(-1)!

/** Espera a que la barra registre el cumplimiento automático. */
async function esperarCumplida(page: Page, tarea: string) {
  await expect.poll(async () => (await corrida(page, tarea)).cumplimiento, { timeout: 10_000 }).toBe('cumplida')
}

/** Termina desde la barra y verifica el retorno autorizado a Typeform con campos ocultos. */
async function terminarYVolver(page: Page, tarea: string, resultado: 'cumplida' | 'no-cumplida', pid = 'P90') {
  await page.route('https://form.typeform.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<title>Typeform (simulado)</title><p>Cuestionario</p>' }))
  await page.getByRole('button', { name: 'Terminar y volver al cuestionario' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Terminar y volver', exact: true }).click()
  await expect(page).toHaveURL(/^https:\/\/form\.typeform\.com\/to\/PRUEBA#/)
  const campos = new URLSearchParams(new URL(page.url()).hash.slice(1))
  expect(campos.get('pid')).toBe(pid)
  expect(campos.get('tarea')).toBe(tarea)
  expect(campos.get('resultado')).toBe(resultado)
  expect(Number(campos.get('duracion_s'))).toBeGreaterThanOrEqual(0)
}

/** Volcado de las claves de un espacio, sin marcas de tiempo (para comparar reproducibilidad). */
const volcadoEspacio = (page: Page, pid: string, tarea: string) =>
  page.evaluate(
    ([p, t]) => {
      const prefijo = `deuda-proto:pruebas:esp:${p}:${t}|`
      const sinTiempos = (v: string) => v.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, 'T').replace(/"corrida":"[^"]+"/g, '"corrida":"C"')
      return Object.fromEntries(
        Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
          .filter((k) => k.startsWith(prefijo))
          .sort()
          .map((k) => [k.slice(prefijo.length), sinTiempos(localStorage.getItem(k)!)]),
      )
    },
    [pid, tarea] as const,
  )

test('PU-01 · cada enlace funciona desde un navegador limpio y abre su pantalla de inicio', async ({ browser }) => {
  for (const tarea of TAREAS) {
    const ctx = await browser.newContext()
    const page = await ctx.newPage()
    await iniciarTarea(page, tarea, 'P01')
    expect(page.url()).not.toContain('/pruebas/')
    // Recargar a mitad de la tarea no pierde el escenario ni la barra.
    await page.reload()
    await expect(page.getByRole('complementary', { name: 'Modo de evaluación' })).toBeVisible()
    await ctx.close()
  }
})

test('PU-02 · datos iniciales reproducibles (DP-09 en dos navegadores limpios) y sin tocar las claves reales', async ({ browser }) => {
  const volcados = []
  for (let i = 0; i < 2; i++) {
    const ctx = await browser.newContext()
    const page = await ctx.newPage()
    await iniciarTarea(page, 'DP-09', 'P02')
    volcados.push(await volcadoEspacio(page, 'P02', 'DP-09'))
    const reales = await page.evaluate(() => ['deuda-proto:simulacion:v1', 'deuda-proto:simulacion-historial:v1', 'deuda-proto:historial-tecnico:v1'].map((k) => localStorage.getItem(k)))
    expect(reales).toEqual([null, null, null])
    await ctx.close()
  }
  expect(Object.keys(volcados[0])).toContain('deuda-proto:simulacion:v1')
  expect(volcados[0]).toEqual(volcados[1])
})

test('PU-03 · DP-02 por el recorrido esperado (Créditos → Banamex 120 → Cálculo mensual → junio · Primera)', async ({ page }) => {
  await iniciarTarea(page, 'DP-02')
  await page.goto('/#/deuda?banco=Banamex&vista=creditos')
  await page.getByRole('button', { name: 'Banamex BX 120' }).first().click()
  await page.getByRole('link', { name: 'Cálculo mensual' }).click()
  await expect((await corrida(page, 'DP-02')).cumplimiento).toBe('pendiente')
  await page.getByLabel('Mes').selectOption('6')
  await page.getByLabel('Año').selectOption('2026')
  await page.getByRole('button', { name: 'Primera', exact: true }).click()
  await esperarCumplida(page, 'DP-02')
  await terminarYVolver(page, 'DP-02', 'cumplida')
})

test('PU-04 · DP-03 calcular y comparar; DP-04 guardar versión y observar', async ({ page }) => {
  await iniciarTarea(page, 'DP-03')
  await page.getByRole('button', { name: 'Calcular intereses', exact: true }).last().click()
  await esperarCumplida(page, 'DP-03')
  await terminarYVolver(page, 'DP-03', 'cumplida')

  await iniciarTarea(page, 'DP-04')
  await page.getByRole('button', { name: 'Calcular intereses', exact: true }).last().click()
  const h = historialDocumental(page)
  await h.getByRole('button', { name: 'Guardar versión técnica' }).click()
  await expect(h.getByRole('status').first()).toContainText('guardada en el historial local')
  expect((await corrida(page, 'DP-04')).cumplimiento).toBe('pendiente')
  await h.getByRole('button', { name: 'Ver detalle de v1' }).click()
  await h.getByRole('textbox', { name: /^Descripción\s*\*?$/ }).fill('Diferencia de +1.78 por revisar con el banco (prueba).')
  await h.getByRole('button', { name: 'Registrar observación' }).click()
  await expect(h.getByText('Observación registrada en el historial local.')).toBeVisible()
  await esperarCumplida(page, 'DP-04')
  await terminarYVolver(page, 'DP-04', 'cumplida')
})

test('PU-05 · DP-05 nueva versión con motivo conserva v1; DP-06 reporte con cobertura 2 de 2', async ({ page }) => {
  await iniciarTarea(page, 'DP-05')
  const h = historialDocumental(page)
  await expect(h.locator('table tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'Calcular intereses', exact: true }).last().click()
  await page.getByLabel('Intereses del banco para esta revisión (opcional)').fill('482095.74')
  await h.getByLabel(/Motivo del cambio respecto de v1/).fill('Corrección del aviso del banco (ejercicio de prueba)')
  await h.getByRole('button', { name: 'Guardar versión técnica' }).click()
  await expect(h.locator('table tbody tr')).toHaveCount(2)
  await esperarCumplida(page, 'DP-05')
  await terminarYVolver(page, 'DP-05', 'cumplida')

  await iniciarTarea(page, 'DP-06')
  await page.locator('article[aria-labelledby="tarjeta-operacion-mensual"]').getByRole('link', { name: 'Previsualizar Técnico' }).click()
  await page.getByLabel('Financiamiento documental').selectOption({ label: 'Banamex 120 (archivo del área) · P04-0814128' })
  await page.getByRole('button', { name: 'Junio 2026' }).click()
  await expect(page.getByText('2 de 2 (100 %)')).toBeVisible()
  await esperarCumplida(page, 'DP-06')
  await terminarYVolver(page, 'DP-06', 'cumplida')
})

test('PU-06 · DP-07 asistente de alta DEMO completo', async ({ page }) => {
  test.setTimeout(90_000)
  await iniciarTarea(page, 'DP-07')
  await crearCreditoPorFormulario(page)
  await configurarContrato(page)
  await esperarCumplida(page, 'DP-07')
  await terminarYVolver(page, 'DP-07', 'cumplida')
})

test('PU-07 · DP-08 mensualidad DEMO: solicitud, cálculo, comparación, revisión y aplicación', async ({ page }) => {
  await iniciarTarea(page, 'DP-08')
  await registrarSolicitud(page, '80083.33', '1000000.00')
  await operarMensualidad(page, { intereses: '$80,083.33', dif: '$0.00' })
  await esperarCumplida(page, 'DP-08')
  await terminarYVolver(page, 'DP-08', 'cumplida')
})

test('PU-08 · DP-09 reporte DEMO con excepciones y revisiones desactualizadas', async ({ page }) => {
  await iniciarTarea(page, 'DP-09')
  await expect(page.getByText(/desactualizad/i).first()).toBeVisible()
  await esperarCumplida(page, 'DP-09')
  await terminarYVolver(page, 'DP-09', 'cumplida')
})

test('PU-09 · una tarea no contamina otra (mismo navegador y participante)', async ({ page }) => {
  await iniciarTarea(page, 'DP-04', 'P09')
  await page.getByRole('button', { name: 'Calcular intereses', exact: true }).last().click()
  await historialDocumental(page).getByRole('button', { name: 'Guardar versión técnica' }).click()
  await expect(historialDocumental(page).locator('table tbody tr')).toHaveCount(1)
  // DP-03 en otra pestaña del mismo navegador: su escenario arranca sin la versión guardada en DP-04.
  const otra = await page.context().newPage()
  await iniciarTarea(otra, 'DP-03', 'P09')
  await expect(historialDocumental(otra).locator('table tbody tr')).toHaveCount(0)
  // Y DP-04 sigue con su versión.
  await page.reload()
  await expect(historialDocumental(page).locator('table tbody tr')).toHaveCount(1)
})

test('PU-10 · el reinicio restaura el escenario y no borra información ajena', async ({ page }) => {
  // Datos ajenos: historial real del navegador y el espacio de otra tarea.
  await page.goto('/#/')
  await page.evaluate(() => {
    localStorage.setItem('deuda-proto:historial-tecnico:v1', 'DATO-REAL-INTACTO')
    localStorage.setItem('deuda-proto:pruebas:esp:P10:DP-03|otra', 'OTRA-TAREA')
  })
  await iniciarTarea(page, 'DP-05', 'P10')
  await page.getByRole('button', { name: 'Calcular intereses', exact: true }).last().click()
  await page.getByLabel('Intereses del banco para esta revisión (opcional)').fill('482095.74')
  const h = historialDocumental(page)
  await h.getByLabel(/Motivo del cambio respecto de v1/).fill('Corrección de prueba')
  await h.getByRole('button', { name: 'Guardar versión técnica' }).click()
  await expect(h.locator('table tbody tr')).toHaveCount(2)
  await page.getByRole('button', { name: 'Reiniciar' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Reiniciar' }).click()
  await expect(page).toHaveURL(/operacion-mensual/)
  await expect(historialDocumental(page).locator('table tbody tr')).toHaveCount(1)
  const ajenos = await page.evaluate(() => [localStorage.getItem('deuda-proto:historial-tecnico:v1'), localStorage.getItem('deuda-proto:pruebas:esp:P10:DP-03|otra')])
  expect(ajenos).toEqual(['DATO-REAL-INTACTO', 'OTRA-TAREA'])
  const c = await corrida(page, 'DP-05')
  expect(c.reinicios).toBe(1)
  expect(c.eventos.map((e) => e.tipo)).toContain('reinicio')
})

test('PU-11 · el retorno a Typeform funciona aunque la tarea no se complete', async ({ page }) => {
  await iniciarTarea(page, 'DP-08', 'P11')
  await terminarYVolver(page, 'DP-08', 'no-cumplida', 'P11')
  await page.goto('http://localhost:4173/#/pruebas')
  const c = await corrida(page, 'DP-08')
  expect(c.cumplimiento).toBe('no-cumplida')
  expect(c.cierre).toBe('retorno-cuestionario')
  // La pestaña ya no está en modo de evaluación: la app vuelve a sus claves reales.
  await page.goto('http://localhost:4173/#/')
  await expect(page.getByRole('complementary', { name: 'Modo de evaluación' })).toHaveCount(0)
})

test('PU-12 · la bitácora se exporta (JSON y CSV) sin datos capturados', async ({ page }) => {
  await iniciarTarea(page, 'DP-03', 'P12')
  await page.getByRole('button', { name: 'Calcular intereses', exact: true }).last().click()
  await esperarCumplida(page, 'DP-03')
  await terminarYVolver(page, 'DP-03', 'cumplida', 'P12')
  await page.goto('http://localhost:4173/#/pruebas')
  await expect(page.getByRole('heading', { name: 'Panel del facilitador' })).toBeVisible()
  const [json] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar JSON' }).click()])
  const datos = JSON.parse(await (await json.createReadStream()).toArray().then((b) => Buffer.concat(b).toString('utf8')))
  expect(datos.formato).toBe('bitacora-pruebas-usabilidad')
  const c = datos.corridas.find((x: CorridaE2E) => x.tarea === 'DP-03' && x.sesion === 'P12')
  expect(c.cumplimiento).toBe('cumplida')
  expect(c.eventos.map((e: { tipo: string }) => e.tipo)).toEqual(expect.arrayContaining(['tarea-iniciada', 'calculo-ejecutado', 'cumplimiento-automatico', 'tarea-terminada']))
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar CSV' }).click()])
  const texto = await (await csv.createReadStream()).toArray().then((b) => Buffer.concat(b).toString('utf8'))
  expect(texto.split('\n')[0]).toContain('sesion,tarea,corrida')
  expect(texto).toContain('P12,DP-03')
})
