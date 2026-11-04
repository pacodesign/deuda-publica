/**
 * Comparación estructural de dos versiones técnicas del mismo caso (IT04 + correctivo). Función pura sobre
 * los snapshots guardados: no recalcula nada ni atribuye causas (el porqué solo sale del motivo registrado
 * o de las observaciones).
 *
 * Recorre TODAS las hojas del snapshot (contexto y ubicación documental, regla, insumos con unidad, fuente,
 * referencia, estado y fecha, resultado y sus parámetros, resultado del archivo, datos bancarios con su
 * contexto y motivo, comparación y limitaciones), así un cambio material nunca queda oculto detrás de
 * "Sin cambios". Se omiten solo campos derivados de otros ya comparados: huellas, `fuentes` (lista de
 * referencias), `comparacion.estadoValor`/`bancoValor` (copias de resultado y banco) y `estadoIntegridad`.
 * Si aun así el contenido canónico difiere sin cambios explicados, se reporta como cambio no clasificado.
 */
import { canonico } from '../calculo/canonico'
import type { SnapshotComparativo } from '../calculo/snapshot'
import type { VersionTecnica } from './tipos'

export type TipoCambio =
  | 'contexto-documental'
  | 'insumo'
  | 'fuente'
  | 'regla'
  | 'resultado-estado'
  | 'importe-bancario'
  | 'diferencia'
  | 'estado-calculo'
  | 'limitaciones'
  | 'otros'

