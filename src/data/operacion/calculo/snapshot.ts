/**
 * Snapshot del comparativo (preparación para IT04): fotografía inmutable y determinista de un cálculo
 * propio y su comparación con el banco. Es una PREVISUALIZACIÓN TÉCNICA: no se guarda, no es un registro
 * institucional, no tiene folio ni firma. IT04 decidirá cómo persistirlo y versionarlo.
 *
 * - Función pura: recibe todo explícitamente; no lee sessionStorage ni estado de React.
 * - Copia solo valores primitivos a objetos nuevos y los congela: cambiar las entradas después no lo altera.
 * - Dos huellas:
 *   · huellaCalculo: insumos y regla de los intereses propios (la del motor). No cambia si solo cambia el banco.
 *   · huellaComparativo: todo el contenido del snapshot (cálculo, banco, comparación, fuentes, regla).
 * - Sin marcas de tiempo ni textos de presentación: no alteran la huella del contenido financiero.
 */
import { importeMXN } from '@/utils/insumos'
import { canonico, congelar, huella } from './canonico'
import { compararIntereses, huellaContexto, motivoIncompatibilidad, reglaCanonica, resultadoVigente } from './motor'
import type { ContextoCalculo, ContextoFinanciero, EstadoComparacion, EstadoFuente, InsumoBancario, InsumoFinanciero, MotivoNoComparable, ResultadoCalculo, Unidad } from './tipos'

export const SCHEMA_SNAPSHOT = 1

export interface InsumoSnapshot {
  id: string
  valor: string | null
  unidad: Unidad
  fuente: string
  referencia: string | null
  estadoFuente: EstadoFuente
  fechaReferencia: string | null
}

export interface BancoSnapshot {
  concepto: InsumoBancario['concepto']
  /** ausente: sin dato · invalido: formato no monetario (no se incluye su texto) · incompatible: otro contexto. */
  disponibilidad: 'disponible' | 'ausente' | 'invalido' | 'incompatible'
  /** Importe normalizado; null salvo que esté disponible. */
  valor: string | null
  contexto: ContextoFinanciero | null
  fuente: string | null
  referencia: string | null
  estadoFuente: EstadoFuente | null
  motivo: MotivoNoComparable | null
}

export interface SnapshotComparativo {
  schemaVersion: number
  tipo: 'previsualizacion-tecnica'
  naturaleza: ContextoFinanciero['naturaleza']
  contexto: ContextoFinanciero & { concepto: 'intereses-ordinarios'; ubicacionDocumental: { hoja: string; fila: number } | null }
  regla: ReturnType<typeof reglaCanonica>
  insumosEstado: InsumoSnapshot[]
  resultadoEstado: {
    estado: ResultadoCalculo['estado'] | 'desactualizado'
    concepto: 'intereses-ordinarios'
    valor: string | null
    moneda: 'MXN'
    /** Parámetros reproducibles (etiqueta y valor de cada paso), o los requisitos que bloquearon. */
    parametros: { etiqueta: string; valor: string }[]
    bloqueos: string[]
  }
  insumosBanco: { intereses: BancoSnapshot; capital: BancoSnapshot }
  comparacion: {
    estado: EstadoComparacion
    estadoValor: string | null
    bancoValor: string | null
    diferencia: string | null
    signo: 'positiva' | 'negativa' | 'cero' | null
    motivo: MotivoNoComparable | null
  }
  limitaciones: string[]
  fuentes: string[]
  /** elegible: apto para que IT04 lo proponga a revisión (no significa revisado ni aprobado). */
  estadoIntegridad: { elegible: boolean; motivos: string[] }
  huellaCalculo: string
  huellaComparativo: string
}

export interface EntradaSnapshot {
  contexto: ContextoCalculo
  resultado: ResultadoCalculo
  bancoIntereses: InsumoBancario | null
  bancoCapital: InsumoBancario | null
}

const insumo = (i: InsumoFinanciero): InsumoSnapshot => ({
  id: String(i.id),
  valor: i.valor === null ? null : String(i.valor),
  unidad: i.unidad,
  fuente: String(i.fuente),
  referencia: i.referencia === null ? null : String(i.referencia),
  estadoFuente: i.estadoFuente,
  fechaReferencia: i.fechaReferencia ? String(i.fechaReferencia) : null,
})

const copiaContexto = (c: ContextoFinanciero): ContextoFinanciero => ({
  naturaleza: c.naturaleza,
  creditoId: c.creditoId ?? null,
  identidadDocumentalId: c.identidadDocumentalId ?? null,
  disposicion: String(c.disposicion),
  periodoOperativo: String(c.periodoOperativo),
})

