/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** '1' habilita el modo de pruebas de usabilidad en un build (ver src/pruebas/habilitado.ts). */
  readonly VITE_MODO_PRUEBAS?: string
  /** JSON {clave: url} de destinos de retorno (Typeform) autorizados; ver src/pruebas/destinos.ts. */
  readonly VITE_PRUEBAS_RETORNOS?: string
}