export interface Cambio {
  /** Ruta del campo en el snapshot (p. ej. insumosEstado[tiie].fechaReferencia). */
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

const AUSENTE = '(ausente)'
const OMITIDOS = new Set(['huellaCalculo', 'huellaComparativo', 'fuentes', 'comparacion.estadoValor', 'comparacion.bancoValor', 'estadoIntegridad'])

const ETIQUETA_INSUMO: Record<string, string> = {
  saldoInicial: 'Saldo inicial (Estado)',
  inicio: 'Inicio del periodo (Estado)',
  fin: 'Fin del periodo (Estado)',
  dias: 'Días del periodo (fuente)',
  tiie: 'TIIE de referencia',
  sobretasa: 'Sobretasa',
}
const ETIQUETA_ATRIBUTO: Record<string, string> = {
  valor: 'valor',
  unidad: 'unidad',
  fuente: 'fuente',
  referencia: 'referencia documental',
  estadoFuente: 'estado de la fuente',
  fechaReferencia: 'fecha de referencia',
  disponibilidad: 'disponibilidad',
  contexto: 'contexto',
  motivo: 'motivo de no comparación',
  concepto: 'concepto',
  id: 'identificador',
}

/** Aplana el snapshot en hojas ruta → valor canónico. Listas con id/etiqueta se indexan por ellos. */
function hojas(valor: unknown, ruta: string, out: Map<string, string>) {
  if (OMITIDOS.has(ruta)) return
  if (valor === null || typeof valor !== 'object') {
    out.set(ruta, typeof valor === 'string' ? valor : canonico(valor ?? null))
    return
  }
  if (Array.isArray(valor)) {
    const clave = valor.every((x) => x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string')
      ? 'id'
      : valor.every((x) => x && typeof x === 'object' && typeof (x as { etiqueta?: unknown }).etiqueta === 'string')
        ? 'etiqueta'
        : null
    if (clave && valor.length > 0) {
      for (const x of valor as Record<string, unknown>[]) hojas(x, `${ruta}[${String(x[clave])}]`, out)
      return
    }
    out.set(ruta, valor.length === 0 ? '(vacío)' : valor.every((x) => typeof x === 'string') ? (valor as string[]).join(' · ') : canonico(valor))
    return
  }
  for (const [k, v] of Object.entries(valor as Record<string, unknown>)) hojas(v, ruta ? `${ruta}.${k}` : k, out)
}

/** Etiqueta, tipo e impacto de un cambio según su ruta. Lecturas neutrales: no se atribuyen causas. */
function describir(campo: string, anterior: string, nuevo: string): Omit<Cambio, 'campo' | 'anterior' | 'nuevo'> {
  const insumo = /^insumosEstado\[([^\]]+)\]\.(\w+)$/.exec(campo)
  if (insumo) {
    const et = ETIQUETA_INSUMO[insumo[1]] ?? insumo[1]
    const atributo = insumo[2]
    if (atributo === 'valor') return { etiqueta: et, tipo: 'insumo', impacto: `Cambia un insumo del cálculo propio (${et}).` }
    if (atributo === 'fechaReferencia') return { etiqueta: `${et} · fecha de referencia`, tipo: 'fuente', impacto: 'Cambia la fecha a la que corresponde el valor.' }
    if (atributo === 'referencia') return { etiqueta: `${et} · referencia documental`, tipo: 'fuente', impacto: `Se modificó la referencia documental de ${et.toLowerCase()}.` }
    return { etiqueta: `${et} · ${ETIQUETA_ATRIBUTO[atributo] ?? atributo}`, tipo: 'fuente', impacto: `Cambia la procedencia de ${et.toLowerCase()} (${ETIQUETA_ATRIBUTO[atributo] ?? atributo}).` }
  }
  const banco = /^insumosBanco\.(intereses|capital)\.(\w+)(?:\.(\w+))?$/.exec(campo)
  if (banco) {
    const et = banco[1] === 'intereses' ? 'Intereses del banco' : 'Capital solicitado por el banco'
    const atributo = banco[3] ? `${ETIQUETA_ATRIBUTO[banco[2]]} (${banco[3]})` : (ETIQUETA_ATRIBUTO[banco[2]] ?? banco[2])
    if (banco[2] === 'valor') return { etiqueta: et, tipo: 'importe-bancario', impacto: `Cambia el importe del banco (${et.toLowerCase()}).` }
    if (banco[2] === 'disponibilidad') return { etiqueta: `${et} · disponibilidad`, tipo: 'importe-bancario', impacto: 'Cambia la disponibilidad del dato bancario.' }
    return {
      etiqueta: `${et} · ${atributo}`,
      tipo: 'fuente',
      impacto: banco[2] === 'estadoFuente' || banco[2] === 'fuente' ? 'Cambia el origen del dato bancario (archivo o captura local); no implica confirmación del banco.' : `Cambia ${atributo} del dato bancario.`,
    }
  }
  const archivo = /^resultadoArchivo(?:\.(\w+))?$/.exec(campo)
  if (archivo) {
    const atributo = archivo[1] ?? 'valor'
    if (atributo === 'valor') return { etiqueta: 'Resultado del archivo', tipo: 'resultado-estado', impacto: 'Cambia el resultado de referencia del archivo.' }
    if (atributo === 'referencia') return { etiqueta: 'Resultado del archivo · referencia documental', tipo: 'fuente', impacto: 'Se modificó la referencia documental del resultado.' }
    return { etiqueta: `Resultado del archivo · ${ETIQUETA_ATRIBUTO[atributo] ?? atributo}`, tipo: 'fuente', impacto: 'Cambia la procedencia del resultado del archivo.' }
  }
  if (campo.startsWith('contexto.ubicacionDocumental'))
    return { etiqueta: `Ubicación documental · ${campo.split('.').pop()}`, tipo: 'contexto-documental', impacto: 'Cambia la ubicación documental (archivo, hoja o fila) del caso.' }
  if (campo.startsWith('contexto.')) return { etiqueta: `Contexto · ${campo.slice(9)}`, tipo: 'contexto-documental', impacto: 'Cambia el contexto del caso.' }
  if (campo === 'regla' || campo.startsWith('regla.')) return { etiqueta: `Regla · ${campo.slice(6) || 'presencia'}`, tipo: 'regla', impacto: 'Cambia la regla, su evidencia o su alcance.' }
  if (campo === 'resultadoEstado.valor') return { etiqueta: 'Intereses del Estado', tipo: 'resultado-estado', impacto: 'Cambia el resultado propio de intereses.' }
  if (campo === 'resultadoEstado.estado') return { etiqueta: 'Estado del cálculo', tipo: 'estado-calculo', impacto: 'Cambia el estado del cálculo propio.' }
  if (campo.startsWith('resultadoEstado.parametros')) return { etiqueta: `Parámetro del cálculo · ${/\[([^\]]+)\]/.exec(campo)?.[1] ?? campo}`, tipo: 'resultado-estado', impacto: 'Cambia un parámetro registrado del cálculo.' }
  if (campo.startsWith('resultadoEstado.')) return { etiqueta: `Resultado · ${campo.slice(16)}`, tipo: 'resultado-estado', impacto: 'Cambia un dato registrado del resultado.' }
  if (campo === 'comparacion.diferencia') return { etiqueta: 'Diferencia (Estado − Banco)', tipo: 'diferencia', impacto: `La diferencia cambió de ${anterior} a ${nuevo}.` }
  if (campo === 'comparacion.signo') return { etiqueta: 'Signo de la diferencia', tipo: 'diferencia', impacto: 'Cambia el signo de la diferencia.' }
  if (campo.startsWith('comparacion.')) return { etiqueta: `Comparación · ${campo.slice(12) === 'estado' ? 'estado' : 'motivo'}`, tipo: 'estado-calculo', impacto: 'Cambia si la comparación está disponible o por qué no.' }
  if (campo.startsWith('simulacion.')) {
    const et: Record<string, [string, string]> = {
      'simulacion.capitalPrevisto': ['Capital previsto (calendario DEMO)', 'Cambia el capital previsto por el calendario DEMO.'],
      'simulacion.saldoProyectado': ['Saldo proyectado', 'Cambia el saldo proyectado del periodo.'],
      'simulacion.versionContrato': ['Versión contractual DEMO aplicada', 'Cambia la versión contractual de las condiciones aplicadas.'],
      'simulacion.solicitudId': ['Solicitud bancaria simulada', 'Se usó otra versión de la solicitud bancaria simulada.'],
      'simulacion.tasaReferenciaId': ['Tasa del catálogo simulado', 'Se usó otra tasa (o versión) del catálogo simulado.'],
      'simulacion.comparacionCapital.diferencia': ['Diferencia de capital (Estado − Banco)', `La diferencia de capital cambió de ${anterior} a ${nuevo}.`],
    }
    const x = et[campo]
    if (x) return { etiqueta: x[0], tipo: campo.includes('comparacionCapital') ? 'diferencia' : 'resultado-estado', impacto: x[1] }
    return { etiqueta: `Simulación · ${campo.slice(11)}`, tipo: 'otros', impacto: 'Cambia un dato de la simulación DEMO.' }
  }
  if (campo === 'limitaciones') return { etiqueta: 'Limitaciones', tipo: 'limitaciones', impacto: 'Cambian las limitaciones declaradas.' }
  return { etiqueta: campo, tipo: 'otros', impacto: 'Cambio en un campo del snapshot.' }
}

const GRUPOS: [string, (c: string) => boolean][] = [
  ['Ubicación documental', (c) => c.startsWith('contexto.')],
  ['Regla de cálculo', (c) => c.startsWith('regla')],
  ...Object.entries(ETIQUETA_INSUMO).map(([id, et]): [string, (c: string) => boolean] => [et, (c) => c.startsWith(`insumosEstado[${id}]`)]),
  ['Intereses del Estado', (c) => c.startsWith('resultadoEstado')],
  ['Resultado del archivo', (c) => c.startsWith('resultadoArchivo')],
  ['Intereses del banco', (c) => c.startsWith('insumosBanco.intereses')],
  ['Capital solicitado por el banco', (c) => c.startsWith('insumosBanco.capital')],
  ['Diferencia', (c) => c.startsWith('comparacion')],
  ['Limitaciones', (c) => c === 'limitaciones'],
  ['Simulación DEMO (capital, saldo y procedencia)', (c) => c.startsWith('simulacion.')],
]

function incompatibilidad(a: SnapshotComparativo, b: SnapshotComparativo): string | null {
  const x = a.contexto
  const y = b.contexto
  if (x.naturaleza !== y.naturaleza) return 'Las versiones son de distinta naturaleza (caso documental, operación del prototipo o simulación DEMO): no se comparan.'
  if (x.naturaleza === 'documental' && x.identidadDocumentalId !== y.identidadDocumentalId) return 'Las versiones pertenecen a financiamientos documentales distintos.'
  if (x.naturaleza !== 'documental' && x.creditoId !== y.creditoId) return 'Las versiones pertenecen a créditos distintos.'
  if (x.disposicion !== y.disposicion) return 'Las versiones pertenecen a disposiciones distintas.'
  if (x.periodoOperativo !== y.periodoOperativo) return 'Las versiones pertenecen a periodos operativos distintos.'
  return null
}

export function compararVersiones(v1: VersionTecnica, v2: VersionTecnica): ComparacionVersiones {
  const motivo = incompatibilidad(v1.snapshot, v2.snapshot) ?? (v1.casoId !== v2.casoId ? 'Las versiones pertenecen a casos distintos.' : null)
  if (motivo) return { estado: 'incompatible', motivo }
  if (v1.id === v2.id) return { estado: 'incompatible', motivo: 'Selecciona dos versiones distintas.' }
  const [anterior, nueva] = v1.version < v2.version ? [v1, v2] : [v2, v1]
  const ha = new Map<string, string>()
  const hb = new Map<string, string>()
  hojas(anterior.snapshot, '', ha)
  hojas(nueva.snapshot, '', hb)
  const cambios: Cambio[] = []
  for (const campo of [...new Set([...ha.keys(), ...hb.keys()])]) {
    const x = ha.get(campo) ?? AUSENTE
    const y = hb.get(campo) ?? AUSENTE
    if (x !== y) cambios.push({ campo, anterior: x, nuevo: y, ...describir(campo, x, y) })
  }
  // Garantía: si el contenido difiere y nada lo explicó, no se declara igualdad.
  if (cambios.length === 0 && anterior.contenidoCanonico !== nueva.contenidoCanonico)
    cambios.push({ campo: 'contenido', etiqueta: 'Otros cambios del contenido', anterior: '—', nuevo: '—', tipo: 'otros', impacto: 'El contenido de las versiones difiere en campos no clasificados.' })
  const sinCambios = GRUPOS.filter(([, en]) => [...ha.keys(), ...hb.keys()].some(en) && !cambios.some((c) => en(c.campo))).map(([et]) => et)
  return { estado: 'compatible', anterior, nueva, cambios, sinCambios, motivo: nueva.motivoCambio }
}
