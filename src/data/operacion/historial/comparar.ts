/**
 * Comparación estructural de dos versiones técnicas del mismo caso (IT04). Función pura: lista los campos
 * que cambiaron con su valor anterior y nuevo. No calcula nada financiero ni atribuye causas: el porqué
 * solo sale del motivo registrado o de las observaciones.
 */
import { canonico } from '../calculo/canonico'
import type { BancoSnapshot, InsumoSnapshot, SnapshotComparativo } from '../calculo/snapshot'
import type { VersionTecnica } from './tipos'

export type TipoCambio = 'insumo' | 'fuente' | 'regla' | 'resultado-estado' | 'importe-bancario' | 'diferencia' | 'estado-calculo' | 'limitaciones'

export interface Cambio {
  campo: string
  etiqueta: string
  anterior: string
  nuevo: string
  tipo: TipoCambio
  impacto: string
}

export type ComparacionVersiones =
  | { estado: 'compatible'; anterior: VersionTecnica; nueva: VersionTecnica; cambios: Cambio[]; sinCambios: string[]; motivo: string | null }
  | { estado: 'incompatible'; motivo: string }

const texto = (v: unknown) => (v === null || v === undefined ? '—' : typeof v === 'string' ? v : canonico(v))

const ETIQUETA_INSUMO: Record<string, string> = {
  saldoInicial: 'Saldo inicial (Estado)',
  inicio: 'Inicio del periodo (Estado)',
  fin: 'Fin del periodo (Estado)',
  dias: 'Días del periodo (fuente)',
  tiie: 'TIIE de referencia',
  sobretasa: 'Sobretasa',
}

function incompatibilidad(a: SnapshotComparativo, b: SnapshotComparativo): string | null {
  const x = a.contexto
  const y = b.contexto
  if (x.naturaleza !== y.naturaleza) return 'Las versiones son de distinta naturaleza (caso documental frente a operación del prototipo): no se comparan.'
  if (x.naturaleza === 'documental' && x.identidadDocumentalId !== y.identidadDocumentalId) return 'Las versiones pertenecen a financiamientos documentales distintos.'
  if (x.naturaleza === 'operacion' && x.creditoId !== y.creditoId) return 'Las versiones pertenecen a créditos distintos.'
  if (x.disposicion !== y.disposicion) return 'Las versiones pertenecen a disposiciones distintas.'
  if (x.periodoOperativo !== y.periodoOperativo) return 'Las versiones pertenecen a periodos operativos distintos.'
  return null
}

