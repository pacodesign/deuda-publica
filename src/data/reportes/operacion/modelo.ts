/**
 * Reporte técnico de operación mensual (IT05): modelo único para pantalla, PDF y Excel. Función pura:
 * recibe una fuente de solo lectura del historial técnico (el repositorio de IT04) y no calcula intereses
 * (consume los snapshots guardados). Las sumas usan la aritmética decimal del motor.
 *
 * Tres niveles de reportabilidad: (1) previsualización operativa: borradores y cálculos sin guardar, NUNCA
 * entran aquí; (2) registro técnico del prototipo: versiones guardadas y verificadas, la base de este reporte;
 * (3) registro institucional validado: no existe. Nada de este modelo es oficial ni está autorizado.
 */
import { CREDITOS, creditoPorId } from '@/data'
import { disposicionesOperativas } from '@/navegacion/operacionMensual'
import { IDENTIDADES_DOCUMENTALES, identidadDocumental } from '@/data/operacion/calculo/identidades'
import { sumaImportes } from '@/data/operacion/calculo/motor'
import type { ContextoFinanciero } from '@/data/operacion/calculo/tipos'
import type { RepositorioHistorial } from '@/data/operacion/historial/repositorio'
import { casoIdDe, type VersionTecnica } from '@/data/operacion/historial/tipos'
import { LEYENDA_BORRADOR } from '../plantilla'

/** Lo único que el reporte puede leer del historial: lo ya validado por el repositorio. Sin escritura. */
export type FuenteHistorial = Pick<RepositorioHistorial, 'estado' | 'versionesDe' | 'eventosDe' | 'evidenciasDe' | 'bloqueoVersiones'>

export const ESTADO_TECNICO = 'Información técnica local del prototipo. No validada institucionalmente.'

export type Naturaleza = ContextoFinanciero['naturaleza']

export interface Seleccion {
  naturaleza: Naturaleza
  /** Identidad documental (documental) o crédito del prototipo (operación). */
  sujetoId: string
  /** Mes operativo 'YYYY-MM'. */
  periodo: string
  /** Disposiciones a incluir (claves del universo); vacío = todas. */
  disposiciones?: string[]
  /** Versiones elegidas expresamente por caso (casoId → versionId); por defecto, la última verificable. */
  versionesElegidas?: Record<string, string>
}

export type EstadoElegibilidad =
  | 'elegible-tecnico'
  | 'elegible-parcial'
  | 'bloqueado-integridad'
  | 'no-disponible'

export const ETIQUETA_ELEGIBILIDAD: Record<EstadoElegibilidad, string> = {
  'elegible-tecnico': 'Elegible para reporte técnico',
  'elegible-parcial': 'Elegible parcialmente (sin comparación)',
  'bloqueado-integridad': 'Bloqueado por integridad del historial',
  'no-disponible': 'Sin versión técnica',
}

export interface FilaReporteOperacion {
  /** casoId del historial. */
  id: string
  naturaleza: Naturaleza
  creditoId: string | null
  identidadDocumentalId: string | null
  disposicionId: string
  etiquetaDisposicion: string
  periodoOperativo: string
  versionId: string | null
  numeroVersion: number | null
  fechaGuardadoLocal: string | null
  /** true si la versión usada es la última verificable del caso; false si se eligió otra; null sin versión. */
  esUltimaVerificable: boolean | null
  seleccionManual: boolean
  concepto: 'intereses-ordinarios'
  moneda: 'MXN'
  /** Importes en texto decimal a dos decimales. null = no disponible (nunca cero por omisión). */
  importeEstado: string | null
  importeBanco: string | null
  diferencia: string | null
  signo: 'positiva' | 'negativa' | 'cero' | null
  capitalBanco: string | null
  /** Siempre null: no existe regla contractual de capital independiente. */
  capitalEstadoIndependiente: null
  estadoCalculo: string | null
  estadoComparacion: string | null
  motivoNoComparable: string | null
  estadoElegibilidad: EstadoElegibilidad
  fuenteEstado: string | null
  fuenteBanco: string | null
  regla: { id: string; version: number } | null
  /** Referencias de la versión y evidencias agregadas después. */
  evidencia: string[]
  observaciones: number
  huellaCalculo: string | null
  huellaComparativo: string | null
  /** Versiones verificables del caso (para consulta diagnóstica). */
  versionesVerificables: { id: string; numero: number }[]
  advertencias: string[]
  bloqueos: string[]
}

