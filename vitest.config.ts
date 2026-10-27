import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default mergeConfig(viteConfig, defineConfig({
  test: {
    // El paquete usa imports sin extensión; resolverlo como Vite, también en las pruebas de renderizado.
    server: { deps: { inline: ['@material/material-color-utilities'] } },
  },
}))
