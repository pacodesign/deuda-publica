/**
 * Pruebas de extremo a extremo (IT06). Levantan su propio servidor de Vite en el puerto 4173 (no reutilizan el
 * de desarrollo) y cada prueba corre en un contexto de navegador nuevo: localStorage y sessionStorage vacíos,
 * sin depender de datos de una sesión manual. Chromium únicamente.
 */
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } }],
  webServer: {
    command: 'npx vite --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
    timeout: 60_000,
    // Destino de retorno autorizado para las pruebas del modo de usabilidad (Typeform interceptado en la prueba).
    env: { VITE_PRUEBAS_RETORNOS: '{"cuestionario":"https://form.typeform.com/to/PRUEBA"}' },
  },
})
