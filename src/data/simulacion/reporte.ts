/**
 * Modelo único del reporte de simulación DEMO (IT07, correctivo IT07-C) para pantalla, PDF y Excel. Los
 * generadores solo dan formato: ningún importe ni criterio de elegibilidad se decide fuera de aquí.
 *
 * Fuentes: versiones técnicas guardadas (historial de la simulación; una por caso: la última verificable),
 * eventos de aplicación simulada y el contrato vigente. Es una operación de SOLO LECTURA.
 *
 * IT07-C · revisión histórica ≠ resultado vigente:
 * - Una revisión guardada es evidencia histórica inmutable; siempre se puede consultar.
 * - Solo es ELEGIBLE para los consolidados vigentes si se demuestra que sigue vigente: el escenario actual
 *   se evalúa sin bloqueos, el motor recalcula y el snapshot recalculado es idéntico (huella y contenido
 *   canónico) al guardado. Si no se puede demostrar (cálculo bloqueado, cadena de saldos desactualizada,
 *   historial dañado), NO es elegible (fail-closed): la imposibilidad de recalcular nunca prueba vigencia.
 * - Todas las agregaciones vigentes parten del mismo conjunto de filas elegibles; los comparables son un
 *   subconjunto suyo. Los importes no elegibles quedan en `historico` y en los vigentes valen null (no cero).
 *
 * Reglas de agregación:
 * - Intereses y capital son flujos: se suman entre periodos. Los saldos NO se suman entre meses.
 * - Diferencia = Estado comparable − Banco comparable, sobre la misma población (lección IT05-AUD-01).
 * - Capital aplicado vigente: solo aplicaciones coherentes con la cadena de saldos vigente.
 * - Una solicitud del banco nunca cuenta como pago.
 */
import { canonicoSnapshot, type SnapshotComparativo } from '../operacion/calculo/snapshot'
import { sumaImportes } from '../operacion/calculo/motor'
import { mesDePeriodo } from '../operacion/calculo/amortizacion'
import type { RepositorioHistorial } from '../operacion/historial/repositorio'
import { casoIdDe, type VersionTecnica } from '../operacion/historial/tipos'
import type { EstadoSimulacion } from './almacen'
import { evaluarPeriodo, nombreMes, snapshotActual, ultimaVersion, type PeriodoEvaluado } from './operacion'
import { LEYENDA_SIMULACION, type CreditoDemo } from './tipos'

// ---------- Política única de elegibilidad ----------

export type EstadoElegibilidad = 'vigente-elegible' | 'sin-revision' | 'desactualizada' | 'calculo-actual-bloqueado' | 'no-verificable' | 'historial-incompleto'

export const ETIQUETA_ELEGIBILIDAD: Record<EstadoElegibilidad, string> = {
  'vigente-elegible': 'Revisión vigente (elegible)',
  'sin-revision': 'Sin revisión guardada',
  desactualizada: 'Revisión desactualizada',
  'calculo-actual-bloqueado': 'Cálculo actual bloqueado: vigencia no demostrable',
  'no-verificable': 'Revisión no verificable',
  'historial-incompleto': 'Historial incompleto',
}

export interface ElegibilidadRevision {
  estado: EstadoElegibilidad
  /** Puede alimentar los consolidados vigentes. */
  elegible: boolean
  /** Elegible y con comparación de intereses disponible en la revisión. */
  comparableIntereses: boolean
  /** Elegible y con comparación de capital disponible en la revisión. */
  comparableCapital: boolean
  motivos: string[]
  /** Revisión histórica evaluada (la última verificable del caso), o null. */
  versionId: string | null
}

/**
 * Evalúa si la última revisión de un caso representa el resultado vigente. Función pura.
 * `actual` es el snapshot recalculado con las condiciones de hoy (null si no se pudo construir).
 */
