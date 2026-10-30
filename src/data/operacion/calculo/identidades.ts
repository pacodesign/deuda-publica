/**
 * Identidades documentales de financiamientos: el crédito tal como aparece en los archivos del área,
 * separado del crédito de demostración del prototipo. Que compartan nombre no los hace el mismo: la
 * correspondencia con el prototipo solo cuenta si se valida (P1-07).
 */

export const ID_BX120_DOCUMENTAL = 'banamex-120-p04-0814128'

export interface IdentidadDocumental {
  id: string
  banco: string
  nombre: string
  registroShcp: string
  archivo: string
  hojas: string[]
  /** Crédito del prototipo con el que se relaciona por nombre, y si esa relación está confirmada. */
  creditoPrototipo: { id: string; correspondencia: 'confirmada' | 'no-confirmada'; diferencias: string[] } | null
}

export const IDENTIDADES_DOCUMENTALES: IdentidadDocumental[] = [
  {
    id: ID_BX120_DOCUMENTAL,
    banco: 'Banamex',
    nombre: 'Banamex 120 (archivo del área)',
    registroShcp: 'P04-0814128',
    archivo: 'Crédito BX.xlsm',
    hojas: ['120_Primera', '120_Segunda'],
    creditoPrototipo: {
      id: 'bx-120',
      correspondencia: 'no-confirmada',
      diferencias: [
        'Disposiciones: el archivo tiene Primera (2014-09-25) y Segunda (2014-12-26); el prototipo, Única (2021).',
        'Vencimiento: 2034-09-25 en el archivo; 2026-09-01 en el prototipo.',
        'Registro: P04-0814128 en el archivo; SRPU-BX-120 (demostración) en el prototipo.',
      ],
    },
  },
]

export function identidadDocumental(id: string): IdentidadDocumental | undefined {
  return IDENTIDADES_DOCUMENTALES.find((i) => i.id === id)
}

/** Identidad documental relacionada con un crédito del prototipo (confirmada o no). */
export function identidadDeCredito(creditoId: string): IdentidadDocumental | undefined {
  return IDENTIDADES_DOCUMENTALES.find((i) => i.creditoPrototipo?.id === creditoId)
}
