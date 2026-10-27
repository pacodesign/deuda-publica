import type { ReporteDef } from '@/types'

import { CATALOGO_REPORTES } from './reportes/catalogo'

/** Reportes con generador en el prototipo (los demás formatos del catálogo están pendientes de definición). */
export const REPORTES: ReporteDef[] = CATALOGO_REPORTES.filter((r) => r.ruta).map(({ id, nombre, formato, periodicidad, descripcion }) => ({
  id,
  nombre,
  formato,
  periodicidad,
  descripcion,
}))

export const FIRMANTES_PREDETERMINADOS = [
  'Titular de la Unidad de Deuda Pública',
  'Director(a) de Administración de la Deuda',
  'Secretario(a) de Finanzas',
]