export interface Subtotal {
  /** Suma exacta (texto); null si ninguna fila aporta. */
  suma: string | null
  filas: number
  de: number
}

export type Alcance = 'completo' | 'parcial' | 'indeterminado' | 'no-disponible'

export interface Consolidado {
  /** Intereses del Estado de todas las disposiciones calculadas (con o sin comparación). */
  interesesEstado: Subtotal
  /**
   * Intereses del Estado SOLO de las disposiciones comparables: misma población que interesesBanco y
   * diferencia, así Estado comparable − Banco comparable = diferencia (IT06, IT05-AUD-01).
   */
  interesesEstadoComparables: Subtotal
  interesesBanco: Subtotal
  diferencia: Subtotal
  capitalBanco: Subtotal
  alcance: Alcance
  /** Qué incluye cada subtotal, en palabras. */
  criterio: string[]
}

export interface Cobertura {
  universo: { disposiciones: string[]; fuente: string; confirmado: boolean }
  casosIdentificados: number
  casosCalculados: number
  casosComparables: number
  casosPendientes: number
  casosBloqueados: number
  casosConHistorialIncompleto: number
  coberturaDeterminable: boolean
  /** "2 de 2 (100 %)" solo si el universo está confirmado; null si no. No es una tasa financiera. */
  porcentajeCobertura: string | null
  observaciones: string[]
}

export type NivelExportacion = 'completa' | 'parcial' | 'restringida'

export interface ModeloReporteOperacion {
  tipo: 'operacion-mensual-tecnico'
  schemaVersion: 1
  titulo: string
  naturaleza: Naturaleza
  sujeto: { id: string; nombre: string; registro: string | null }
  periodo: { operativo: string; criterio: string }
  /** Fecha y hora local del navegador; no es un sello oficial. */
  generadoEn: string
  estadoValidacion: string
  filas: FilaReporteOperacion[]
  /** null cuando la exportación está restringida: solo vista de diagnóstico. */
  consolidado: Consolidado | null
  cobertura: Cobertura
  historial: { problemas: number; casosAfectados: string[]; bloqueado: string | null; versionesNoAtribuibles: boolean }
  advertencias: string[]
  pendientes: string[]
  fuentes: string[]
  exportabilidad: { nivel: NivelExportacion; motivos: string[] }
  conciliacionInstitucional: { maestro: string; contabilidad: string; validacionSafin: string }
}

interface Universo {
  nombre: string
  registro: string | null
  disposiciones: { clave: string; etiqueta: string }[]
  fuente: string
  confirmado: boolean
  advertencias: string[]
}

/** Sujetos disponibles por naturaleza (documental: identidades de los archivos; operación: créditos del prototipo). */
export function sujetosDisponibles(naturaleza: Naturaleza): { id: string; nombre: string }[] {
  if (naturaleza === 'documental') return IDENTIDADES_DOCUMENTALES.map((i) => ({ id: i.id, nombre: `${i.nombre} · ${i.registroShcp}` }))
  return CREDITOS.map((c) => ({ id: c.id, nombre: `${c.nombre} (demostración)` }))
}