export function compararVersiones(v1: VersionTecnica, v2: VersionTecnica): ComparacionVersiones {
  const motivo = v1.casoId !== v2.casoId ? (incompatibilidad(v1.snapshot, v2.snapshot) ?? 'Las versiones pertenecen a casos distintos.') : incompatibilidad(v1.snapshot, v2.snapshot)
  if (motivo) return { estado: 'incompatible', motivo }
  if (v1.id === v2.id) return { estado: 'incompatible', motivo: 'Selecciona dos versiones distintas.' }
  const [anterior, nueva] = v1.version < v2.version ? [v1, v2] : [v2, v1]
  const a = anterior.snapshot
  const b = nueva.snapshot
  const cambios: Cambio[] = []
  const sinCambios: string[] = []
  const agregar = (campo: string, etiqueta: string, x: unknown, y: unknown, tipo: TipoCambio, impacto: string) => {
    if (canonico(x ?? null) !== canonico(y ?? null)) cambios.push({ campo, etiqueta, anterior: texto(x), nuevo: texto(y), tipo, impacto })
  }
  const grupo = (etiqueta: string, antes: number) => {
    if (cambios.length === antes) sinCambios.push(etiqueta)
  }

  // Regla
  let n = cambios.length
  const ra = (a.regla ?? {}) as Record<string, unknown>
  const rb = (b.regla ?? {}) as Record<string, unknown>
  for (const k of [...new Set([...Object.keys(ra), ...Object.keys(rb)])].sort())
    agregar(`regla.${k}`, `Regla · ${k}`, ra[k], rb[k], 'regla', 'Cambia la regla con la que se calcularon los intereses.')
  grupo('Regla de cálculo', n)

  // Insumos del Estado
  const porId = (l: InsumoSnapshot[]) => new Map(l.map((i) => [i.id, i]))
  const ia = porId(a.insumosEstado)
  const ib = porId(b.insumosEstado)
  for (const id of [...new Set([...ia.keys(), ...ib.keys()])]) {
    n = cambios.length
    const x = ia.get(id)
    const y = ib.get(id)
    const et = ETIQUETA_INSUMO[id] ?? id
    agregar(`insumo.${id}.valor`, et, x?.valor, y?.valor, 'insumo', `Cambia un insumo del cálculo propio (${et}).`)
    agregar(`insumo.${id}.fechaReferencia`, `${et} · fecha de referencia`, x?.fechaReferencia, y?.fechaReferencia, 'fuente', 'Cambia la fecha a la que corresponde el valor.')
    agregar(`insumo.${id}.fuente`, `${et} · fuente`, x?.fuente, y?.fuente, 'fuente', 'Cambia la fuente del insumo.')
    agregar(`insumo.${id}.referencia`, `${et} · referencia`, x?.referencia, y?.referencia, 'fuente', 'Cambia la referencia documental del insumo.')
    agregar(`insumo.${id}.estadoFuente`, `${et} · estado de la fuente`, x?.estadoFuente, y?.estadoFuente, 'fuente', 'Cambia la naturaleza de la fuente del insumo.')
    grupo(et, n)
  }

  // Resultado propio
  n = cambios.length
  agregar('resultado.estado', 'Estado del cálculo', a.resultadoEstado.estado, b.resultadoEstado.estado, 'estado-calculo', 'Cambia el estado del cálculo propio.')
  agregar('resultado.valor', 'Intereses del Estado', a.resultadoEstado.valor, b.resultadoEstado.valor, 'resultado-estado', 'Cambia el resultado propio de intereses.')
  agregar('resultadoArchivo.valor', 'Resultado del archivo', a.resultadoArchivo?.valor, b.resultadoArchivo?.valor, 'resultado-estado', 'Cambia el resultado de referencia del archivo.')
  grupo('Intereses del Estado', n)

  // Banco
  const banco = (clave: 'intereses' | 'capital', et: string, x: BancoSnapshot, y: BancoSnapshot) => {
    const antes = cambios.length
    agregar(`banco.${clave}.valor`, et, x.valor, y.valor, 'importe-bancario', `Cambia el importe del banco (${et.toLowerCase()}).`)
    agregar(`banco.${clave}.disponibilidad`, `${et} · disponibilidad`, x.disponibilidad, y.disponibilidad, 'importe-bancario', 'Cambia la disponibilidad del dato bancario.')
    agregar(`banco.${clave}.fuente`, `${et} · fuente`, x.fuente, y.fuente, 'fuente', 'Cambia el origen del dato bancario.')
    agregar(`banco.${clave}.referencia`, `${et} · referencia`, x.referencia, y.referencia, 'fuente', 'Cambia la referencia del dato bancario.')
    agregar(`banco.${clave}.estadoFuente`, `${et} · estado de la fuente`, x.estadoFuente, y.estadoFuente, 'fuente', 'Cambia la naturaleza del dato bancario (archivo o captura local).')
    grupo(et, antes)
  }
  banco('intereses', 'Intereses del banco', a.insumosBanco.intereses, b.insumosBanco.intereses)
  banco('capital', 'Capital solicitado por el banco', a.insumosBanco.capital, b.insumosBanco.capital)

  // Comparación
  n = cambios.length
  agregar('comparacion.estado', 'Estado de la comparación', a.comparacion.estado, b.comparacion.estado, 'estado-calculo', 'Cambia si la comparación está disponible.')
  agregar(
    'comparacion.diferencia',
    'Diferencia (Estado − Banco)',
    a.comparacion.diferencia,
    b.comparacion.diferencia,
    'diferencia',
    `La diferencia cambió de ${texto(a.comparacion.diferencia)} a ${texto(b.comparacion.diferencia)}.`,
  )
  grupo('Diferencia', n)

  n = cambios.length
  agregar('limitaciones', 'Limitaciones', a.limitaciones, b.limitaciones, 'limitaciones', 'Cambian las limitaciones declaradas.')
  grupo('Limitaciones', n)

  return { estado: 'compatible', anterior, nueva, cambios, sinCambios, motivo: nueva.motivoCambio }
}
