/**
 * Modelo único del reporte de simulación DEMO (IT07) para pantalla, PDF y Excel. Los generadores solo dan
 * formato: ningún importe se recalcula fuera de aquí.
 *
 * Fuentes: versiones técnicas guardadas (historial de la simulación, una por caso: la última verificable),
 * eventos de aplicación simulada y el contrato vigente (para detectar revisiones desactualizadas y
 * excepciones). Reglas de agregación:
 * - Intereses y capital son flujos: se suman entre periodos.
 * - Los saldos NO se suman entre meses; se informa el saldo final de cada disposición.
 * - Diferencia = Estado comparable − Banco comparable, sobre la misma población (lección IT05-AUD-01).
 * - Un mes sin revisión no aporta cero: se reporta como faltante y la cobertura queda parcial.
 * - Una solicitud del banco nunca cuenta como pago; el capital aplicado sale solo de aplicaciones simuladas.
 */
import { sumaImportes } from '../operacion/calculo/motor'
import { mesDePeriodo } from '../operacion/calculo/amortizacion'
import type { RepositorioHistorial } from '../operacion/historial/repositorio'
import { casoIdDe, type VersionTecnica } from '../operacion/historial/tipos'
import type { EstadoSimulacion } from './almacen'
import { evaluarPeriodo, nombreMes, snapshotActual, ultimaVersion } from './operacion'
import { LEYENDA_SIMULACION, type CreditoDemo } from './tipos'

export type EstadoRevision = 'revisada' | 'sin-revision' | 'desactualizada' | 'historial-incompleto'
export const ETIQUETA_REVISION: Record<EstadoRevision, string> = {
  revisada: 'Revisión técnica registrada',
  'sin-revision': 'Sin revisión guardada',
  desactualizada: 'Revisión desactualizada (requiere recálculo)',
  'historial-incompleto': 'Historial incompleto',
}

export interface FilaMensualDemo {
  disposicion: string
  mes: string
  numero: number
  inicio: string
  fin: string
  revision: EstadoRevision
  versionId: string | null
  versionContrato: number | null
  regla: string | null
  tiie: string | null
  sobretasa: string | null
  tasaIntegrada: string | null
  saldoInicial: string | null
  interesesEstado: string | null
  interesesBanco: string | null
  diferenciaIntereses: string | null
  capitalPrevisto: string | null
  capitalBanco: string | null
  diferenciaCapital: string | null
  capitalAplicado: string | null
  saldoPosterior: string | null
  /** El saldo posterior viene de una aplicación simulada (escenario) o es proyectado (supuesto). */
  saldoPosteriorOrigen: 'escenario' | 'proyectado' | null
  observaciones: number
}

export interface Excepcion {
  tipo: 'sin-tasa' | 'sin-solicitud' | 'diferencia' | 'historial-desactualizado' | 'regla-incompleta' | 'sin-revision' | 'proyeccion-desactualizada'
  disposicion: string
  mes: string | null
  detalle: string
}

export const ETIQUETA_EXCEPCION: Record<Excepcion['tipo'], string> = {
  'sin-tasa': 'Mes sin tasa',
  'sin-solicitud': 'Solicitud faltante',
  diferencia: 'Diferencia Estado − Banco',
  'historial-desactualizado': 'Historial desactualizado',
  'regla-incompleta': 'Regla o condición incompleta',
  'sin-revision': 'Periodo sin revisión guardada',
  'proyeccion-desactualizada': 'Proyección desactualizada',
}

