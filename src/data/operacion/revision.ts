/**
 * Resumen de preparación de insumos: qué está disponible, qué es demostración, qué falta y qué tiene
 * formato inválido. Describe disponibilidad de información, no validez financiera; no calcula nada.
 */
import { validarFecha, validarImporte, type ResultadoValidacion } from '@/utils/insumos'
import { CAMPOS_BANCARIOS, esPendiente, type CampoBancario, type InsumosDisposicion } from './insumos'
import type { ValoresBancarios } from './borrador'
import { evaluarOperacion } from './calculo/contexto'

export function validarCampoBancario(c: CampoBancario, texto: string | undefined): ResultadoValidacion {
  return c.tipo === 'importe' ? validarImporte(texto ?? '') : validarFecha(texto ?? '')
}

export interface ResumenPreparacion {
  conFuente: number
  demostracion: number
  pendientes: { etiqueta: string; motivo: string }[]
  capturados: number
  invalidos: string[]
  bancariosTotal: number
  principalesCapturados: number
  correspondenciaPendiente: boolean
  /** Avisos de fechas (no son errores financieros: la revisión de discrepancias es de IT03). */
  avisosFechas: string[]
  /**
   * true solo si el motor puede calcular intereses (evaluarOperacion: identidad, correspondencia, regla,
   * saldo, fechas, TIIE y sobretasa). Antes (IT02) solo revisaba correspondencia y variables del periodo.
   */
  listoParaCalculo: boolean
}

export function resumenPreparacion(insumos: InsumosDisposicion, valores: ValoresBancarios): ResumenPreparacion {
  const campos = [...insumos.base, ...insumos.periodo]
  const resultados = CAMPOS_BANCARIOS.map((c) => ({ c, r: validarCampoBancario(c, valores[c.id]) }))
  const valido = (id: CampoBancario['id']) => {
    const r = resultados.find((x) => x.c.id === id)!.r
    return r.estado === 'valido' ? r.normalizado : null
  }

  const avisosFechas: string[] = []
  const [inicio, fin] = [valido('inicioBanco'), valido('finBanco')]
  if (inicio && fin && inicio > fin) avisosFechas.push('El inicio del periodo del banco es posterior a su fin.')
  const estado = (id: string) => insumos.periodo.find((c) => c.id === id)?.valor ?? null
  for (const [banco, est, etiqueta] of [
    ['inicioBanco', 'inicioEstado', 'inicio del periodo'],
    ['finBanco', 'finEstado', 'fin del periodo'],
    ['fechaTiieBanco', 'fechaTiieEstado', 'fecha de referencia TIIE'],
  ] as const) {
    const b = valido(banco)
    const e = estado(est)
    if (b && e && b !== e) avisosFechas.push(`La ${etiqueta} del banco difiere de la del Estado; se conservan ambas.`)
  }

  const pendientes = campos.filter((c) => esPendiente(c.estado)).map((c) => ({ etiqueta: c.etiqueta, motivo: c.motivoPendiente ?? c.estado }))
  const correspondenciaPendiente = insumos.correspondencia !== 'identificada'
  return {
    conFuente: campos.filter((c) => c.estado === 'disponible-con-fuente').length,
    demostracion: campos.filter((c) => c.estado === 'demostracion').length,
    pendientes,
    capturados: resultados.filter((x) => x.r.estado === 'valido').length,
    invalidos: resultados.filter((x) => x.r.estado === 'invalido').map((x) => x.c.etiqueta),
    bancariosTotal: CAMPOS_BANCARIOS.length,
    principalesCapturados: resultados.filter((x) => x.c.grupo === 'principal' && x.r.estado === 'valido').length,
    correspondenciaPendiente,
    avisosFechas,
    listoParaCalculo: evaluarOperacion(insumos, valores).calculabilidad.intereses === 'calculable',
  }
}

/** Estado de captura bancaria para el panorama de disposiciones. */
export function estadoCapturaBancaria(valores: ValoresBancarios | null): string {
  if (!valores || Object.keys(valores).length === 0) return 'Sin capturar'
  const r = CAMPOS_BANCARIOS.map((c) => validarCampoBancario(c, valores[c.id]))
  const invalidos = r.filter((x) => x.estado === 'invalido').length
  const validos = r.filter((x) => x.estado === 'valido').length
  if (invalidos) return `Con formato inválido (${invalidos})`
  return `Borrador: ${validos} de ${CAMPOS_BANCARIOS.length} campos`
}
