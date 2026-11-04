/**
 * Reglas financieras verificadas. Solo entra aquí una fórmula leída directamente en el archivo con su
 * hoja, fila y celdas. Cada regla tiene un alcance cerrado: no se extrapola a otros créditos, hojas ni
 * filas (la base 360 y la convención de días no son constantes globales).
 */
import type { ReglaDocumental } from './tipos'
import { congelar } from './canonico'
import { ID_BX120_DOCUMENTAL } from './identidades'

export const REGLA_INTERESES_BX120: ReglaDocumental = congelar({
  id: 'intereses-ordinarios-bx120',
  version: 1,
  tipo: 'intereses-ordinarios',
  descripcion: 'Intereses ordinarios del Estado: saldo inicial × (tasa integrada ÷ 360 × días del periodo), redondeado a centavos.',
  formulaExcel: 'ROUND([Saldo Inicial (Estado)] * (([TIIE Integrada (Estado)] / 360) * [Días del Periodo (Estado)]), 2)',
  baseDias: 360,
  convencionDias: 'fin-menos-inicio-mas-uno',
  tasaIntegrada: '[TIIE (Estado)] / 100 + nuevasobretasa120',
  redondeo: { funcion: 'ROUND', decimales: 2, modo: 'mitad lejos de cero', momento: 'Una sola vez, sobre el producto completo; tasa y días sin redondeo intermedio.' },
  alcance: {
    identidadDocumentalId: ID_BX120_DOCUMENTAL,
    ubicaciones: [
      { hoja: '120_Primera', filas: [158] },
      { hoja: '120_Segunda', filas: [155] },
    ],
  },
  evidencia: [
    'Crédito BX.xlsm / 120_Primera / O158 (intereses), L158 (tasa integrada), I158 (días: H158 − (G158 − 1))',
    'Crédito BX.xlsm / 120_Segunda / O155, L155, I155 (mismas fórmulas)',
  ],
  estadoVerificacion: 'verificada-en-archivo',
})

export const REGLAS: ReglaDocumental[] = [REGLA_INTERESES_BX120]

/** Regla verificada para una ubicación documental exacta, o null (la operación queda bloqueada). */
export function reglaPara(identidadDocumentalId: string | null, hoja: string, fila: number): ReglaDocumental | null {
  if (!identidadDocumentalId) return null
  return (
    REGLAS.find(
      (r) =>
        r.estadoVerificacion === 'verificada-en-archivo' &&
        r.alcance.identidadDocumentalId === identidadDocumentalId &&
        r.alcance.ubicaciones.some((u) => u.hoja === hoja && u.filas.includes(fila)),
    ) ?? null
  )
}