export function evaluarElegibilidadRevisionDemo(e: {
  periodo: PeriodoEvaluado | null
  revision: VersionTecnica | null
  bloqueoHistorial: string | null
  actual: SnapshotComparativo | null
}): ElegibilidadRevision {
  const base = { comparableIntereses: false, comparableCapital: false, versionId: e.revision?.id ?? null }
  const no = (estado: EstadoElegibilidad, motivos: string[]): ElegibilidadRevision => ({ ...base, estado, elegible: false, motivos })
  if (e.bloqueoHistorial) return no('historial-incompleto', [e.bloqueoHistorial])
  if (!e.revision) return no('sin-revision', ['No hay una versión técnica guardada para este periodo: no aporta importes.'])
  const s = e.revision.snapshot
  const p = e.periodo
  if (!p || !p.contexto || !p.periodo || s.naturaleza !== 'simulacion' || !s.simulacion)
    return no('no-verificable', ['No se puede evaluar el escenario actual de este periodo (contrato, disposición o calendario no disponibles): la revisión no se considera vigente.'])
  if (s.contexto.creditoId !== p.credito.id || s.contexto.disposicion !== p.contexto.disposicion || s.contexto.periodoOperativo !== p.contexto.periodoOperativo)
    return no('no-verificable', ['La revisión no corresponde al mismo crédito, disposición y periodo.'])
  if (p.bloqueos.length || !e.actual || e.actual.resultadoEstado.estado !== 'calculado')
    return no('calculo-actual-bloqueado', [
      ...(p.bloqueos.length ? p.bloqueos.map((b) => b.mensaje) : ['El motor no puede recalcular el periodo con las condiciones vigentes.']),
      'Sin un cálculo vigente no se puede demostrar que la revisión siga vigente; sus cifras quedan como históricas.',
    ])
  const a = e.actual
  if (a.huellaComparativo !== s.huellaComparativo || canonicoSnapshot(a) !== canonicoSnapshot(s)) {
    const cambios: string[] = []
    if (a.huellaCalculo !== s.huellaCalculo) cambios.push('cambiaron insumos o regla del cálculo de intereses (saldo, fechas, tasa o su versión, sobretasa, regla)')
    if (a.simulacion!.capitalPrevisto !== s.simulacion.capitalPrevisto) cambios.push('cambió el capital previsto')
    if (a.simulacion!.saldoInicial.valor !== s.simulacion.saldoInicial.valor || a.simulacion!.saldoInicial.aplicacionId !== s.simulacion.saldoInicial.aplicacionId) cambios.push('cambió el saldo inicial o su origen')
    if (a.simulacion!.solicitudId !== s.simulacion.solicitudId) cambios.push('hay otra versión de la solicitud bancaria')
    if (a.simulacion!.tasaReferenciaId !== s.simulacion.tasaReferenciaId) cambios.push('cambió la versión de la TIIE simulada usada')
    if (!cambios.length) cambios.push('las condiciones vigentes producen un resultado o comparativo distinto')
    return no('desactualizada', [`La revisión ${e.revision.id.split('#')[1]} ya no corresponde al escenario vigente: ${cambios.join('; ')}. Recalcula y guarda una nueva versión.`])
  }
  return {
    ...base,
    estado: 'vigente-elegible',
    elegible: true,
    comparableIntereses: s.comparacion.estado === 'disponible' && s.comparacion.diferencia !== null,
    comparableCapital: s.simulacion.comparacionCapital.estado === 'disponible' && s.simulacion.comparacionCapital.diferencia !== null,
    motivos: [],
  }
}

// ---------- Modelo del reporte ----------

/** Importes de la última revisión guardada: evidencia histórica, se muestran pero no se suman si no es elegible. */
export interface ImportesRevision {
  saldoInicial: string | null
  interesesEstado: string | null
  interesesBanco: string | null
  diferenciaIntereses: string | null
  capitalPrevisto: string | null
  capitalBanco: string | null
  diferenciaCapital: string | null
  saldoProyectado: string | null
  tasaIntegrada: string | null
}