function banco(b: InsumoBancario | null, concepto: InsumoBancario['concepto'], ctx: ContextoFinanciero): BancoSnapshot {
  if (!b || b.valor === null || b.valor.trim() === '')
    return { concepto, disponibilidad: 'ausente', valor: null, contexto: null, fuente: null, referencia: null, estadoFuente: null, motivo: 'pendiente-banco' }
  const base = {
    concepto,
    contexto: b.contexto ? copiaContexto(b.contexto) : null,
    fuente: String(b.fuente),
    referencia: b.referencia === null ? null : String(b.referencia),
    estadoFuente: b.estadoFuente,
  }
  const incompatible = motivoIncompatibilidad(ctx, b, concepto)
  if (incompatible) return { ...base, disponibilidad: 'incompatible', valor: null, motivo: incompatible }
  const valor = importeMXN(b.valor)
  if (valor === null) return { ...base, disponibilidad: 'invalido', valor: null, motivo: 'banco-invalido' }
  return { ...base, disponibilidad: 'disponible', valor, motivo: null }
}

/** Construye el snapshot. No lanza: los datos inválidos quedan descritos, nunca normalizados a la fuerza. */
export function construirSnapshot(e: EntradaSnapshot): SnapshotComparativo {
  const ctx = e.contexto
  const financiero = copiaContexto({ naturaleza: ctx.naturaleza, creditoId: ctx.creditoId, identidadDocumentalId: ctx.identidadDocumentalId, disposicion: ctx.disposicion, periodoOperativo: ctx.periodoOperativo })
  const vigente = resultadoVigente(e.resultado, ctx)
  const r = e.resultado
  const comparacion = compararIntereses(r, e.bancoIntereses, vigente)
  const insumosEstado = [ctx.saldoInicial, ctx.inicio, ctx.fin, ...(ctx.diasFuente ? [ctx.diasFuente] : []), ctx.tiie, ctx.sobretasa].map(insumo)
  const insumosBanco = { intereses: banco(e.bancoIntereses, 'intereses-ordinarios', financiero), capital: banco(e.bancoCapital, 'amortizacion', financiero) }

  const motivos: string[] = []
  if (r.estado !== 'calculado') motivos.push(`Cálculo propio ${r.estado}.`)
  else if (!vigente) motivos.push('El resultado propio está desactualizado respecto de sus insumos.')
  if (comparacion.estado !== 'disponible') motivos.push(`Comparación de intereses no disponible (${comparacion.motivo}).`)
  if (insumosBanco.capital.disponibilidad === 'invalido' || insumosBanco.capital.disponibilidad === 'incompatible')
    motivos.push(`Capital del banco ${insumosBanco.capital.disponibilidad} (${insumosBanco.capital.motivo}).`)

  const contenido = {
    schemaVersion: SCHEMA_SNAPSHOT,
    tipo: 'previsualizacion-tecnica' as const,
    naturaleza: ctx.naturaleza,
    contexto: {
      ...financiero,
      concepto: 'intereses-ordinarios' as const,
      ubicacionDocumental: ctx.ubicacionDocumental ? { hoja: String(ctx.ubicacionDocumental.hoja), fila: ctx.ubicacionDocumental.fila } : null,
    },
    regla: reglaCanonica(ctx.regla),
    insumosEstado,
    resultadoEstado: {
      estado: r.estado === 'calculado' && !vigente ? ('desactualizado' as const) : r.estado,
      concepto: 'intereses-ordinarios' as const,
      valor: r.estado === 'calculado' && vigente ? r.valor : null,
      moneda: 'MXN' as const,
      parametros: r.estado === 'calculado' && vigente ? r.pasos.map((p) => ({ etiqueta: p.etiqueta, valor: p.valor })) : [],
      bloqueos: r.estado === 'bloqueado' ? r.requisitos.filter((q) => q.bloquea).map((q) => q.id) : r.estado === 'error' ? [r.mensaje] : [],
    },
    insumosBanco,
    comparacion: {
      estado: comparacion.estado,
      estadoValor: comparacion.estadoValor,
      bancoValor: comparacion.bancoValor,
      diferencia: comparacion.diferencia,
      signo: comparacion.signo,
      motivo: comparacion.motivo,
    },
    limitaciones: [
      ...comparacion.limitaciones,
      'Capital: solo dato del banco; sin validación independiente.',
      'Previsualización técnica: no es un registro institucional ni está validada por SAFIN.',
    ],
    fuentes: [...new Set([...insumosEstado.map((i) => i.referencia), insumosBanco.intereses.referencia, insumosBanco.capital.referencia].filter((x): x is string => !!x))].sort(),
    estadoIntegridad: { elegible: motivos.length === 0, motivos },
    huellaCalculo: huellaContexto(ctx),
  }
  return congelar({ ...contenido, huellaComparativo: huella('comparativo', contenido) })
}

/** Representación canónica del snapshot (sin la huella integral, que se deriva de ella). */
export function canonicoSnapshot(s: SnapshotComparativo): string {
  const { huellaComparativo: _omitida, ...contenido } = s
  return canonico(contenido)
}
