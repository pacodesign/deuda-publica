/**
 * Operación mensual de un crédito DEMO (IT07): conecta el expediente contractual con el motor financiero.
 *
 *   Versión contractual DEMO → regla vigente + sobretasa vigente + TIIE simulada de la fecha de referencia
 *   → calendario (periodo, días, capital previsto) → saldo inicial del escenario → motor (calcularIntereses)
 *   → comparaciones Estado − Banco (intereses y capital) → snapshot de esquema 3.
 *
 * Continuidad: el saldo inicial del periodo k > 1 sale SOLO de la aplicación simulada explícita del periodo
 * k − 1 (evento «aplicación»). Una solicitud del banco no reduce el saldo. Sin aplicación, el periodo
 * siguiente se bloquea y se explica qué falta. Si una aplicación ya no coincide con el contrato vigente
 * (corrección histórica), los periodos posteriores quedan marcados como desactualizados.
 */
import { etiquetaFecha } from '@/utils/insumos'
import { compararImportes, mesDePeriodo, restarImportes } from '../operacion/calculo/amortizacion'
import { calcularIntereses, compararCapital, compararIntereses, contextoFinanciero, resultadoVigente } from '../operacion/calculo/motor'
import { construirSnapshot, type EntradaSnapshot, type SnapshotComparativo } from '../operacion/calculo/snapshot'
import type { ContextoCalculo, InsumoBancario, InsumoFinanciero, ResultadoCalculo } from '../operacion/calculo/tipos'
import { reglaDeVersion, planCapital, resolverSobretasaDemo, resolverTasaDemo, type ResolucionSobretasa, type ResolucionTasaDemo } from './contrato'
import type { EstadoSimulacion } from './almacen'
import type { CreditoDemo, DisposicionDemo, EventoAplicacion, PeriodoDemo, SolicitudBancariaDemo, VersionContratoDemo } from './tipos'

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const nombreMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`

/** Requisito de la simulación con lo que falta, por qué importa y dónde se corrige. */
export interface BloqueoSimulacion {
  id: string
  mensaje: string
  porQue: string
  donde: { etiqueta: string; destino: 'expediente-condiciones' | 'expediente-disposiciones' | 'expediente-calendario' | 'expediente-tasas' | 'periodo-anterior' | 'solicitud' }
}

export const ultimaVersion = (e: EstadoSimulacion, creditoId: string): VersionContratoDemo | null =>
  e.contratos.filter((v) => v.creditoId === creditoId).sort((a, b) => a.version - b.version).at(-1) ?? null

export const ultimaSolicitud = (e: EstadoSimulacion, creditoId: string, disposicion: string, periodo: string): SolicitudBancariaDemo | null =>
  e.solicitudes.filter((s) => s.creditoId === creditoId && s.disposicion === disposicion && s.periodo === periodo).sort((a, b) => a.version - b.version).at(-1) ?? null

/** Aplicaciones vigentes de una disposición (sin las revertidas), ordenadas por periodo. */
export function aplicacionesActivas(e: EstadoSimulacion, creditoId: string, disposicion: string): EventoAplicacion[] {
  const evs = e.aplicaciones.filter((a) => a.creditoId === creditoId && a.disposicion === disposicion)
  const revertidas = new Set(evs.filter((a) => a.tipo === 'reversion').map((a) => a.aplicacionRevertidaId))
  return evs.filter((a) => a.tipo === 'aplicacion' && !revertidas.has(a.id)).sort((a, b) => a.numeroPeriodo - b.numeroPeriodo)
}

export interface EstadoSaldo {
  estado: 'disponible' | 'requiere-aplicacion' | 'desactualizado' | 'no-disponible'
  valor: string | null
  origen: 'monto-dispuesto' | 'aplicacion-simulada' | 'no-disponible'
  aplicacionId: string | null
  motivo: string | null
}

export interface CadenaSaldos {
  /** Saldo inicial de cada periodo (1..n) según el escenario. */
  saldos: EstadoSaldo[]
  activas: EventoAplicacion[]
  /** Primer periodo cuya aplicación ya no coincide con el contrato vigente (corrección histórica), o null. */
  desactualizadaDesde: number | null
  motivoDesactualizacion: string | null
}

/**
 * Saldo inicial de cada periodo. Periodo 1: monto dispuesto. Periodo k: saldo posterior de la aplicación
 * simulada del periodo k − 1, si existe y sigue siendo coherente con el contrato vigente.
 */
export function cadenaSaldos(e: EstadoSimulacion, v: VersionContratoDemo, d: DisposicionDemo): CadenaSaldos {
  const n = d.periodos?.length ?? 0
  const activas = aplicacionesActivas(e, v.creditoId, d.clave)
  const plan = planCapital(v.configuracion.condiciones, d)
  const saldos: EstadoSaldo[] = []
  let desde: number | null = null
  let motivo: string | null = null
  let saldo: string | null = d.monto
  let origen: EstadoSaldo['origen'] = 'monto-dispuesto'
  let aplicacionId: string | null = null
  for (let k = 1; k <= n; k++) {
    const periodo = d.periodos![k - 1]
    if (desde !== null && k > desde) {
      saldos.push({ estado: 'desactualizado', valor: null, origen: 'no-disponible', aplicacionId: null, motivo: `Proyección desactualizada desde ${nombreMes(mesDePeriodo(d.periodos![desde - 1]))}: ${motivo} Revierte las aplicaciones simuladas desde la más reciente hasta ese periodo y vuelve a aplicarlas.` })
      continue
    }
    if (saldo === null) {
      const anterior = d.periodos![k - 2]
      saldos.push({
        estado: 'requiere-aplicacion',
        valor: null,
        origen: 'no-disponible',
        aplicacionId: null,
        motivo: `No es posible calcular ${nombreMes(mesDePeriodo(periodo))}: falta aplicar la amortización simulada de ${nombreMes(mesDePeriodo(anterior))}. El saldo inicial depende de ella; una solicitud del banco no reduce el saldo.`,
      })
      continue
    }
    saldos.push({ estado: 'disponible', valor: saldo, origen, aplicacionId, motivo: null })
    const app = activas.find((a) => a.numeroPeriodo === k)
    if (!app) {
      saldo = null
      continue
    }
    // Coherencia de la aplicación con el escenario y el contrato vigentes.
    const previsto = plan?.[k - 1] ?? null
    if (app.saldoAnterior !== saldo) {
      desde = k
      motivo = `la aplicación de ${nombreMes(app.periodo)} partió de un saldo de ${app.saldoAnterior} y el escenario vigente indica ${saldo}.`
    } else if (app.origenCapital === 'previsto' && app.capitalAplicado !== previsto) {
      desde = k
      motivo = `el capital previsto de ${nombreMes(app.periodo)} cambió (${app.capitalAplicado} aplicado; ${previsto ?? 'no calculable'} con el contrato vigente).`
    }
    saldo = app.saldoPosterior
    origen = 'aplicacion-simulada'
    aplicacionId = app.id
  }
  return { saldos, activas, desactualizadaDesde: desde, motivoDesactualizacion: motivo }
}

export interface PeriodoEvaluado {
  credito: CreditoDemo
  version: VersionContratoDemo | null
  disposicion: DisposicionDemo | null
  periodo: PeriodoDemo | null
  bloqueos: BloqueoSimulacion[]
  tasa: ResolucionTasaDemo
  sobretasa: ResolucionSobretasa
  saldo: EstadoSaldo
  capitalPrevisto: string | null
  saldoProyectado: string | null
  contexto: ContextoCalculo | null
  solicitud: SolicitudBancariaDemo | null
  bancoIntereses: InsumoBancario | null
  bancoCapital: InsumoBancario | null
  aplicacion: EventoAplicacion | null
  cadena: CadenaSaldos | null
  /**
   * Versión contractual en la que se registraron, tal como están hoy, los datos de ESTE periodo (fechas,
   * referencia de tasa) y de su disposición que lo afectan (fecha, monto, número de periodos). IT07-C: así
   * un cambio en otro periodo no invalida a este.
   */
  procedenciaPeriodo: number | null
}

/**
 * Procedencia efectiva de un periodo: la versión contractual más antigua desde la cual sus datos (y los de
 * su disposición que lo afectan) no han cambiado.
 */
export function procedenciaPeriodo(e: EstadoSimulacion, creditoId: string, clave: string, numero: number): number | null {
  const versiones = e.contratos.filter((v) => v.creditoId === creditoId).sort((a, b) => b.version - a.version)
  const clavePeriodo = (v: VersionContratoDemo) => {
    const d = v.configuracion.disposiciones.find((x) => x.clave === clave)
    const p = d?.periodos?.find((x) => x.numero === numero)
    return d && p ? JSON.stringify([d.fecha, d.monto, d.numeroPeriodos, p.inicio, p.fin, p.fechaPago, p.fechaReferenciaTasa]) : null
  }
  const actual = versiones[0] ? clavePeriodo(versiones[0]) : null
  if (actual === null) return null
  let prov = versiones[0].version
  for (const v of versiones.slice(1)) {
    if (clavePeriodo(v) !== actual) break
    prov = v.version
  }
  return prov
}

const pendiente = (id: string, etiqueta: string, unidad: InsumoFinanciero['unidad'], motivo: string): InsumoFinanciero => ({ id, etiqueta, valor: null, unidad, fuente: motivo, referencia: null, estadoFuente: 'pendiente' })
const sim = (id: string, etiqueta: string, valor: string, unidad: InsumoFinanciero['unidad'], fuente: string, referencia: string, fechaReferencia?: string): InsumoFinanciero => ({
  id,
  etiqueta,
  valor,
  unidad,
  fuente,
  referencia,
  estadoFuente: 'simulacion',
  ...(fechaReferencia ? { fechaReferencia } : {}),
})

function banco(s: SolicitudBancariaDemo | null, campo: 'intereses' | 'capital', ctx: ContextoCalculo): InsumoBancario | null {
  if (!s || s[campo] === null) return null
  return {
    id: campo === 'intereses' ? 'interesesBanco' : 'amortizacionBanco',
    etiqueta: campo === 'intereses' ? 'Intereses solicitados (simulados)' : 'Capital solicitado (simulado)',
    valor: s[campo],
    unidad: 'MXN',
    concepto: campo === 'intereses' ? 'intereses-ordinarios' : 'amortizacion',
    contexto: contextoFinanciero(ctx),
    fuente: 'Solicitud bancaria simulada',
    referencia: `${s.id}${s.referencia ? ` · ${s.referencia}` : ''}`,
    estadoFuente: 'simulacion',
  }
}

/** Evalúa crédito · disposición · mes con lo que realmente está configurado. No calcula intereses: eso es explícito. */
export function evaluarPeriodo(e: EstadoSimulacion, creditoId: string, clave: string | null, mes: string | null): PeriodoEvaluado | null {
  const credito = e.creditos.find((c) => c.id === creditoId)
  if (!credito) return null
  const version = ultimaVersion(e, creditoId)
  const vacio: PeriodoEvaluado = {
    credito,
    version,
    disposicion: null,
    periodo: null,
    bloqueos: [],
    tasa: { estado: 'no-aplica' },
    sobretasa: { estado: 'no-aplica' },
    saldo: { estado: 'no-disponible', valor: null, origen: 'no-disponible', aplicacionId: null, motivo: null },
    capitalPrevisto: null,
    saldoProyectado: null,
    contexto: null,
    solicitud: null,
    bancoIntereses: null,
    bancoCapital: null,
    aplicacion: null,
    cadena: null,
    procedenciaPeriodo: null,
  }
  if (!version)
    return {
      ...vacio,
      bloqueos: [{ id: 'contrato', mensaje: 'El crédito DEMO no tiene un contrato configurado.', porQue: 'Sin condiciones contractuales confirmadas no hay regla, tasa ni calendario que aplicar.', donde: { etiqueta: 'Configurar condiciones', destino: 'expediente-condiciones' } }],
    }
  const disposicion = version.configuracion.disposiciones.find((d) => d.clave === clave) ?? null
  if (!disposicion) return { ...vacio }
  if (!disposicion.periodos)
    return {
      ...vacio,
      disposicion,
      bloqueos: [{ id: 'calendario', mensaje: `La disposición ${disposicion.clave} no tiene calendario DEMO.`, porQue: 'Las fechas del periodo, los días y el capital previsto salen del calendario.', donde: { etiqueta: 'Generar calendario DEMO', destino: 'expediente-calendario' } }],
    }
  const periodo = disposicion.periodos.find((p) => mesDePeriodo(p) === mes) ?? null
  if (!periodo) return { ...vacio, disposicion }

  const c = version.configuracion.condiciones
  const cadena = cadenaSaldos(e, version, disposicion)
  const saldo = cadena.saldos[periodo.numero - 1]
  const plan = planCapital(c, disposicion)
  let capital = plan?.[periodo.numero - 1] ?? null
  const bloqueos: BloqueoSimulacion[] = []
  if (saldo.estado !== 'disponible')
    bloqueos.push({
      id: saldo.estado === 'desactualizado' ? 'proyeccion-desactualizada' : 'saldo',
      mensaje: saldo.motivo ?? 'Saldo no disponible.',
      porQue: 'Los intereses se calculan sobre el saldo inicial del periodo; sin una aplicación simulada explícita no se supone que el saldo disminuyó.',
      donde: { etiqueta: 'Ir al periodo anterior', destino: 'periodo-anterior' },
    })
  if (capital !== null && saldo.valor !== null && compararImportes(capital, saldo.valor) > 0) {
    bloqueos.push({ id: 'capital-excede', mensaje: `El capital previsto (${capital}) excede el saldo del escenario (${saldo.valor}).`, porQue: 'No se amortiza más del saldo ni se generan saldos negativos.', donde: { etiqueta: 'Revisar la amortización', destino: 'expediente-condiciones' } })
    capital = null
  }
  const tasa = resolverTasaDemo(e.tasas, c, periodo.fechaReferenciaTasa)
  if (tasa.estado === 'faltante')
    bloqueos.push({ id: 'tiie', mensaje: `No es posible calcular ${nombreMes(mesDePeriodo(periodo))}: falta la TIIE simulada correspondiente a la fecha de referencia ${etiquetaFecha(periodo.fechaReferenciaTasa)}.`, porQue: 'No se usa la TIIE de otro periodo, la última disponible ni un promedio.', donde: { etiqueta: 'Configurar TIIE', destino: 'expediente-tasas' } })
  const sobretasa = resolverSobretasaDemo(c, periodo)
  if (sobretasa.estado === 'sin-vigencia' || sobretasa.estado === 'cruza')
    bloqueos.push({ id: 'sobretasa', mensaje: sobretasa.motivo, porQue: 'La sobretasa aplicable depende de su vigencia; no se elige arbitrariamente.', donde: { etiqueta: 'Revisar sobretasas y política de vigencia', destino: 'expediente-condiciones' } })

  const regla = reglaDeVersion(credito, version)
  const provPeriodo = procedenciaPeriodo(e, credito.id, disposicion.clave, periodo.numero) ?? version.procedencia.disposiciones[disposicion.clave]
  const refContrato = (n: number) => `${credito.id} · contrato DEMO v${n}`
  const contexto: ContextoCalculo = {
    naturaleza: 'simulacion',
    creditoId: credito.id,
    identidadDocumentalId: null,
    disposicion: disposicion.clave,
    periodoOperativo: mesDePeriodo(periodo),
    inicio: sim('inicio', 'Inicio del periodo', periodo.inicio, 'fecha', 'Calendario DEMO', `${refContrato(provPeriodo)} · periodo ${periodo.numero}`),
    fin: sim('fin', 'Fin del periodo', periodo.fin, 'fecha', 'Calendario DEMO', `${refContrato(provPeriodo)} · periodo ${periodo.numero}`),
    saldoInicial:
      saldo.estado === 'disponible' && saldo.valor !== null
        ? sim('saldoInicial', 'Saldo inicial del periodo', saldo.valor, 'MXN', saldo.origen === 'monto-dispuesto' ? 'Monto dispuesto (contrato DEMO)' : 'Escenario DEMO · aplicación simulada', saldo.aplicacionId ?? `${refContrato(provPeriodo)} · monto dispuesto`)
        : pendiente('saldoInicial', 'Saldo inicial del periodo', 'MXN', saldo.motivo ?? 'Saldo no disponible.'),
    tiie:
      c.tipoTasa === 'fija'
        ? c.tasaFija
          ? sim('tasa-fija', 'Tasa fija contractual DEMO', c.tasaFija, 'porcentaje-anual', 'Contrato DEMO', refContrato(version.procedencia.reglaIntereses), credito.fechaContratacion)
          : pendiente('tasa-fija', 'Tasa fija contractual DEMO', 'porcentaje-anual', 'El contrato DEMO no tiene tasa fija configurada.')
        : tasa.estado === 'encontrada'
          ? sim('tiie', 'TIIE 28 simulada', tasa.tasa.valor, 'porcentaje-anual', tasa.tasa.fuente, tasa.tasa.id, tasa.tasa.fecha)
          : pendiente('tiie', 'TIIE 28 simulada', 'porcentaje-anual', tasa.estado === 'faltante' ? tasa.motivo : 'Sin tasa.'),
    sobretasa:
      c.tipoTasa === 'fija'
        ? sim('sobretasa', 'Sobretasa (no aplica: tasa fija)', '0', 'puntos-porcentuales', 'Contrato DEMO', refContrato(version.procedencia.reglaIntereses))
        : sobretasa.estado === 'encontrada'
          ? sim('sobretasa', 'Sobretasa vigente', sobretasa.valor, 'puntos-porcentuales', `Contrato DEMO · ${sobretasa.tramo.motivo}`, `${refContrato(sobretasa.tramo.registradoEnVersion)} · vigente desde ${sobretasa.tramo.vigenteDesde}`)
          : pendiente('sobretasa', 'Sobretasa vigente', 'puntos-porcentuales', sobretasa.estado === 'no-aplica' ? 'Sin sobretasa.' : sobretasa.motivo),
    diasFuente: null,
    regla,
    ubicacionDocumental: null,
  }
  const solicitud = ultimaSolicitud(e, credito.id, disposicion.clave, mesDePeriodo(periodo))
  return {
    credito,
    version,
    disposicion,
    periodo,
    bloqueos,
    tasa,
    sobretasa,
    saldo,
    capitalPrevisto: capital,
    saldoProyectado: capital !== null && saldo.valor !== null ? restarImportes(saldo.valor, capital) : null,
    contexto,
    solicitud,
    bancoIntereses: banco(solicitud, 'intereses', contexto),
    bancoCapital: banco(solicitud, 'capital', contexto),
    aplicacion: cadena.activas.find((a) => a.numeroPeriodo === periodo.numero) ?? null,
    cadena,
    procedenciaPeriodo: provPeriodo,
  }
}

/** Ejecuta el motor sobre el contexto del periodo (si hay bloqueos de la simulación, devuelve el bloqueo). */
export function calcularPeriodo(p: PeriodoEvaluado): ResultadoCalculo | null {
  if (!p.contexto) return null
  return calcularIntereses(p.contexto)
}

/** Entrada del snapshot (esquema 3) con el bloque de simulación: capital, saldo y procedencia. */
export function entradaSnapshot(p: PeriodoEvaluado, resultado: ResultadoCalculo): EntradaSnapshot | null {
  if (!p.contexto || !p.version || !p.disposicion || !p.periodo) return null
  const v = p.version
  const comparacionCapital = compararCapital(p.capitalPrevisto, p.bancoCapital, contextoFinanciero(p.contexto))
  return {
    contexto: p.contexto,
    resultado,
    bancoIntereses: p.bancoIntereses,
    bancoCapital: p.bancoCapital,
    simulacion: {
      creditoDemoId: p.credito.id,
      versionContrato: Math.max(v.procedencia.reglaIntereses, v.procedencia.amortizacion, p.procedenciaPeriodo ?? v.procedencia.disposiciones[p.disposicion.clave], p.sobretasa.estado === 'encontrada' ? p.sobretasa.tramo.registradoEnVersion : 0),
      procedencia: {
        reglaIntereses: v.procedencia.reglaIntereses,
        sobretasa: p.sobretasa.estado === 'encontrada' ? p.sobretasa.tramo.registradoEnVersion : null,
        calendario: p.procedenciaPeriodo ?? v.procedencia.disposiciones[p.disposicion.clave],
        amortizacion: v.procedencia.amortizacion,
      },
      periodo: { numero: p.periodo.numero, inicio: p.periodo.inicio, fin: p.periodo.fin, fechaPago: p.periodo.fechaPago, fechaReferenciaTasa: p.version.configuracion.condiciones.tipoTasa === 'fija' ? null : p.periodo.fechaReferenciaTasa },
      reglaAmortizacion: { esquema: v.configuracion.condiciones.esquema, numeroAmortizaciones: p.disposicion.numeroPeriodos, montoDispuesto: p.disposicion.monto },
      saldoInicial: { valor: p.saldo.valor, origen: p.saldo.origen, aplicacionId: p.saldo.aplicacionId },
      capitalPrevisto: p.capitalPrevisto,
      saldoProyectado: p.saldoProyectado,
      comparacionCapital,
      solicitudId: p.solicitud?.id ?? null,
      tasaReferenciaId: p.tasa.estado === 'encontrada' ? p.tasa.tasa.id : null,
    },
  }
}

/** Snapshot del estado actual del periodo, recalculado (para detectar revisiones desactualizadas y reportar). */
export function snapshotActual(p: PeriodoEvaluado): SnapshotComparativo | null {
  const r = calcularPeriodo(p)
  const entrada = r ? entradaSnapshot(p, r) : null
  return entrada ? construirSnapshot(entrada) : null
}

export { compararIntereses, resultadoVigente }

/** Por qué no se puede aplicar la amortización simulada del periodo (null si se puede). */
export function motivoNoAplicable(
  p: PeriodoEvaluado,
  opciones: { origen: 'previsto' | 'banco'; resultadoVigente: boolean; versionGuardadaId: string | null },
): string | null {
  if (!p.periodo || !p.disposicion || !p.version) return 'Selecciona una disposición y un periodo del calendario.'
  if (p.aplicacion) return `La amortización de ${nombreMes(mesDePeriodo(p.periodo))} ya se aplicó en el escenario (${p.aplicacion.id}); no se aplica dos veces.`
  if (p.saldo.estado !== 'disponible' || p.saldo.valor === null) return p.saldo.motivo ?? 'El saldo inicial no está disponible.'
  if (!opciones.resultadoVigente) return 'Calcula el periodo con las condiciones vigentes antes de aplicar la amortización.'
  if (!opciones.versionGuardadaId) return 'Guarda primero la versión técnica de este cálculo: la aplicación debe referenciar la revisión que la respalda.'
  const capital = opciones.origen === 'previsto' ? p.capitalPrevisto : (p.solicitud?.capital ?? null)
  if (capital === null) return opciones.origen === 'previsto' ? 'No hay capital previsto calculable para este periodo.' : 'La solicitud bancaria simulada no tiene capital.'
  if (compararImportes(capital, p.saldo.valor) > 0) return `El capital (${capital}) excede el saldo del escenario (${p.saldo.valor}): no se permiten saldos negativos.`
  return null
}

/** Datos del evento de aplicación (el repositorio le asigna id y fecha). */
export function eventoAplicacion(p: PeriodoEvaluado, origen: 'previsto' | 'banco', versionTecnicaId: string, huellaCalculo: string): Omit<EventoAplicacion, 'id' | 'creadoEn'> {
  const capital = origen === 'previsto' ? p.capitalPrevisto! : p.solicitud!.capital!
  return {
    tipo: 'aplicacion',
    creditoId: p.credito.id,
    disposicion: p.disposicion!.clave,
    periodo: mesDePeriodo(p.periodo!),
    numeroPeriodo: p.periodo!.numero,
    capitalAplicado: capital,
    origenCapital: origen,
    saldoAnterior: p.saldo.valor!,
    saldoPosterior: restarImportes(p.saldo.valor!, capital)!,
    versionTecnicaId,
    huellaCalculo,
    versionContrato: p.version!.version,
    aplicacionRevertidaId: null,
    motivo: null,
  }
}

/** Solo se revierte la aplicación más reciente de la disposición (reconstrucción controlada, en orden). */
export function motivoNoReversible(e: EstadoSimulacion, a: EventoAplicacion, motivo: string): string | null {
  const activas = aplicacionesActivas(e, a.creditoId, a.disposicion)
  if (!activas.some((x) => x.id === a.id)) return 'La aplicación ya fue revertida.'
  if (activas.at(-1)!.id !== a.id) return `Primero revierte la aplicación más reciente (${nombreMes(activas.at(-1)!.periodo)}): el escenario se reconstruye en orden.`
  if (motivo.trim().length < 3) return 'Indica el motivo de la reversión.'
  return null
}

/** Estado de configuración del crédito (nunca «autorizado» ni «aprobado»). */
export function estadoConfiguracion(e: EstadoSimulacion, creditoId: string): 'borrador' | 'incompleto' | 'configurado' | 'actualizado' {
  const n = e.contratos.filter((v) => v.creditoId === creditoId).length
  if (n === 0) return e.borradores.some((b) => b.creditoId === creditoId) ? 'incompleto' : 'borrador'
  return n === 1 ? 'configurado' : 'actualizado'
}

export interface PeriodoAfectado {
  disposicion: string
  mes: string
  cambios: string[]
  conRevision: boolean
  conAplicacion: boolean
}

/**
 * Periodos cuyo cálculo cambiaría si el borrador se confirma como nueva versión contractual: fechas, tasa,
 * sobretasa, regla o capital previsto. Sirve para advertir qué revisiones y proyecciones requerirán
 * recálculo; nada se modifica retroactivamente.
 */
export function impactoCambio(e: EstadoSimulacion, anterior: VersionContratoDemo, cfg: VersionContratoDemo['configuracion'], versionesGuardadas: Set<string>): PeriodoAfectado[] {
  const out: PeriodoAfectado[] = []
  const a = anterior.configuracion.condiciones
  const b = cfg.condiciones
  const reglaCambia = a.tipoTasa !== b.tipoTasa || a.tasaFija !== b.tasaFija || a.plantilla !== b.plantilla || a.convencionDias !== b.convencionDias
  for (const dNueva of cfg.disposiciones) {
    const dVieja = anterior.configuracion.disposiciones.find((x) => x.clave === dNueva.clave)
    const planA = dVieja ? planCapital(a, dVieja) : null
    const planB = planCapital(b, dNueva)
    for (const p of dNueva.periodos ?? []) {
      const mes = mesDePeriodo(p)
      const q = dVieja?.periodos?.find((x) => mesDePeriodo(x) === mes)
      const cambios: string[] = []
      if (!q) cambios.push('Periodo nuevo o con otro mes operativo.')
      else {
        if (q.inicio !== p.inicio || q.fin !== p.fin) cambios.push('Fechas del periodo')
        if (q.fechaReferenciaTasa !== p.fechaReferenciaTasa) cambios.push('Fecha de referencia de la tasa')
        const sa = resolverSobretasaDemo(a, q)
        const sb = resolverSobretasaDemo(b, p)
        const valor = (s: ResolucionSobretasa) => (s.estado === 'encontrada' ? s.valor : s.estado)
        if (valor(sa) !== valor(sb)) cambios.push(`Sobretasa (${valor(sa)} → ${valor(sb)})`)
        if (planA?.[q.numero - 1] !== planB?.[p.numero - 1]) cambios.push('Capital previsto')
        if (reglaCambia) cambios.push('Regla de intereses')
        if (dVieja && dVieja.monto !== dNueva.monto) cambios.push('Monto dispuesto (saldo inicial)')
      }
      if (cambios.length) {
        const caso = `simulacion|credito:${anterior.creditoId}|${dNueva.clave}|${mes}|intereses-ordinarios`
        out.push({ disposicion: dNueva.clave, mes, cambios, conRevision: versionesGuardadas.has(caso), conAplicacion: aplicacionesActivas(e, anterior.creditoId, dNueva.clave).some((x) => x.periodo === mes) })
      }
    }
  }
  return out
}

/** Saldo inicial y posterior PREVISTOS por el calendario (supuesto: se aplica la amortización prevista). */
export function saldosPrevistos(c: VersionContratoDemo['configuracion']['condiciones'], d: DisposicionDemo): { inicial: string; capital: string; posterior: string }[] | null {
  const plan = planCapital(c, d)
  if (!plan) return null
  let saldo = d.monto
  return plan.map((capital) => {
    const posterior = restarImportes(saldo, capital)!
    const fila = { inicial: saldo, capital, posterior }
    saldo = posterior
    return fila
  })
}