export interface FilaMensualDemo {
  disposicion: string
  mes: string
  numero: number
  inicio: string
  fin: string
  elegibilidad: ElegibilidadRevision
  versionId: string | null
  versionContrato: number | null
  regla: string | null
  tiie: string | null
  sobretasa: string | null
  /** Valores VIGENTES: null si la fila no es elegible (nunca cero). */
  tasaIntegrada: string | null
  saldoInicial: string | null
  interesesEstado: string | null
  interesesBanco: string | null
  diferenciaIntereses: string | null
  capitalPrevisto: string | null
  capitalBanco: string | null
  diferenciaCapital: string | null
  /** Capital de una aplicación simulada coherente con la cadena vigente. */
  capitalAplicado: string | null
  saldoPosterior: string | null
  saldoPosteriorOrigen: 'escenario' | 'proyectado' | null
  /** Importes de la revisión histórica (si existe), para consulta y diagnóstico. */
  historico: ImportesRevision | null
  /** Aplicación registrada para el periodo que ya no es coherente con el escenario vigente. */
  aplicacionHistorica: { id: string; capitalAplicado: string | null; saldoPosterior: string | null } | null
  observaciones: number
}

export interface Excepcion {
  tipo: 'sin-tasa' | 'sin-solicitud' | 'diferencia' | 'historial-desactualizado' | 'regla-incompleta' | 'sin-revision' | 'proyeccion-desactualizada' | 'revision-no-elegible'
  disposicion: string
  mes: string | null
  detalle: string
}

export const ETIQUETA_EXCEPCION: Record<Excepcion['tipo'], string> = {
  'sin-tasa': 'Mes sin tasa',
  'sin-solicitud': 'Solicitud faltante',
  diferencia: 'Diferencia Estado − Banco',
  'historial-desactualizado': 'Revisión desactualizada',
  'regla-incompleta': 'Regla o condición incompleta',
  'sin-revision': 'Periodo sin revisión guardada',
  'proyeccion-desactualizada': 'Proyección desactualizada',
  'revision-no-elegible': 'Revisión excluida (no verificable o bloqueada)',
}

export interface ConsolidadoPeriodo {
  mes: string
  filas: number
  /** Filas con revisión guardada (histórica). */
  historicas: number
  /** Filas elegibles (vigentes). */
  vigentes: number
  interesesEstado: string | null
  interesesBanco: string | null
  diferenciaIntereses: string | null
  capitalPrevisto: string | null
  capitalBanco: string | null
  diferenciaCapital: string | null
  capitalAplicado: string | null
  /** Saldo del crédito en el mes (suma de disposiciones del MISMO mes); null si falta alguna fila vigente. */
  saldoInicial: string | null
  saldoPosterior: string | null
  tasas: string
}

export type EstadoReporte = 'vigente-completo' | 'parcial' | 'con-desactualizadas' | 'historial-incompleto' | 'solo-diagnostico'
export const ETIQUETA_ESTADO_REPORTE: Record<EstadoReporte, string> = {
  'vigente-completo': 'Reporte DEMO vigente completo',
  parcial: 'Reporte DEMO parcial',
  'con-desactualizadas': 'Reporte con revisiones desactualizadas',
  'historial-incompleto': 'Historial incompleto',
  'solo-diagnostico': 'Solo diagnóstico',
}

export interface ModeloReporteDemo {
  leyenda: typeof LEYENDA_SIMULACION
  credito: CreditoDemo
  versionContrato: number | null
  desde: string
  hasta: string
  meses: string[]
  filas: FilaMensualDemo[]
  periodos: ConsolidadoPeriodo[]
  /** Totales VIGENTES: solo filas elegibles. */
  total: {
    interesesEstado: string | null
    interesesEstadoComparables: string | null
    interesesBanco: string | null
    diferenciaIntereses: string | null
    comparablesIntereses: number
    capitalPrevisto: string | null
    capitalBanco: string | null
    diferenciaCapital: string | null
    comparablesCapital: number
    capitalAplicado: string | null
    /** Saldo final por disposición (último mes del rango), solo de una cadena vigente. */
    saldoFinal: { disposicion: string; valor: string | null; origen: 'escenario' | 'proyectado' | null; ultimoHistorico: string | null }[]
    saldoFinalCredito: string | null
  }
  cobertura: {
    total: number
    historicas: number
    vigentes: number
    comparablesIntereses: number
    comparablesCapital: number
    excluidas: number
    estado: 'completa' | 'parcial' | 'sin-datos'
  }
  estado: EstadoReporte
  /** completa: totales vigentes completos · parcial: documento técnico con exclusiones · diagnostico: sin cifras vigentes. */
  exportabilidad: { nivel: 'completa' | 'parcial' | 'diagnostico'; motivo: string }
  excluidas: { disposicion: string; mes: string; estado: EstadoElegibilidad; motivos: string[]; versionId: string | null }[]
  excepciones: Excepcion[]
  advertencias: string[]
}