function universo(naturaleza: Naturaleza, sujetoId: string): Universo | null {
  if (naturaleza === 'documental') {
    const i = identidadDocumental(sujetoId)
    if (!i) return null
    return {
      nombre: i.nombre,
      registro: i.registroShcp,
      disposiciones: i.hojas.map((h) => ({ clave: h, etiqueta: h })),
      fuente: `Hojas del financiamiento en ${i.archivo}: ${i.hojas.join(', ')}`,
      confirmado: true,
      advertencias: ['Datos de referencia documental (archivo del área); no validados por SAFIN.'],
    }
  }
  const c = creditoPorId(sujetoId)
  if (!c) return null
  return {
    nombre: c.nombre,
    registro: null,
    disposiciones: disposicionesOperativas(c).filas.map((f) => ({ clave: f.clave, etiqueta: f.numero })),
    fuente: 'Disposiciones identificadas en el prototipo (archivo fuente y datos de demostración)',
    confirmado: false,
    advertencias: ['Datos de demostración del prototipo: la identidad documental del crédito y sus correspondencias no están confirmadas.'],
  }
}

const suma = (vals: (string | null)[]): Subtotal => {
  const v = vals.filter((x): x is string => x !== null)
  return { suma: v.length ? sumaImportes(v) : null, filas: v.length, de: vals.length }
}