export interface ConsolidadoPeriodo {
  mes: string
  filas: number
  revisadas: number
  interesesEstado: string | null
  interesesBanco: string | null
  diferenciaIntereses: string | null
  capitalPrevisto: string | null
  capitalBanco: string | null
  diferenciaCapital: string | null
  capitalAplicado: string | null
  /** Saldo inicial y posterior del crédito en el mes (suma de disposiciones del MISMO mes); null si falta alguna. */
  saldoInicial: string | null
  saldoPosterior: string | null
  tasas: string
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
  total: {
    interesesEstado: string | null
    interesesEstadoComparables: string | null
    interesesBanco: string | null
    diferenciaIntereses: string | null
    comparablesIntereses: number
    capitalPrevisto: string | null
    capitalBanco: string | null
    diferenciaCapital: string | null
    capitalAplicado: string | null
    /** Saldo final por disposición (último mes del rango): nunca una suma entre meses. */
    saldoFinal: { disposicion: string; valor: string | null; origen: 'escenario' | 'proyectado' | null }[]
    saldoFinalCredito: string | null
  }
  cobertura: { revisadas: number; total: number; estado: 'completa' | 'parcial' | 'sin-datos' }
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

export function construirReporteDemo(e: EstadoSimulacion, historial: RepositorioHistorial, creditoId: string, desde: string, hasta: string): ModeloReporteDemo | null {
  const credito = e.creditos.find((c) => c.id === creditoId)
  if (!credito) return null
  const version = ultimaVersion(e, creditoId)
  const hist = historial.estado()
  const filas: FilaMensualDemo[] = []
  const excepciones: Excepcion[] = []
  for (const d of version?.configuracion.disposiciones ?? []) {
    for (const p of d.periodos ?? []) {
      const mes = mesDePeriodo(p)
      if (mes < desde || mes > hasta) continue
      const ev = evaluarPeriodo(e, creditoId, d.clave, mes)!
      const casoId = casoIdDe({ naturaleza: 'simulacion', creditoId, identidadDocumentalId: null, disposicion: d.clave, periodoOperativo: mes })
      const bloqueado = historial.bloqueoVersiones(casoId)
      const versiones = hist.versiones.filter((x) => x.casoId === casoId).sort((a, b) => a.version - b.version)
      const ultima: VersionTecnica | null = bloqueado ? null : (versiones.at(-1) ?? null)
      const s = ultima?.snapshot ?? null
      const actual = snapshotActual(ev)
      const desactualizada = !!(s && actual && actual.resultadoEstado.estado === 'calculado' && (s.huellaCalculo !== actual.huellaCalculo || s.simulacion?.capitalPrevisto !== actual.simulacion?.capitalPrevisto || s.simulacion?.saldoInicial.valor !== actual.simulacion?.saldoInicial.valor))
      const revision: EstadoRevision = bloqueado ? 'historial-incompleto' : !s ? 'sin-revision' : desactualizada ? 'desactualizada' : 'revisada'
      const parametro = (et: string) => s?.resultadoEstado.parametros.find((x) => x.etiqueta === et)?.valor ?? null
      const app = ev.aplicacion
      const sim = s?.simulacion ?? null
      filas.push({
        disposicion: d.clave,
        mes,
        numero: p.numero,
        inicio: p.inicio,
        fin: p.fin,
        revision,
        versionId: ultima?.id ?? null,
        versionContrato: sim?.versionContrato ?? null,
        regla: s?.regla ? `${s.regla.id} v${s.regla.version}` : null,
        tiie: parametro('TIIE') ?? parametro('Tasa fija'),
        sobretasa: parametro('Sobretasa'),
        tasaIntegrada: parametro('Tasa integrada'),
        saldoInicial: sim?.saldoInicial.valor ?? null,
        interesesEstado: s?.resultadoEstado.valor ?? null,
        interesesBanco: s?.insumosBanco.intereses.disponibilidad === 'disponible' ? s.insumosBanco.intereses.valor : null,
        diferenciaIntereses: s?.comparacion.diferencia ?? null,
        capitalPrevisto: sim?.capitalPrevisto ?? null,
        capitalBanco: s?.insumosBanco.capital.disponibilidad === 'disponible' ? s.insumosBanco.capital.valor : null,
        diferenciaCapital: sim?.comparacionCapital.diferencia ?? null,
        capitalAplicado: app?.capitalAplicado ?? null,
        saldoPosterior: app?.saldoPosterior ?? sim?.saldoProyectado ?? null,
        saldoPosteriorOrigen: app ? 'escenario' : sim?.saldoProyectado ? 'proyectado' : null,
        observaciones: ultima ? hist.eventos.filter((x) => x.versionId === ultima.id && x.tipo === 'observacion').length : 0,
      })
      // Excepciones del periodo.
      if (ev.tasa.estado === 'faltante') excepciones.push({ tipo: 'sin-tasa', disposicion: d.clave, mes, detalle: ev.tasa.motivo })
      if (ev.sobretasa.estado === 'cruza' || ev.sobretasa.estado === 'sin-vigencia') excepciones.push({ tipo: 'regla-incompleta', disposicion: d.clave, mes, detalle: ev.sobretasa.motivo })
      if (!ev.solicitud) excepciones.push({ tipo: 'sin-solicitud', disposicion: d.clave, mes, detalle: `No hay solicitud bancaria simulada para ${nombreMes(mes)}.` })
      if (revision === 'sin-revision') excepciones.push({ tipo: 'sin-revision', disposicion: d.clave, mes, detalle: `${nombreMes(mes)} no tiene versión técnica guardada: no aporta importes al consolidado.` })
      if (revision === 'desactualizada') excepciones.push({ tipo: 'historial-desactualizado', disposicion: d.clave, mes, detalle: `La última revisión de ${nombreMes(mes)} ya no coincide con el contrato, las tasas o el saldo vigentes: requiere recálculo.` })
      if (s?.comparacion.diferencia && s.comparacion.signo !== 'cero') excepciones.push({ tipo: 'diferencia', disposicion: d.clave, mes, detalle: `Intereses: Estado − Banco = ${s.comparacion.diferencia}.` })
      if (sim?.comparacionCapital.diferencia && sim.comparacionCapital.signo !== 'cero') excepciones.push({ tipo: 'diferencia', disposicion: d.clave, mes, detalle: `Capital: Estado − Banco = ${sim.comparacionCapital.diferencia}.` })
    }
    if (d.periodos?.length) {
      const cadena = evaluarPeriodo(e, creditoId, d.clave, mesDePeriodo(d.periodos[0]))?.cadena
      if (cadena?.desactualizadaDesde) excepciones.push({ tipo: 'proyeccion-desactualizada', disposicion: d.clave, mes: mesDePeriodo(d.periodos[cadena.desactualizadaDesde - 1]), detalle: cadena.motivoDesactualizacion ?? '' })
    } else excepciones.push({ tipo: 'regla-incompleta', disposicion: d.clave, mes: null, detalle: `La disposición ${d.clave} no tiene calendario.` })
  }
  if (!version) excepciones.push({ tipo: 'regla-incompleta', disposicion: '—', mes: null, detalle: 'El crédito DEMO no tiene contrato configurado.' })

  const meses = [...new Set(filas.map((f) => f.mes))].sort()
  const disposiciones = [...new Set(filas.map((f) => f.disposicion))]
  const comparables = filas.filter((f) => f.diferenciaIntereses !== null && f.revision !== 'historial-incompleto')
  const comparablesCapital = filas.filter((f) => f.diferenciaCapital !== null)
  const periodos: ConsolidadoPeriodo[] = meses.map((mes) => {
    const fs = filas.filter((f) => f.mes === mes)
    const conRev = fs.filter((f) => f.interesesEstado !== null)
    const completas = fs.length === disposiciones.length && fs.every((f) => f.saldoInicial !== null)
    return {
      mes,
      filas: fs.length,
      revisadas: conRev.length,
      interesesEstado: suma(conRev.map((f) => f.interesesEstado)),
      interesesBanco: suma(fs.filter((f) => f.diferenciaIntereses !== null).map((f) => f.interesesBanco)),
      diferenciaIntereses: suma(fs.map((f) => f.diferenciaIntereses)),
      capitalPrevisto: suma(conRev.map((f) => f.capitalPrevisto)),
      capitalBanco: suma(fs.filter((f) => f.diferenciaCapital !== null).map((f) => f.capitalBanco)),
      diferenciaCapital: suma(fs.map((f) => f.diferenciaCapital)),
      capitalAplicado: suma(fs.map((f) => f.capitalAplicado)),
      saldoInicial: completas ? suma(fs.map((f) => f.saldoInicial)) : null,
      saldoPosterior: completas && fs.every((f) => f.saldoPosterior !== null) ? suma(fs.map((f) => f.saldoPosterior)) : null,
      tasas: [...new Set(fs.map((f) => f.tasaIntegrada).filter(Boolean))].join(' · ') || '—',
    }
  })
  const revisadas = filas.filter((f) => f.revision === 'revisada' || f.revision === 'desactualizada').length
  const saldoFinal = disposiciones.map((d) => {
    const ult = filas.filter((f) => f.disposicion === d).at(-1)
    return { disposicion: d, valor: ult?.saldoPosterior ?? null, origen: ult?.saldoPosteriorOrigen ?? null }
  })
  const cobertura = { revisadas, total: filas.length, estado: filas.length === 0 ? ('sin-datos' as const) : revisadas === filas.length ? ('completa' as const) : ('parcial' as const) }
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
      interesesEstado: suma(filas.map((f) => f.interesesEstado)),
      interesesEstadoComparables: suma(comparables.map((f) => f.interesesEstado)),
      interesesBanco: suma(comparables.map((f) => f.interesesBanco)),
      diferenciaIntereses: suma(comparables.map((f) => f.diferenciaIntereses)),
      comparablesIntereses: comparables.length,
      capitalPrevisto: suma(filas.map((f) => f.capitalPrevisto)),
      capitalBanco: suma(comparablesCapital.map((f) => f.capitalBanco)),
      diferenciaCapital: suma(comparablesCapital.map((f) => f.diferenciaCapital)),
      capitalAplicado: suma(filas.map((f) => f.capitalAplicado)),
      saldoFinal,
      saldoFinalCredito: saldoFinal.every((s) => s.valor !== null) ? suma(saldoFinal.map((s) => s.valor)) : null,
    },
    cobertura,
    excepciones,
    advertencias: [
      LEYENDA_SIMULACION,
      'Crédito y contrato hipotéticos creados en el prototipo; no corresponden a obligaciones reales ni a registros de SAFIN o SHCP.',
      'TIIE del catálogo simulado (no son valores de Banxico). Fórmulas: plantillas configuradas para demostración.',
      'Una solicitud bancaria simulada no implica pago; el capital aplicado proviene solo de aplicaciones simuladas explícitas.',
      'Los saldos no se suman entre meses; los intereses y el capital sí, porque son flujos del periodo.',
      ...(cobertura.estado === 'parcial' ? [`Cobertura parcial: ${revisadas} de ${filas.length} periodo(s) con revisión guardada; los faltantes no se sustituyen por cero.`] : []),
    ],
  }
}