const suma = (xs: (string | null)[]) => {
  const v = xs.filter((x): x is string => x !== null)
  return v.length ? sumaImportes(v) : null
}

/** Meses del calendario con actividad (solicitud o revisión) para el rango por omisión. */
export function rangoPorOmision(e: EstadoSimulacion, historial: RepositorioHistorial, creditoId: string): { desde: string; hasta: string } | null {
  const v = ultimaVersion(e, creditoId)
  if (!v) return null
  const meses = v.configuracion.disposiciones.flatMap((d) => (d.periodos ?? []).map(mesDePeriodo)).sort()
  if (!meses.length) return null
  const activos = new Set([
    ...e.solicitudes.filter((s) => s.creditoId === creditoId).map((s) => s.periodo),
    ...historial.estado().versiones.filter((x) => x.contexto.creditoId === creditoId).map((x) => x.contexto.periodoOperativo),
  ])
  const conActividad = meses.filter((m) => activos.has(m))
  return { desde: meses[0], hasta: conActividad.at(-1) ?? meses[0] }
}

function importesDe(s: SnapshotComparativo): ImportesRevision {
  return {
    saldoInicial: s.simulacion?.saldoInicial.valor ?? null,
    interesesEstado: s.resultadoEstado.valor,
    interesesBanco: s.insumosBanco.intereses.disponibilidad === 'disponible' ? s.insumosBanco.intereses.valor : null,
    diferenciaIntereses: s.comparacion.diferencia,
    capitalPrevisto: s.simulacion?.capitalPrevisto ?? null,
    capitalBanco: s.insumosBanco.capital.disponibilidad === 'disponible' ? s.insumosBanco.capital.valor : null,
    diferenciaCapital: s.simulacion?.comparacionCapital.diferencia ?? null,
    saldoProyectado: s.simulacion?.saldoProyectado ?? null,
    tasaIntegrada: s.resultadoEstado.parametros.find((x) => x.etiqueta === 'Tasa integrada')?.valor ?? null,
  }
}