function fila(fuente: FuenteHistorial, sel: Seleccion, d: { clave: string; etiqueta: string }): FilaReporteOperacion {
  const contexto: ContextoFinanciero =
    sel.naturaleza === 'documental'
      ? { naturaleza: 'documental', creditoId: null, identidadDocumentalId: sel.sujetoId, disposicion: d.clave, periodoOperativo: sel.periodo }
      : { naturaleza: 'operacion', creditoId: sel.sujetoId, identidadDocumentalId: null, disposicion: d.clave, periodoOperativo: sel.periodo }
  const casoId = casoIdDe(contexto)
  const versiones = fuente.versionesDe(casoId)
  const bloqueo = fuente.bloqueoVersiones(casoId)
  const elegidaId = sel.versionesElegidas?.[casoId]
  const elegida: VersionTecnica | null = (elegidaId ? versiones.find((v) => v.id === elegidaId) : versiones.at(-1)) ?? null
  const base: FilaReporteOperacion = {
    id: casoId,
    naturaleza: sel.naturaleza,
    creditoId: contexto.creditoId,
    identidadDocumentalId: contexto.identidadDocumentalId,
    disposicionId: d.clave,
    etiquetaDisposicion: d.etiqueta,
    periodoOperativo: sel.periodo,
    versionId: null,
    numeroVersion: null,
    fechaGuardadoLocal: null,
    esUltimaVerificable: null,
    seleccionManual: false,
    concepto: 'intereses-ordinarios',
    moneda: 'MXN',
    importeEstado: null,
    importeBanco: null,
    diferencia: null,
    signo: null,
    capitalBanco: null,
    capitalEstadoIndependiente: null,
    estadoCalculo: null,
    estadoComparacion: null,
    motivoNoComparable: null,
    estadoElegibilidad: 'no-disponible',
    fuenteEstado: null,
    fuenteBanco: null,
    regla: null,
    evidencia: [],
    observaciones: 0,
    huellaCalculo: null,
    huellaComparativo: null,
    versionesVerificables: versiones.map((v) => ({ id: v.id, numero: v.version })),
    advertencias: [],
    bloqueos: [],
  }
  if (bloqueo)
    return {
      ...base,
      estadoElegibilidad: 'bloqueado-integridad',
      bloqueos: ['Historial incompleto: no es posible determinar con certeza la versión final de este caso.', bloqueo],
      advertencias: versiones.length ? [`Consulta diagnóstica: ${versiones.length} versión(es) verificable(s), excluidas de los consolidados.`] : [],
    }
  if (elegidaId && !elegida) return { ...base, bloqueos: ['La versión elegida no existe o no es verificable en este caso.'] }
  if (!elegida)
    return {
      ...base,
      bloqueos: [
        sel.naturaleza === 'operacion'
          ? 'Sin versión técnica guardada: el cálculo de la operación está bloqueado en Operación mensual (identidad, correspondencia, calendario o TIIE pendientes).'
          : 'Sin versión técnica guardada para esta disposición y periodo.',
      ],
    }
  const s = elegida.snapshot
  const ultima = versiones.at(-1)!.id === elegida.id
  const ev = fuente.evidenciasDe(elegida.id)
  const bancoOk = s.insumosBanco.intereses.disponibilidad === 'disponible'
  const comparable = s.comparacion.estado === 'disponible' && bancoOk
  return {
    ...base,
    versionId: elegida.id,
    numeroVersion: elegida.version,
    fechaGuardadoLocal: elegida.creadoEn,
    esUltimaVerificable: ultima,
    seleccionManual: !!elegidaId && !ultima,
    importeEstado: s.resultadoEstado.estado === 'calculado' ? s.resultadoEstado.valor : null,
    importeBanco: bancoOk ? s.insumosBanco.intereses.valor : null,
    diferencia: comparable ? s.comparacion.diferencia : null,
    signo: comparable ? s.comparacion.signo : null,
    capitalBanco: s.insumosBanco.capital.disponibilidad === 'disponible' ? s.insumosBanco.capital.valor : null,
    estadoCalculo: s.resultadoEstado.estado,
    estadoComparacion: s.comparacion.estado,
    motivoNoComparable: s.comparacion.motivo,
    estadoElegibilidad: s.resultadoEstado.estado !== 'calculado' ? 'no-disponible' : comparable ? 'elegible-tecnico' : 'elegible-parcial',
    fuenteEstado: s.resultadoArchivo?.referencia ?? (s.regla ? `Regla ${s.regla.id} v${s.regla.version}` : null),
    fuenteBanco: s.insumosBanco.intereses.referencia ?? s.insumosBanco.intereses.fuente,
    regla: s.regla ? { id: s.regla.id, version: s.regla.version } : null,
    evidencia: [...s.fuentes, ...(ev?.posteriores.map((p) => `${p.evidencia.descripcion}${p.evidencia.nombre ? `: ${p.evidencia.nombre}` : ''} (agregada después; archivo no almacenado si es local)`) ?? [])],
    observaciones: fuente.eventosDe(casoId).filter((e) => e.versionId === elegida.id && e.tipo === 'observacion').length,
    huellaCalculo: elegida.huellaCalculo,
    huellaComparativo: elegida.huellaComparativo,
    advertencias: [
      ...(!ultima ? [`Versión elegida expresamente: v${elegida.version} no es la última verificable (v${versiones.at(-1)!.version}).`] : []),
      ...(s.naturaleza === 'operacion' ? ['Operación del prototipo: datos de demostración.'] : []),
      ...(!comparable ? [`Comparación no disponible (${s.comparacion.motivo ?? s.comparacion.estado}): el importe propio no entra en subtotales comparables.`] : []),
    ],
  }
}

