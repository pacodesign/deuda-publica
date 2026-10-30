/**
 * Snapshot del comparativo: fotografía inmutable y determinista de un cálculo propio y su comparación
 * con el banco. Es una PREVISUALIZACIÓN TÉCNICA: no es un registro institucional, no tiene folio ni firma.
 *
 * - Función pura: recibe todo explícitamente; no lee almacenamiento ni estado de React.
 * - Copia solo valores primitivos a objetos nuevos y los congela: cambiar las entradas después no lo altera.
 * - Valores normalizados por unidad (normalizacion.ts): "100" y "100.00" MXN son el mismo contenido.
 * - Dos huellas:
 *   · huellaCalculo: insumos y regla de los intereses propios. No cambia si solo cambia el banco.
 *   · huellaComparativo: todo el contenido del snapshot.
 * - Sin marcas de tiempo ni textos de presentación: no alteran la huella del contenido financiero.
 *
 * Esquema 2 (IT04) frente a 1 (correctivo IT03): la regla incluye descripción, evidencia y momento del
 * redondeo; la ubicación documental incluye el archivo; se agrega resultadoArchivo (resultado del Excel
 * cuando existe); importes a dos decimales y tasas sin ceros sobrantes. Los snapshots de esquema 1 nunca
 * se persistieron; un esquema distinto de 2 se rechaza al cargar (no se completa con supuestos).
 */
import { canonico, congelar, huella } from './canonico'
import { compararIntereses, huellaContexto, huellaDeCalculo, insumoCanonico, insumosDelCalculo, motivoIncompatibilidad, reglaCanonica, resultadoVigente, ubicacionCanonica } from './motor'
import { importeCanonico } from './normalizacion'
import type { ContextoCalculo, ContextoFinanciero, EstadoComparacion, EstadoFuente, InsumoBancario, InsumoFinanciero, MotivoNoComparable, ResultadoCalculo } from './tipos'

export const SCHEMA_SNAPSHOT = 2

export type InsumoSnapshot = ReturnType<typeof insumoCanonico>

export interface BancoSnapshot {
  concepto: InsumoBancario['concepto']
  /** ausente: sin dato · invalido: formato no monetario (no se incluye su texto) · incompatible: otro contexto. */
  disponibilidad: 'disponible' | 'ausente' | 'invalido' | 'incompatible'
  /** Importe canónico a dos decimales; null salvo que esté disponible. */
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
  contexto: ContextoFinanciero & { concepto: 'intereses-ordinarios'; ubicacionDocumental: { archivo: string; hoja: string; fila: number } | null }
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
  /** Resultado que registra el archivo para el mismo caso (solo casos documentales); null si no existe. */
  resultadoArchivo: InsumoSnapshot | null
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
  /** elegible: comparación completa y vigente. No significa revisado ni aprobado. */
  estadoIntegridad: { elegible: boolean; motivos: string[] }
  huellaCalculo: string
  huellaComparativo: string
}

export interface EntradaSnapshot {
  contexto: ContextoCalculo
  resultado: ResultadoCalculo
  bancoIntereses: InsumoBancario | null
  bancoCapital: InsumoBancario | null
  /** Resultado del archivo para el caso documental (p. ej. O158). */
  resultadoArchivo?: InsumoFinanciero | null
}

const copiaContexto = (c: ContextoFinanciero): ContextoFinanciero => ({
  naturaleza: c.naturaleza,
  creditoId: c.creditoId ?? null,
  identidadDocumentalId: c.identidadDocumentalId ?? null,
  disposicion: String(c.disposicion),
  periodoOperativo: String(c.periodoOperativo),
})

function banco(b: InsumoBancario | null, concepto: InsumoBancario['concepto'], ctx: ContextoFinanciero): BancoSnapshot {
  if (!b || b.valor === null || String(b.valor).trim() === '')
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
  const valor = importeCanonico(b.valor)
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
  const insumosEstado = insumosDelCalculo(ctx)
  const insumosBanco = { intereses: banco(e.bancoIntereses, 'intereses-ordinarios', financiero), capital: banco(e.bancoCapital, 'amortizacion', financiero) }
  const resultadoArchivo = e.resultadoArchivo ? insumoCanonico(e.resultadoArchivo) : null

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
    contexto: { ...financiero, concepto: 'intereses-ordinarios' as const, ubicacionDocumental: ubicacionCanonica(ctx.ubicacionDocumental) },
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
    resultadoArchivo,
    insumosBanco,
    comparacion: {
      estado: comparacion.estado,
      estadoValor: comparacion.estadoValor,
      bancoValor: importeCanonico(comparacion.bancoValor),
      diferencia: comparacion.diferencia,
      signo: comparacion.signo,
      motivo: comparacion.motivo,
    },
    limitaciones: [
      ...comparacion.limitaciones,
      'Capital: solo dato del banco; sin validación independiente.',
      'Previsualización técnica: no es un registro institucional ni está validada por SAFIN.',
    ],
    fuentes: [
      ...new Set(
        [...insumosEstado.map((i) => i.referencia), resultadoArchivo?.referencia ?? null, insumosBanco.intereses.referencia, insumosBanco.capital.referencia].filter(
          (x): x is string => !!x,
        ),
      ),
    ].sort(),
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

export type VerificacionSnapshot =
  | { estado: 'valido'; snapshot: SnapshotComparativo }
  | { estado: 'esquema-desconocido'; detalle: string }
  | { estado: 'invalido'; detalle: string }

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/**
 * Verifica un snapshot leído de un almacenamiento (no confiable): esquema, campos, contenido canónico y
 * ambas huellas recalculadas. No completa ni corrige nada. Una huella que coincide indica consistencia
 * funcional, no autenticidad (FNV-1a no es criptográfica).
 */
export function verificarSnapshot(dato: unknown): VerificacionSnapshot {
  if (!esObjeto(dato)) return { estado: 'invalido', detalle: 'No es un objeto.' }
  if (dato.schemaVersion !== SCHEMA_SNAPSHOT) return { estado: 'esquema-desconocido', detalle: `Esquema de snapshot ${String(dato.schemaVersion)}; se esperaba ${SCHEMA_SNAPSHOT}.` }
  for (const campo of ['tipo', 'naturaleza', 'contexto', 'regla', 'insumosEstado', 'resultadoEstado', 'resultadoArchivo', 'insumosBanco', 'comparacion', 'limitaciones', 'fuentes', 'estadoIntegridad', 'huellaCalculo', 'huellaComparativo'])
    if (!(campo in dato)) return { estado: 'invalido', detalle: `Falta el campo ${campo}.` }
  if (dato.tipo !== 'previsualizacion-tecnica' || !esObjeto(dato.contexto) || !Array.isArray(dato.insumosEstado))
    return { estado: 'invalido', detalle: 'Estructura del snapshot no reconocida.' }
  try {
    const s = dato as unknown as SnapshotComparativo
    const { huellaComparativo, ...contenido } = s
    if (huella('comparativo', contenido) !== huellaComparativo) return { estado: 'invalido', detalle: 'La huella del comparativo no coincide con su contenido.' }
    const calculo = huellaDeCalculo({ contexto: s.contexto, ubicacionDocumental: s.contexto.ubicacionDocumental, insumos: s.insumosEstado, regla: s.regla })
    if (calculo !== s.huellaCalculo) return { estado: 'invalido', detalle: 'La huella del cálculo no coincide con sus insumos y regla.' }
    return { estado: 'valido', snapshot: congelar(structuredClone(s)) }
  } catch (e) {
    return { estado: 'invalido', detalle: e instanceof Error ? e.message : 'Contenido no canonizable.' }
  }
}