export function construirReporteDemo(e: EstadoSimulacion, historial: RepositorioHistorial, creditoId: string, desde: string, hasta: string): ModeloReporteDemo | null {
  const credito = e.creditos.find((c) => c.id === creditoId)
  if (!credito) return null
  const version = ultimaVersion(e, creditoId)
  const hist = historial.estado()
  const filas: FilaMensualDemo[] = []
  const excepciones: Excepcion[] = []
  let cadenaDesactualizadaEnRango = false
  for (const d of version?.configuracion.disposiciones ?? []) {
    for (const p of d.periodos ?? []) {
      const mes = mesDePeriodo(p)
      if (mes < desde || mes > hasta) continue
      const ev = evaluarPeriodo(e, creditoId, d.clave, mes)!
      const casoId = casoIdDe({ naturaleza: 'simulacion', creditoId, identidadDocumentalId: null, disposicion: d.clave, periodoOperativo: mes })
      const bloqueoHistorial = historial.bloqueoVersiones(casoId)
      // Una sola versión por caso: la última verificable (v1 y v2 nunca se suman juntas).
      const ultima = hist.versiones.filter((x) => x.casoId === casoId).sort((a, b) => a.version - b.version).at(-1) ?? null
      const actual = snapshotActual(ev)
      const eleg = evaluarElegibilidadRevisionDemo({ periodo: ev, revision: bloqueoHistorial ? null : ultima, bloqueoHistorial, actual })
      const s = bloqueoHistorial ? null : (ultima?.snapshot ?? null)
      const h = s ? importesDe(s) : null
      const parametro = (et: string) => s?.resultadoEstado.parametros.find((x) => x.etiqueta === et)?.valor ?? null
      // Aplicación del periodo: vigente solo si la cadena es coherente hasta este periodo.
      const desdeDesact = ev.cadena?.desactualizadaDesde ?? null
      if (desdeDesact !== null && p.numero >= desdeDesact) cadenaDesactualizadaEnRango = true
      const appVigente = ev.aplicacion && (desdeDesact === null || ev.aplicacion.numeroPeriodo < desdeDesact) ? ev.aplicacion : null
      const appHistorica = ev.aplicacion && !appVigente ? ev.aplicacion : null
      const v = (x: string | null | undefined) => (eleg.elegible ? (x ?? null) : null)
      filas.push({
        disposicion: d.clave,
        mes,
        numero: p.numero,
        inicio: p.inicio,
        fin: p.fin,
        elegibilidad: eleg,
        versionId: ultima && !bloqueoHistorial ? ultima.id : null,
        versionContrato: s?.simulacion?.versionContrato ?? null,
        regla: s?.regla ? `${s.regla.id} v${s.regla.version}` : null,
        tiie: parametro('TIIE') ?? parametro('Tasa fija'),
        sobretasa: parametro('Sobretasa'),
        tasaIntegrada: v(h?.tasaIntegrada),
        saldoInicial: v(h?.saldoInicial),
        interesesEstado: v(h?.interesesEstado),
        interesesBanco: eleg.comparableIntereses ? h!.interesesBanco : null,
        diferenciaIntereses: eleg.comparableIntereses ? h!.diferenciaIntereses : null,
        capitalPrevisto: v(h?.capitalPrevisto),
        capitalBanco: eleg.comparableCapital ? h!.capitalBanco : null,
        diferenciaCapital: eleg.comparableCapital ? h!.diferenciaCapital : null,
        capitalAplicado: appVigente?.capitalAplicado ?? null,
        saldoPosterior: eleg.elegible ? (appVigente?.saldoPosterior ?? h?.saldoProyectado ?? null) : null,
        saldoPosteriorOrigen: eleg.elegible ? (appVigente ? 'escenario' : h?.saldoProyectado ? 'proyectado' : null) : null,
        historico: h,
        aplicacionHistorica: appHistorica ? { id: appHistorica.id, capitalAplicado: appHistorica.capitalAplicado, saldoPosterior: appHistorica.saldoPosterior } : null,
        observaciones: ultima ? hist.eventos.filter((x) => x.versionId === ultima.id && x.tipo === 'observacion').length : 0,
      })
      // Excepciones del periodo.
      if (ev.tasa.estado === 'faltante') excepciones.push({ tipo: 'sin-tasa', disposicion: d.clave, mes, detalle: ev.tasa.motivo })
      if (ev.sobretasa.estado === 'cruza' || ev.sobretasa.estado === 'sin-vigencia') excepciones.push({ tipo: 'regla-incompleta', disposicion: d.clave, mes, detalle: ev.sobretasa.motivo })
      if (!ev.solicitud) excepciones.push({ tipo: 'sin-solicitud', disposicion: d.clave, mes, detalle: `No hay solicitud bancaria simulada para ${nombreMes(mes)}.` })
      if (eleg.estado === 'sin-revision') excepciones.push({ tipo: 'sin-revision', disposicion: d.clave, mes, detalle: `${nombreMes(mes)} no tiene versión técnica guardada: no aporta importes al consolidado.` })
      if (eleg.estado === 'desactualizada') excepciones.push({ tipo: 'historial-desactualizado', disposicion: d.clave, mes, detalle: eleg.motivos.join(' ') })
      if (eleg.estado === 'calculo-actual-bloqueado' || eleg.estado === 'no-verificable' || eleg.estado === 'historial-incompleto')
        excepciones.push({ tipo: 'revision-no-elegible', disposicion: d.clave, mes, detalle: `${ETIQUETA_ELEGIBILIDAD[eleg.estado]}: ${eleg.motivos.join(' ')}` })
      if (eleg.comparableIntereses && s!.comparacion.signo !== 'cero') excepciones.push({ tipo: 'diferencia', disposicion: d.clave, mes, detalle: `Intereses: Estado − Banco = ${s!.comparacion.diferencia}.` })
      if (eleg.comparableCapital && s!.simulacion!.comparacionCapital.signo !== 'cero') excepciones.push({ tipo: 'diferencia', disposicion: d.clave, mes, detalle: `Capital: Estado − Banco = ${s!.simulacion!.comparacionCapital.diferencia}.` })
    }
    if (d.periodos?.length) {
      const cadena = evaluarPeriodo(e, creditoId, d.clave, mesDePeriodo(d.periodos[0]))?.cadena
      if (cadena?.desactualizadaDesde) excepciones.push({ tipo: 'proyeccion-desactualizada', disposicion: d.clave, mes: mesDePeriodo(d.periodos[cadena.desactualizadaDesde - 1]), detalle: cadena.motivoDesactualizacion ?? '' })
    } else excepciones.push({ tipo: 'regla-incompleta', disposicion: d.clave, mes: null, detalle: `La disposición ${d.clave} no tiene calendario.` })
  }
  if (!version) excepciones.push({ tipo: 'regla-incompleta', disposicion: '—', mes: null, detalle: 'El crédito DEMO no tiene contrato configurado.' })

  // Conjunto base de todas las agregaciones vigentes.
  const elegibles = filas.filter((f) => f.elegibilidad.elegible)
  const compInt = elegibles.filter((f) => f.elegibilidad.comparableIntereses)
  const compCap = elegibles.filter((f) => f.elegibilidad.comparableCapital)
  const meses = [...new Set(filas.map((f) => f.mes))].sort()
  const disposiciones = [...new Set(filas.map((f) => f.disposicion))]
  const periodos: ConsolidadoPeriodo[] = meses.map((mes) => {
    const fs = filas.filter((f) => f.mes === mes)
    const el = fs.filter((f) => f.elegibilidad.elegible)
    const completas = el.length === disposiciones.length && el.length === fs.length
    return {
      mes,
      filas: fs.length,
      historicas: fs.filter((f) => f.historico !== null).length,
      vigentes: el.length,
      interesesEstado: suma(el.map((f) => f.interesesEstado)),
      interesesBanco: suma(el.filter((f) => f.elegibilidad.comparableIntereses).map((f) => f.interesesBanco)),
      diferenciaIntereses: suma(el.filter((f) => f.elegibilidad.comparableIntereses).map((f) => f.diferenciaIntereses)),
      capitalPrevisto: suma(el.map((f) => f.capitalPrevisto)),
      capitalBanco: suma(el.filter((f) => f.elegibilidad.comparableCapital).map((f) => f.capitalBanco)),
      diferenciaCapital: suma(el.filter((f) => f.elegibilidad.comparableCapital).map((f) => f.diferenciaCapital)),
      capitalAplicado: suma(fs.map((f) => f.capitalAplicado)),
      saldoInicial: completas ? suma(el.map((f) => f.saldoInicial)) : null,
      saldoPosterior: completas && el.every((f) => f.saldoPosterior !== null) ? suma(el.map((f) => f.saldoPosterior)) : null,
      tasas: [...new Set(el.map((f) => f.tasaIntegrada).filter(Boolean))].join(' · ') || '—',
    }
  })
  const historicas = filas.filter((f) => f.historico !== null).length
  const excluidas = filas.filter((f) => !f.elegibilidad.elegible)
  const saldoFinal = disposiciones.map((d) => {
    const ult = filas.filter((f) => f.disposicion === d).at(-1)
    const ultimoHistorico = ult?.aplicacionHistorica?.saldoPosterior ?? (ult && !ult.elegibilidad.elegible ? (ult.historico?.saldoProyectado ?? null) : null)
    return { disposicion: d, valor: ult?.saldoPosterior ?? null, origen: ult?.saldoPosteriorOrigen ?? null, ultimoHistorico }
  })
  const completa = filas.length > 0 && elegibles.length === filas.length && !cadenaDesactualizadaEnRango
  const cobertura = {
    total: filas.length,
    historicas,
    vigentes: elegibles.length,
    comparablesIntereses: compInt.length,
    comparablesCapital: compCap.length,
    excluidas: excluidas.length,
    estado: filas.length === 0 ? ('sin-datos' as const) : completa ? ('completa' as const) : ('parcial' as const),
  }
  const hayDesact = excluidas.some((f) => ['desactualizada', 'calculo-actual-bloqueado', 'no-verificable'].includes(f.elegibilidad.estado))
  const estado: EstadoReporte =
    elegibles.length === 0
      ? 'solo-diagnostico'
      : completa
        ? 'vigente-completo'
        : hayDesact
          ? 'con-desactualizadas'
          : excluidas.some((f) => f.elegibilidad.estado === 'historial-incompleto')
            ? 'historial-incompleto'
            : 'parcial'
  const exportabilidad =
    elegibles.length === 0
      ? { nivel: 'diagnostico' as const, motivo: 'No hay revisiones vigentes en el rango: no se exporta un reporte financiero; consulta el historial y los pendientes.' }
      : completa
        ? { nivel: 'completa' as const, motivo: 'Todas las mensualidades del rango tienen una revisión vigente.' }
        : { nivel: 'parcial' as const, motivo: `Consolidado parcial: ${excluidas.length} de ${filas.length} mensualidad(es) excluida(s) por no tener una revisión vigente.` }
  return {
    leyenda: LEYENDA_SIMULACION,
    credito,
    versionContrato: version?.version ?? null,
    desde,
    hasta,
    meses,
    filas,
    periodos,
    total: {
      interesesEstado: suma(elegibles.map((f) => f.interesesEstado)),
      interesesEstadoComparables: suma(compInt.map((f) => f.interesesEstado)),
      interesesBanco: suma(compInt.map((f) => f.interesesBanco)),
      diferenciaIntereses: suma(compInt.map((f) => f.diferenciaIntereses)),
      comparablesIntereses: compInt.length,
      capitalPrevisto: suma(elegibles.map((f) => f.capitalPrevisto)),
      capitalBanco: suma(compCap.map((f) => f.capitalBanco)),
      diferenciaCapital: suma(compCap.map((f) => f.diferenciaCapital)),
      comparablesCapital: compCap.length,
      capitalAplicado: suma(filas.map((f) => f.capitalAplicado)),
      saldoFinal,
      saldoFinalCredito: saldoFinal.length && saldoFinal.every((s) => s.valor !== null) ? suma(saldoFinal.map((s) => s.valor)) : null,
    },
    cobertura,
    estado,
    exportabilidad,
    excluidas: excluidas.map((f) => ({ disposicion: f.disposicion, mes: f.mes, estado: f.elegibilidad.estado, motivos: f.elegibilidad.motivos, versionId: f.versionId })),
    excepciones,
    advertencias: [
      LEYENDA_SIMULACION,
      ...(estado !== 'vigente-completo' ? [`${ETIQUETA_ESTADO_REPORTE[estado]}: ${exportabilidad.motivo}`] : []),
      ...(excluidas.length && elegibles.length ? ['Consolidado parcial: se excluyeron revisiones desactualizadas, no verificables o faltantes. No es el importe definitivo del crédito.'] : []),
      'Crédito y contrato hipotéticos creados en el prototipo; no corresponden a obligaciones reales ni a registros de SAFIN o SHCP.',
      'TIIE del catálogo simulado (no son valores de Banxico). Fórmulas: plantillas configuradas para demostración.',
      'Una solicitud bancaria simulada no implica pago; el capital aplicado proviene solo de aplicaciones simuladas explícitas y vigentes.',
      'Los saldos no se suman entre meses; los intereses y el capital sí, porque son flujos del periodo.',
    ],
  }
}