/** Construye el modelo del reporte. No escribe en el historial ni crea versiones. */
export function construirReporteOperacion(fuente: FuenteHistorial, sel: Seleccion, ahora: Date): ModeloReporteOperacion | null {
  const u = universo(sel.naturaleza, sel.sujetoId)
  if (!u || !/^\d{4}-(0[1-9]|1[0-2])$/.test(sel.periodo)) return null
  const estado = fuente.estado()
  const seleccionadas = sel.disposiciones?.length ? u.disposiciones.filter((d) => sel.disposiciones!.includes(d.clave)) : u.disposiciones
  const filas = seleccionadas.map((d) => fila(fuente, sel, d))
  const parcialSeleccion = seleccionadas.length < u.disposiciones.length

  const calculadas = filas.filter((f) => f.estadoElegibilidad === 'elegible-tecnico' || f.estadoElegibilidad === 'elegible-parcial')
  const comparables = filas.filter((f) => f.estadoElegibilidad === 'elegible-tecnico')
  const bloqueadas = filas.filter((f) => f.estadoElegibilidad === 'bloqueado-integridad')
  const pendientesFilas = filas.filter((f) => f.estadoElegibilidad === 'no-disponible')
  const determinable = u.confirmado && !estado.bloqueado && !estado.versionesNoAtribuibles

  const restriccion: string[] = []
  if (estado.bloqueado) restriccion.push(`Historial local no disponible: ${estado.bloqueado}`)
  if (estado.versionesNoAtribuibles) restriccion.push('El historial contiene versiones dañadas no atribuibles: no se puede asegurar qué casos están completos.')
  if (calculadas.length === 0) restriccion.push('No hay versiones técnicas elegibles para el universo y periodo seleccionados.')

  const alcance: Alcance =
    calculadas.length === 0
      ? 'no-disponible'
      : !u.confirmado
        ? 'indeterminado'
        : comparables.length === u.disposiciones.length && !parcialSeleccion
          ? 'completo'
          : 'parcial'
  const consolidado: Consolidado | null = restriccion.length
    ? null
    : {
        interesesEstado: { ...suma(calculadas.map((f) => f.importeEstado)), de: filas.length },
        interesesEstadoComparables: { ...suma(comparables.map((f) => f.importeEstado)), de: filas.length },
        interesesBanco: { ...suma(comparables.map((f) => f.importeBanco)), de: filas.length },
        diferencia: { ...suma(comparables.map((f) => f.diferencia)), de: filas.length },
        capitalBanco: suma(filas.map((f) => f.capitalBanco)),
        alcance,
        criterio: [
          `Intereses del Estado: ${calculadas.length} de ${filas.length} disposición(es) con cálculo (incluye las que no tienen comparación).`,
          `Base comparable: ${comparables.length} de ${filas.length} disposición(es) con cálculo e importe del banco válido; Estado comparable, Banco comparable y Diferencia usan exactamente esas disposiciones (Diferencia = Estado comparable − Banco comparable).`,
          'Capital solicitado por el banco: dato del banco, sin validación independiente; no se suma a intereses.',
          'Una versión por caso (la última verificable salvo elección expresa); nunca se suman versiones de una misma obligación.',
        ],
      }

  const casosAfectados = [...new Set(estado.problemas.map((p) => p.casoId).filter((c): c is string => !!c))]
  const advertencias = [
    LEYENDA_BORRADOR,
    ESTADO_TECNICO,
    'No validado por SAFIN.',
    'Sin integración contable institucional.',
    ...u.advertencias,
    'Capital: solo el importe solicitado por el banco; sin cálculo independiente del Estado.',
    ...(consolidado && consolidado.alcance !== 'completo' ? [`Consolidado ${consolidado.alcance === 'indeterminado' ? 'de cobertura indeterminada' : 'parcial'}: no es el total del financiamiento.`] : []),
    ...(parcialSeleccion ? ['Selección parcial de disposiciones.'] : []),
    ...(estado.problemas.length ? [`El historial local tiene ${estado.problemas.length} registro(s) no verificables; la cobertura puede ser incompleta.`] : []),
    ...(filas.some((f) => f.seleccionManual) ? ['Incluye versiones elegidas expresamente que no son la última verificable.'] : []),
  ]
  return {
    tipo: 'operacion-mensual-tecnico',
    schemaVersion: 1,
    titulo: 'Reporte de operación mensual · técnico',
    naturaleza: sel.naturaleza,
    sujeto: { id: sel.sujetoId, nombre: u.nombre, registro: u.registro },
    periodo: {
      operativo: sel.periodo,
      criterio: 'Mes operativo de revisión. No es el periodo contractual de devengo (cada versión conserva sus fechas), ni fecha de pago, ni mes contable; no se acumulan trimestres.',
    },
    generadoEn: ahora.toISOString(),
    estadoValidacion: `${LEYENDA_BORRADOR} · ${ESTADO_TECNICO}`,
    filas,
    consolidado,
    cobertura: {
      universo: { disposiciones: u.disposiciones.map((d) => d.clave), fuente: u.fuente, confirmado: u.confirmado },
      casosIdentificados: u.disposiciones.length,
      casosCalculados: calculadas.length,
      casosComparables: comparables.length,
      casosPendientes: pendientesFilas.length,
      casosBloqueados: bloqueadas.length,
      casosConHistorialIncompleto: bloqueadas.length,
      coberturaDeterminable: determinable,
      porcentajeCobertura: determinable
        ? `${comparables.length} de ${u.disposiciones.length} (${Math.round((comparables.length / u.disposiciones.length) * 1000) / 10} %)`
        : null,
      observaciones: [
        ...(u.confirmado ? [] : ['Universo total pendiente de confirmar: las disposiciones del prototipo no tienen correspondencia validada.']),
        ...(parcialSeleccion ? [`Se seleccionaron ${seleccionadas.length} de ${u.disposiciones.length} disposiciones del universo.`] : []),
      ],
    },
    historial: { problemas: estado.problemas.length, casosAfectados, bloqueado: estado.bloqueado, versionesNoAtribuibles: estado.versionesNoAtribuibles },
    advertencias,
    pendientes: [
      ...filas.filter((f) => f.bloqueos.length).map((f) => `${f.etiquetaDisposicion}: ${f.bloqueos[0]}`),
      ...filas.filter((f) => f.estadoElegibilidad === 'elegible-parcial').map((f) => `${f.etiquetaDisposicion}: comparación con el banco no disponible.`),
      'Correspondencia con el maestro mensual: pendiente de mapear y validar (ver matriz de conciliación).',
      'Conciliación contable institucional pendiente de integración y validación.',
      'Validación institucional de SAFIN: no disponible.',
    ],
    fuentes: [...new Set(filas.flatMap((f) => f.evidencia))].sort(),
    exportabilidad: {
      nivel: restriccion.length ? 'restringida' : alcance === 'completo' && !filas.some((f) => f.seleccionManual) ? 'completa' : 'parcial',
      motivos: restriccion.length
        ? restriccion
        : alcance === 'completo'
          ? ['Universo confirmado y todas las disposiciones comparables. Sigue siendo borrador técnico no oficial.']
          : ['Documento de trabajo: cobertura parcial o indeterminada; los subtotales se identifican como parciales.'],
    },
    conciliacionInstitucional: {
      maestro: 'Pendiente: la correspondencia con «02 Pagos Maestro Mes a Mes» no está confirmada.',
      contabilidad: 'No integrada: conciliación contable institucional pendiente de integración y validación.',
      validacionSafin: 'No disponible.',
    },
  }
}

/** Metadatos del documento (vista previa, PDF y portada de Excel) derivados del mismo modelo. Sin firmantes. */
export function metadatosReporte(m: ModeloReporteOperacion) {
  const fecha = new Date(m.generadoEn).toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })
  return {
    titulo: `${m.titulo} · ${m.sujeto.nombre}`,
    periodo: `Mes operativo ${m.periodo.operativo}`,
    corte: 'No aplica (revisión mensual por versión técnica; sin corte contable)',
    generado: `${fecha} (hora local del navegador; no es un sello oficial)`,
    fuente: m.naturaleza === 'documental' ? 'Historial técnico local · referencia documental (Excel del área)' : 'Historial técnico local · operación del prototipo (demostración)',
    estado: m.estadoValidacion,
    advertencias: m.advertencias,
    notasMetodologicas: [m.periodo.criterio, ...(m.consolidado?.criterio ?? []), 'Las cifras provienen de versiones técnicas guardadas y verificadas; el reporte no recalcula intereses.'],
  }
}
