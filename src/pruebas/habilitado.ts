/**
 * Control explícito del modo de pruebas de usabilidad. Solo existe en desarrollo (npm run dev, Vitest,
 * Playwright) o en un build hecho a propósito con VITE_MODO_PRUEBAS=1. En el build normal de producción
 * la constante es `false` y Vite elimina las rutas, la barra y el seguimiento del paquete.
 */
export const MODO_PRUEBAS: boolean = import.meta.env.DEV || import.meta.env.VITE_MODO_PRUEBAS === '1'
