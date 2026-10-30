/**
 * Correspondencia entre las disposiciones registradas en el archivo fuente (hojas del Excel) y las de
 * los datos del prototipo. Solo una correspondencia validada explícitamente cuenta como identificada:
 * que coincidan los nombres no basta. Nada se fusiona, suma ni renombra.
 */

export type EstadoCorrespondencia = 'identificada' | 'solo-archivo' | 'solo-prototipo' | 'pendiente-validacion'

export const ETIQUETA_CORRESPONDENCIA: Record<EstadoCorrespondencia, string> = {
  identificada: 'Correspondencia identificada',
  'solo-archivo': 'Solo en archivo fuente',
  'solo-prototipo': 'Solo en datos de demostración',
  'pendiente-validacion': 'Coincide por nombre · pendiente de validación',
}

/** Correspondencia confirmada por el área (quién, cuándo y con qué documento). */
export interface CorrespondenciaValidada {
  creditoId: string
  hoja: string
  disposicionId: string
  validadaPor: string
  fecha: string
  documento: string
}

/** Ninguna correspondencia ha sido validada todavía. Se llenará con Geovanni; no se guardan supuestos. */
export const CORRESPONDENCIAS_VALIDADAS: CorrespondenciaValidada[] = []

/** Discrepancias conocidas que requieren validación antes de usar los registros para cálculos. */
export const CORRESPONDENCIAS_PENDIENTES: { creditoId: string; referencias: string[]; nota: string }[] = [
  {
    creditoId: 'bx-120',
    referencias: ['Primera', 'Segunda', 'Única'],
    nota: 'El archivo fuente registra Primera y Segunda; los datos del prototipo tienen Única. No se sabe si Única corresponde a alguna de ellas, a ambas o a ninguna.',
  },
]

export function estadoCorrespondencia(
  creditoId: string,
  fila: { numero: string; enArchivo: boolean; disposicionId: string | null },
): EstadoCorrespondencia {
  const validada = CORRESPONDENCIAS_VALIDADAS.some((c) => c.creditoId === creditoId && c.hoja === fila.numero && c.disposicionId === fila.disposicionId)
  if (validada) return 'identificada'
  if (fila.enArchivo && fila.disposicionId) return 'pendiente-validacion'
  if (fila.enArchivo) return 'solo-archivo'
  return 'solo-prototipo'
}

export function discrepanciaDe(creditoId: string) {
  return CORRESPONDENCIAS_PENDIENTES.find((c) => c.creditoId === creditoId)
}
