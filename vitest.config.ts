import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(viteConfig, defineConfig({
  test: {
    // Las pruebas de extremo a extremo (Playwright) viven en e2e/ y no las ejecuta Vitest.
    exclude: ['**/node_modules/**', '**/dist/**', 'e2e/**'],
    // El paquete usa imports sin extensión; resolverlo como Vite, también en las pruebas de renderizado.
    server: { deps: { inline: ['@material/material-color-utilities'] } },
  },
}))
