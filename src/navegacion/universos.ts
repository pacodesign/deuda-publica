/**
 * Universos de deuda que maneja el prototipo. Cada vista declara a cuál pertenece (navegacion/mapa.ts)
 * para que nadie lea la deuda estatal como un consolidado estatal + municipal.
 * Textos descriptivos: no son cifras ni definen reglas de cálculo nuevas.
 */
export type Universo = 'estatal' | 'entidad-shcp' | 'municipal' | 'ninguno'

export interface DefUniverso {
  etiqueta: string
  icono: string
  tono: 'primary' | 'info' | 'warning' | 'neutral'
  /** Qué incluye. */
  alcance: string
  /** Qué NO incluye (para evitar sumarlo con otros universos). */
  excluye: string
}

export const UNIVERSOS: Record<Exclude<Universo, 'ninguno'>, DefUniverso> = {
  estatal: {
    etiqueta: 'Deuda estatal · Poder Ejecutivo',
    icono: 'account_balance',
    tono: 'primary',
    alcance:
      'Créditos del Poder Ejecutivo del Estado de Campeche con banca comercial y de desarrollo (incluye bonos cupón cero, que el Formato 02 presenta aparte). Datos de demostración.',
    excluye: 'No incluye deuda de los municipios, de entidades paraestatales ni deuda indirecta: no es un consolidado estatal + municipal.',
  },
  'entidad-shcp': {
    etiqueta: 'Entidad federativa · definición SHCP',
    icono: 'verified',
    tono: 'info',
    alcance: 'Indicadores que SHCP publica para la entidad federativa (Sistema de Alertas). Datos oficiales.',
    excluye: 'Su alcance lo define SHCP y puede no coincidir con los créditos del Poder Ejecutivo del prototipo; no se mezcla con ellos.',
  },
  municipal: {
    etiqueta: 'Municipios · flujo conceptual simulado',
    icono: 'location_city',
    tono: 'warning',
    alcance: 'Propuesta de captura y revisión de la deuda de los ayuntamientos. Lo capturado se guarda solo en este navegador.',
    excluye: 'No se suma a la deuda estatal ni aparece en Inicio; en el Formato 02 se muestra como apartado separado que no entra al consolidado.',
  },
}
