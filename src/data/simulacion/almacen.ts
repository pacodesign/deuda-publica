/**
 * Almacén local de la simulación DEMO (IT07). Clave propia en localStorage, separada del historial técnico
 * documental: `deuda-proto:simulacion:v1`. Las versiones técnicas de la simulación usan el repositorio de
 * historial de IT04 con otra clave (`deuda-proto:simulacion-historial:v1`) y solo admiten naturaleza
 * 'simulacion'.
 *
 * Integridad (mismo criterio que IT04-C):
 * - Cada registro se valida al leer; los dañados se reportan, no se usan y se conservan tal cual al escribir.
 * - Los IDs presentes, válidos o no, quedan reservados.
 * - Fail-closed: un crédito con registros dañados queda en solo lectura; si un registro dañado no se puede
 *   atribuir a un crédito, toda la simulación queda en solo lectura.
 * - Las versiones contractuales, tasas, solicitudes y aplicaciones solo se agregan: nunca se reescriben.
 *   El único registro reemplazable es el borrador de configuración (aún no es una versión).
 * - Si el almacén cambió entre la lectura y la escritura (otra pestaña), no se escribe.
 *
 * localStorage no ofrece persistencia institucional, acceso multiusuario, seguridad criptográfica ni
 * transacciones: es solo el almacenamiento de este navegador.
 */
import { importeMXN, validarFecha } from '@/utils/insumos'
import { generarPeriodos } from '../operacion/calculo/amortizacion'
import { importeCanonico } from '../operacion/calculo/normalizacion'
import { congelar } from '../operacion/calculo/canonico'
import { crearRepositorioHistorial, almacenLocal, type Almacen, type RepositorioHistorial } from '../operacion/historial/repositorio'
import { PATRON_ID_DEMO, prepararVersion, tasaValida, validarConfiguracion } from './contrato'
import { aplicacionesActivas } from './operacion'
import {
  AUTOR_SIMULACION,
  FUENTE_TIIE_SIMULADA,
  TIPOS_FINANCIAMIENTO,
  type ConfiguracionDemo,
  type CreditoDemo,
  type DocumentoContrato,
  type DocumentoLocal,
  type EventoAplicacion,
  type ProblemaSimulacion,
  type SolicitudBancariaDemo,
  type TasaReferenciaDemo,
  type VersionContratoDemo,
} from './tipos'
import { claveAlmacen, notificarPrueba } from '@/pruebas/espacio'

export const CLAVE_SIMULACION = claveAlmacen('deuda-proto:simulacion:v1')
export const CLAVE_HISTORIAL_SIMULACION = claveAlmacen('deuda-proto:simulacion-historial:v1')
export const FORMATO_SIMULACION = 'simulacion-operativa-demo'
export const SCHEMA_SIMULACION = 1
export { AUTOR_SIMULACION }

const COLECCIONES = ['creditos', 'borradores', 'contratos', 'tasas', 'solicitudes', 'aplicaciones', 'documentos'] as const
type Coleccion = (typeof COLECCIONES)[number]

export interface BorradorDemo {
  creditoId: string
  /** Versión contractual de la que parte (null: antes de la v1). */
  basadoEnVersion: number | null
  configuracion: ConfiguracionDemo
  actualizadoEn: string
}

export interface EstadoSimulacion {
  creditos: CreditoDemo[]
  borradores: BorradorDemo[]
  contratos: VersionContratoDemo[]
  tasas: TasaReferenciaDemo[]
  solicitudes: SolicitudBancariaDemo[]
  aplicaciones: EventoAplicacion[]
  documentos: DocumentoContrato[]
  problemas: ProblemaSimulacion[]
  persistente: boolean
  /** No se puede escribir nada (almacén ilegible, dañado o con registros no atribuibles). */
  bloqueado: string | null
  /** Créditos con registros dañados: solo lectura. */
  creditosBloqueados: string[]
  /** Todos los IDs presentes en el almacén (válidos o no). */
  idsOcupados: Set<string>
}

export type Resultado<T> = { ok: true; valor: T } | { ok: false; motivo: string; errores?: Record<string, string> }

// ---------- Validación de registros (datos no confiables) ----------

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const esFecha = (x: unknown): x is string => typeof x === 'string' && validarFecha(x).estado === 'valido'
const esFechaHora = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(x) && !Number.isNaN(Date.parse(x))
const CONTROL = /[\u0000-\u001f\u007f]/
const esTexto = (x: unknown, max: number, vacio = false) => typeof x === 'string' && x.length <= max && !CONTROL.test(x) && (vacio || x.trim().length > 0)
/** Importe canónico a dos decimales (como lo guarda la simulación): sin signo ni ceros a la izquierda. */
const esImporte2 = (x: unknown) => typeof x === 'string' && /^(0|[1-9]\d*)\.\d{2}$/.test(x) && importeMXN(x) !== null
const esImporteONulo = (x: unknown) => x === null || esImporte2(x)
const esEntero = (x: unknown, min: number, max: number) => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
const claves = (o: Record<string, unknown>, lista: string[]) => Object.keys(o).sort().join() === [...lista].sort().join()

function problemaDocumento(d: unknown): string | null {
  if (d === null) return null
  if (!esObjeto(d) || !claves(d, ['nombre', 'tipo', 'kb']) || !esTexto(d.nombre, 255) || !esTexto(d.tipo, 100, true) || !esEntero(d.kb, 0, 10_000_000)) return 'Documento local no válido.'
  return null
}

function problemaCredito(r: Record<string, unknown>): string | null {
  const campos = ['id', 'nombre', 'acreedor', 'tipoFinanciamiento', 'moneda', 'descripcion', 'referenciaContractual', 'fechaContratacion', 'fechaVencimiento', 'montoContratado', 'fechaPrimeraDisposicion', 'tipoTasa', 'periodicidad', 'numeroDisposiciones', 'naturaleza', 'creadoEn']
  if (!claves(r, campos)) return 'Campos del crédito no reconocidos.'
  if (typeof r.id !== 'string' || !PATRON_ID_DEMO.test(r.id)) return 'Identificador DEMO no válido.'
  if (r.naturaleza !== 'simulacion' || r.moneda !== 'MXN' || r.periodicidad !== 'mensual') return 'Naturaleza, moneda o periodicidad no admitidas.'
  if (!esTexto(r.nombre, 120) || !esTexto(r.acreedor, 80) || !esTexto(r.descripcion, 500, true) || !esTexto(r.referenciaContractual, 80, true)) return 'Textos del crédito no válidos.'
  if (!TIPOS_FINANCIAMIENTO.includes(r.tipoFinanciamiento as never)) return 'Tipo de financiamiento no válido.'
  if (!esFecha(r.fechaContratacion) || !esFecha(r.fechaVencimiento) || !esFecha(r.fechaPrimeraDisposicion) || r.fechaVencimiento <= r.fechaContratacion) return 'Fechas del crédito no válidas.'
  if (!esImporte2(r.montoContratado) || (r.montoContratado as string) === '0.00') return 'Monto contratado no válido.'
  if (r.tipoTasa !== 'variable' && r.tipoTasa !== 'fija') return 'Tipo de tasa no válido.'
  if (!esEntero(r.numeroDisposiciones, 1, 10) || !esFechaHora(r.creadoEn)) return 'Datos del crédito no válidos.'
  return null
}

function problemaConfiguracion(cfg: unknown): string | null {
  if (!esObjeto(cfg) || !claves(cfg, ['condiciones', 'disposiciones']) || !esObjeto(cfg.condiciones) || !Array.isArray(cfg.disposiciones)) return 'Configuración no válida.'
  const c = cfg.condiciones
  if (!claves(c, ['tipoTasa', 'tasaReferencia', 'tasaFija', 'plantilla', 'convencionDias', 'esquema', 'politicaVigencia', 'sobretasas'])) return 'Condiciones con campos no reconocidos.'
  if ((c.tipoTasa !== 'variable' && c.tipoTasa !== 'fija') || c.tasaReferencia !== 'TIIE28') return 'Tipo de tasa no válido.'
  if (c.tasaFija !== null && (typeof c.tasaFija !== 'string' || tasaValida(c.tasaFija) === null)) return 'Tasa fija no válida.'
  if (c.plantilla !== 'interes-simple-act-360' && c.plantilla !== 'interes-simple-act-365') return 'Plantilla de intereses no admitida.'
  if (c.convencionDias !== 'fin-menos-inicio-mas-uno' && c.convencionDias !== 'fin-menos-inicio') return 'Convención de días no admitida.'
  if (c.esquema !== 'lineal' && c.esquema !== 'bullet') return 'Esquema de amortización no admitido.'
  if (c.politicaVigencia !== 'bloquear-si-cruza' && c.politicaVigencia !== 'vigente-al-inicio' && c.politicaVigencia !== 'vigente-al-fin') return 'Política de vigencia no admitida.'
  if (!Array.isArray(c.sobretasas)) return 'Sobretasas no válidas.'
  for (const t of c.sobretasas)
    if (!esObjeto(t) || !claves(t, ['id', 'valor', 'vigenteDesde', 'motivo', 'registradoEnVersion']) || !esTexto(t.id, 80) || typeof t.valor !== 'string' || tasaValida(t.valor) === null || !esFecha(t.vigenteDesde) || !esTexto(t.motivo, 300, true) || !esEntero(t.registradoEnVersion, 0, 10_000))
      return 'Tramo de sobretasa no válido.'
  for (const d of cfg.disposiciones) {
    if (!esObjeto(d) || !claves(d, ['clave', 'numero', 'fecha', 'monto', 'inicioCalendario', 'diaCorte', 'numeroPeriodos', 'periodos'])) return 'Disposición con campos no reconocidos.'
    if (!esTexto(d.clave, 20) || !esEntero(d.numero, 1, 10) || !esFecha(d.fecha) || !esImporte2(d.monto) || !esFecha(d.inicioCalendario) || !esEntero(d.diaCorte, 1, 28) || !esEntero(d.numeroPeriodos, 1, 480)) return 'Disposición no válida.'
    if (d.periodos !== null) {
      if (!Array.isArray(d.periodos)) return 'Calendario no válido.'
      for (const p of d.periodos)
        if (!esObjeto(p) || !claves(p, ['numero', 'inicio', 'fin', 'fechaPago', 'fechaReferenciaTasa']) || !esEntero(p.numero, 1, 480) || !esFecha(p.inicio) || !esFecha(p.fin) || !esFecha(p.fechaPago) || !esFecha(p.fechaReferenciaTasa))
          return 'Periodo del calendario no válido.'
    }
  }
  return null
}

const VALIDADORES: Record<Coleccion, (r: Record<string, unknown>) => string | null> = {
  creditos: problemaCredito,
  borradores: (r) => {
    if (!claves(r, ['creditoId', 'basadoEnVersion', 'configuracion', 'actualizadoEn']) || typeof r.creditoId !== 'string') return 'Borrador no válido.'
    if (r.basadoEnVersion !== null && !esEntero(r.basadoEnVersion, 1, 10_000)) return 'Versión base del borrador no válida.'
    if (!esFechaHora(r.actualizadoEn)) return 'Fecha del borrador no válida.'
    return problemaConfiguracion(r.configuracion)
  },
  contratos: (r) => {
    if (!claves(r, ['id', 'creditoId', 'version', 'creadoEn', 'motivo', 'configuracion', 'procedencia'])) return 'Versión contractual con campos no reconocidos.'
    if (typeof r.creditoId !== 'string' || !esEntero(r.version, 1, 10_000) || r.id !== `${r.creditoId}#c${r.version}`) return 'Identidad de la versión contractual no válida.'
    if (!esFechaHora(r.creadoEn) || (r.motivo !== null && !esTexto(r.motivo, 2000))) return 'Datos de la versión contractual no válidos.'
    if (r.version !== 1 && r.motivo === null) return 'Una versión contractual posterior a la v1 exige motivo.'
    const p = r.procedencia
    if (!esObjeto(p) || !claves(p, ['reglaIntereses', 'amortizacion', 'disposiciones']) || !esEntero(p.reglaIntereses, 1, r.version as number) || !esEntero(p.amortizacion, 1, r.version as number) || !esObjeto(p.disposiciones))
      return 'Procedencia no válida.'
    return problemaConfiguracion(r.configuracion)
  },
  tasas: (r) => {
    if (!claves(r, ['id', 'tasaId', 'fecha', 'valor', 'fuente', 'naturaleza', 'capturadaEn', 'version', 'motivo'])) return 'Tasa con campos no reconocidos.'
    if (r.tasaId !== 'TIIE28' || !esFecha(r.fecha) || !esEntero(r.version, 1, 10_000) || r.id !== `TIIE28|${r.fecha}#v${r.version}`) return 'Identidad de la tasa no válida.'
    if (typeof r.valor !== 'string' || tasaValida(r.valor) !== r.valor) return 'Valor de la tasa no válido.'
    if (r.fuente !== FUENTE_TIIE_SIMULADA || r.naturaleza !== 'simulacion') return 'La tasa no es del catálogo simulado.'
    if (!esFechaHora(r.capturadaEn) || (r.motivo !== null && !esTexto(r.motivo, 300))) return 'Datos de la tasa no válidos.'
    if (r.version !== 1 && r.motivo === null) return 'Corregir una tasa exige motivo.'
    return null
  },
  solicitudes: (r) => {
    const campos = ['id', 'creditoId', 'disposicion', 'periodo', 'version', 'fechaSolicitud', 'fechaPrevistaPago', 'intereses', 'capital', 'saldoInformado', 'inicioInformado', 'finInformado', 'referencia', 'documento', 'observaciones', 'capturadaEn', 'motivo']
    if (!claves(r, campos)) return 'Solicitud con campos no reconocidos.'
    if (typeof r.creditoId !== 'string' || !esTexto(r.disposicion, 20) || typeof r.periodo !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.periodo) || !esEntero(r.version, 1, 10_000)) return 'Identidad de la solicitud no válida.'
    if (r.id !== `${r.creditoId}|${r.disposicion}|${r.periodo}#s${r.version}`) return 'Identidad de la solicitud no válida.'
    for (const f of ['fechaSolicitud', 'fechaPrevistaPago', 'inicioInformado', 'finInformado']) if (r[f] !== null && !esFecha(r[f])) return 'Fecha de la solicitud no válida.'
    if (!esImporteONulo(r.intereses) || !esImporteONulo(r.capital) || !esImporteONulo(r.saldoInformado)) return 'Importe de la solicitud no válido.'
    if (!esTexto(r.referencia, 200, true) || !esTexto(r.observaciones, 2000, true) || !esFechaHora(r.capturadaEn) || (r.motivo !== null && !esTexto(r.motivo, 2000))) return 'Datos de la solicitud no válidos.'
    if (r.version !== 1 && r.motivo === null) return 'Modificar una solicitud exige motivo.'
    return problemaDocumento(r.documento)
  },
  aplicaciones: (r) => {
    const campos = ['id', 'tipo', 'creditoId', 'disposicion', 'periodo', 'numeroPeriodo', 'capitalAplicado', 'origenCapital', 'saldoAnterior', 'saldoPosterior', 'versionTecnicaId', 'huellaCalculo', 'versionContrato', 'aplicacionRevertidaId', 'motivo', 'creadoEn']
    if (!claves(r, campos)) return 'Evento de aplicación con campos no reconocidos.'
    if (typeof r.creditoId !== 'string' || !esTexto(r.disposicion, 20) || typeof r.id !== 'string' || !new RegExp(`^${escapar(`${r.creditoId}|${r.disposicion}`)}#a\\d+$`).test(r.id)) return 'Identidad del evento no válida.'
    if (typeof r.periodo !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(r.periodo) || !esEntero(r.numeroPeriodo, 1, 480) || !esFechaHora(r.creadoEn)) return 'Datos del evento no válidos.'
    if (r.tipo === 'aplicacion') {
      if (!esImporte2(r.capitalAplicado) || (r.origenCapital !== 'previsto' && r.origenCapital !== 'banco') || !esImporte2(r.saldoAnterior) || !esImporte2(r.saldoPosterior)) return 'Importes de la aplicación no válidos.'
      if (typeof r.versionTecnicaId !== 'string' || typeof r.huellaCalculo !== 'string' || !esEntero(r.versionContrato, 1, 10_000) || r.aplicacionRevertidaId !== null) return 'Referencias de la aplicación no válidas.'
      return null
    }
    if (r.tipo === 'reversion') {
      if (r.capitalAplicado !== null || r.origenCapital !== null || r.saldoAnterior !== null || r.saldoPosterior !== null || r.versionTecnicaId !== null || r.huellaCalculo !== null || r.versionContrato !== null) return 'Una reversión no lleva importes.'
      if (typeof r.aplicacionRevertidaId !== 'string' || !esTexto(r.motivo, 2000)) return 'Una reversión exige la aplicación revertida y un motivo.'
      return null
    }
    return 'Tipo de evento no reconocido.'
  },
  documentos: (r) => {
    if (!claves(r, ['id', 'creditoId', 'tipo', 'descripcion', 'archivo', 'registradoEn']) || typeof r.creditoId !== 'string' || typeof r.id !== 'string' || !r.id.startsWith(`${r.creditoId}#d`)) return 'Documento con campos no reconocidos.'
    if (!['contrato', 'convenio', 'calendario', 'aviso'].includes(r.tipo as string) || !esTexto(r.descripcion, 300) || !esFechaHora(r.registradoEn)) return 'Documento no válido.'
    return problemaDocumento(r.archivo)
  },
}

function escapar(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Crédito al que se atribuye un registro crudo (para el bloqueo por crédito), o null. */
function atribuir(col: Coleccion, r: unknown): string | null {
  if (!esObjeto(r)) return null
  const id = col === 'creditos' ? r.id : r.creditoId
  return typeof id === 'string' && PATRON_ID_DEMO.test(id) ? id : null
}

interface Crudo {
  formato: string
  schemaVersion: number
  [k: string]: unknown
}

// ---------- Repositorio ----------

export interface RepositorioSimulacion {
  estado(): EstadoSimulacion
  crearCredito(c: Omit<CreditoDemo, 'creadoEn'>): Resultado<CreditoDemo>
  guardarBorrador(creditoId: string, configuracion: ConfiguracionDemo): Resultado<BorradorDemo>
  descartarBorrador(creditoId: string): Resultado<null>
  /** Confirma el borrador como versión contractual inmutable (v1, v2…). Desde la v2 exige motivo. */
  confirmarVersion(creditoId: string, motivo: string | null): Resultado<VersionContratoDemo>
  registrarTasa(fecha: string, valor: string, motivo: string | null): Resultado<TasaReferenciaDemo>
  registrarSolicitud(s: Omit<SolicitudBancariaDemo, 'id' | 'version' | 'capturadaEn' | 'motivo'>, motivo: string | null): Resultado<SolicitudBancariaDemo>
  registrarEvento(e: Omit<EventoAplicacion, 'id' | 'creadoEn'>): Resultado<EventoAplicacion>
  registrarDocumento(d: { creditoId: string; tipo: DocumentoContrato['tipo']; descripcion: string; archivo: DocumentoLocal | null }): Resultado<DocumentoContrato>
  /**
   * Elimina un crédito DEMO y todo lo suyo (borrador, contratos, solicitudes, aplicaciones, documentos).
   * El catálogo de TIIE simuladas es compartido y no se toca. Devuelve cuántos registros se quitaron.
   */
  eliminarCredito(creditoId: string): Resultado<number>
}

export function crearRepositorioSimulacion(almacen: Almacen | null, reloj: () => Date = () => new Date()): RepositorioSimulacion {
  let enMemoria = ''
  const io: Almacen = almacen ?? { leer: () => enMemoria || null, escribir: (t) => (enMemoria = t) }
  const persistente = almacen !== null

  function cargar(): EstadoSimulacion & { texto: string | null; crudo: Crudo } {
    const crudo: Crudo = { formato: FORMATO_SIMULACION, schemaVersion: SCHEMA_SIMULACION, ...Object.fromEntries(COLECCIONES.map((c) => [c, []])) }
    const vacio = {
      creditos: [],
      borradores: [],
      contratos: [],
      tasas: [],
      solicitudes: [],
      aplicaciones: [],
      documentos: [],
      problemas: [] as ProblemaSimulacion[],
      persistente,
      bloqueado: null as string | null,
      creditosBloqueados: [],
      idsOcupados: new Set<string>(),
      texto: null as string | null,
      crudo,
    }
    let texto: string | null
    try {
      texto = io.leer()
    } catch {
      return { ...vacio, bloqueado: 'No se puede leer el almacenamiento local del navegador.' }
    }
    if (!texto) return vacio
    const danado = (detalle: string) => ({
      ...vacio,
      texto,
      problemas: [{ coleccion: 'almacen', id: null, creditoId: null, detalle }],
      bloqueado: `${detalle} No se sobrescribe: la simulación queda en solo lectura.`,
    })
    let datos: unknown
    try {
      datos = JSON.parse(texto)
    } catch {
      return danado('El almacén de la simulación no es JSON válido.')
    }
    if (!esObjeto(datos) || datos.formato !== FORMATO_SIMULACION) return danado('El almacén de la simulación tiene un formato desconocido.')
    if (datos.schemaVersion !== SCHEMA_SIMULACION) return danado(`Esquema de simulación ${String(datos.schemaVersion)} no reconocido.`)
    if (COLECCIONES.some((c) => !Array.isArray(datos[c]))) return danado('Faltan colecciones en el almacén de la simulación.')

    const problemas: ProblemaSimulacion[] = []
    const bloqueados = new Set<string>()
    let noAtribuible = false
    const ids = new Set<string>()
    const conteo = new Map<string, number>()
    for (const c of COLECCIONES)
      for (const r of datos[c] as unknown[]) {
        const id = esObjeto(r) ? (c === 'borradores' ? `borrador:${String(r.creditoId)}` : String(r.id)) : null
        if (id) {
          ids.add(id)
          conteo.set(id, (conteo.get(id) ?? 0) + 1)
        }
      }
    const validos: Record<Coleccion, unknown[]> = Object.fromEntries(COLECCIONES.map((c) => [c, []])) as never
    for (const c of COLECCIONES)
      for (const r of datos[c] as unknown[]) {
        const id = esObjeto(r) ? (c === 'borradores' ? `borrador:${String(r.creditoId)}` : String(r.id)) : null
        const problema = !esObjeto(r) ? 'El registro no es un objeto.' : id && (conteo.get(id) ?? 0) > 1 ? `El ID ${id} aparece más de una vez: ninguno se usa.` : VALIDADORES[c](r)
        if (problema) {
          const credito = atribuir(c, r)
          if (credito) bloqueados.add(credito)
          else noAtribuible = true
          problemas.push({ coleccion: c, id, creditoId: credito, detalle: problema })
        } else validos[c].push(structuredClone(r))
      }
    // Relaciones: todo registro debe pertenecer a un crédito válido.
    const creditos = new Set((validos.creditos as CreditoDemo[]).map((c) => c.id))
    for (const c of COLECCIONES.filter((x) => x !== 'creditos' && x !== 'tasas'))
      validos[c] = validos[c].filter((r) => {
        const credito = (r as { creditoId: string }).creditoId
        if (creditos.has(credito)) return true
        bloqueados.add(credito)
        problemas.push({ coleccion: c, id: null, creditoId: credito, detalle: `Registro de un crédito DEMO inexistente o dañado (${credito}).` })
        return false
      })
    // Versiones contractuales consecutivas por crédito (v1, v2… sin huecos).
    for (const credito of creditos) {
      const vs = (validos.contratos as VersionContratoDemo[]).filter((v) => v.creditoId === credito).sort((a, b) => a.version - b.version)
      if (vs.some((v, i) => v.version !== i + 1)) {
        bloqueados.add(credito)
        problemas.push({ coleccion: 'contratos', id: null, creditoId: credito, detalle: 'La secuencia de versiones contractuales tiene huecos.' })
      }
    }
    return {
      creditos: validos.creditos as CreditoDemo[],
      borradores: validos.borradores as BorradorDemo[],
      contratos: validos.contratos as VersionContratoDemo[],
      tasas: validos.tasas as TasaReferenciaDemo[],
      solicitudes: validos.solicitudes as SolicitudBancariaDemo[],
      aplicaciones: validos.aplicaciones as EventoAplicacion[],
      documentos: validos.documentos as DocumentoContrato[],
      problemas,
      persistente,
      bloqueado: noAtribuible ? 'La simulación contiene registros dañados que no se pueden atribuir a un crédito DEMO: queda en solo lectura. No se repara ni sobrescribe nada.' : null,
      creditosBloqueados: [...bloqueados],
      idsOcupados: ids,
      texto,
      crudo: datos as Crudo,
    }
  }

  const ahora = () => reloj().toISOString()

  /** Lee, aplica el cambio sobre el texto crudo (conservando registros dañados) y escribe una sola vez. */
  function escribir<T>(creditoId: string | null, cambio: (crudo: Crudo, e: EstadoSimulacion) => Resultado<T>): Resultado<T> {
    const e = cargar()
    if (e.bloqueado) return { ok: false, motivo: e.bloqueado }
    if (creditoId && e.creditosBloqueados.includes(creditoId))
      return { ok: false, motivo: 'El almacén contiene registros de este crédito DEMO que no pudieron verificarse: queda en solo lectura para evitar inconsistencias.' }
    const crudo = structuredClone(e.crudo)
    const r = cambio(crudo, e)
    if (!r.ok) return r
    try {
      if ((io.leer() ?? null) !== e.texto) return { ok: false, motivo: 'El almacén cambió durante la operación (¿otra pestaña?). No se guardó; vuelve a intentarlo.' }
      io.escribir(JSON.stringify(crudo))
    } catch (err) {
      const cuota = err instanceof DOMException && (err.name === 'QuotaExceededError' || err.code === 22)
      return { ok: false, motivo: cuota ? 'El almacenamiento local está lleno: no se guardó nada.' : 'No se pudo escribir en el almacenamiento local: no se guardó nada.' }
    }
    return { ok: true, valor: congelar(r.valor) }
  }

  const lista = (crudo: Crudo, c: Coleccion) => crudo[c] as unknown[]

  return conSeguimiento({
    estado: () => {
      const { texto: _t, crudo: _c, ...e } = cargar()
      return e
    },

    crearCredito(c) {
      return escribir(null, (crudo, e) => {
        if (e.idsOcupados.has(c.id)) return { ok: false, motivo: `Ya existe un registro local con el identificador ${c.id}.`, errores: { id: `Ya existe un registro local con el identificador ${c.id}.` } }
        const credito: CreditoDemo = { ...c, creadoEn: ahora() }
        const p = problemaCredito(credito as unknown as Record<string, unknown>)
        if (p) return { ok: false, motivo: p }
        lista(crudo, 'creditos').push(credito)
        return { ok: true, valor: credito }
      })
    },

    guardarBorrador(creditoId, configuracion) {
      return escribir(creditoId, (crudo, e) => {
        if (!e.creditos.some((c) => c.id === creditoId)) return { ok: false, motivo: 'Crédito DEMO no encontrado.' }
        const ultima = e.contratos.filter((v) => v.creditoId === creditoId).sort((a, b) => a.version - b.version).at(-1)
        const previo = e.borradores.find((b) => b.creditoId === creditoId)
        const b: BorradorDemo = {
          creditoId,
          basadoEnVersion: previo?.basadoEnVersion ?? ultima?.version ?? null,
          configuracion: structuredClone(configuracion),
          actualizadoEn: ahora(),
        }
        const p = VALIDADORES.borradores(b as unknown as Record<string, unknown>)
        if (p) return { ok: false, motivo: p }
        crudo.borradores = lista(crudo, 'borradores').filter((x) => !(esObjeto(x) && x.creditoId === creditoId))
        lista(crudo, 'borradores').push(b)
        return { ok: true, valor: b }
      })
    },

    descartarBorrador(creditoId) {
      return escribir(creditoId, (crudo) => {
        crudo.borradores = lista(crudo, 'borradores').filter((x) => !(esObjeto(x) && x.creditoId === creditoId))
        return { ok: true, valor: null }
      })
    },

    confirmarVersion(creditoId, motivo) {
      return escribir(creditoId, (crudo, e) => {
        const credito = e.creditos.find((c) => c.id === creditoId)
        const b = e.borradores.find((x) => x.creditoId === creditoId)
        if (!credito || !b) return { ok: false, motivo: 'No hay un borrador de configuración que confirmar.' }
        const previas = e.contratos.filter((v) => v.creditoId === creditoId).sort((a, c) => a.version - c.version)
        const anterior = previas.at(-1) ?? null
        if ((anterior?.version ?? null) !== b.basadoEnVersion) return { ok: false, motivo: 'El borrador parte de una versión contractual que ya no es la última: descártalo y vuelve a empezar.' }
        const problemas = validarConfiguracion(credito, b.configuracion)
        if (problemas.length) return { ok: false, motivo: `La configuración está incompleta: ${problemas.map((p) => p.mensaje).join(' ')}` }
        const version = (anterior?.version ?? 0) + 1
        const m = motivo?.trim() || null
        if (version > 1 && (!m || m.length < 3)) return { ok: false, motivo: `Indica el motivo del cambio respecto de la v${anterior!.version}.` }
        const { configuracion, procedencia } = prepararVersion(anterior, b.configuracion, version)
        if (anterior && JSON.stringify(anterior.configuracion) === JSON.stringify(configuracion)) return { ok: false, motivo: 'No hay cambios respecto de la última versión contractual: no se crea otra.' }
        const v: VersionContratoDemo = { id: `${creditoId}#c${version}`, creditoId, version, creadoEn: ahora(), motivo: m, configuracion, procedencia }
        const p = VALIDADORES.contratos(v as unknown as Record<string, unknown>)
        if (p) return { ok: false, motivo: p }
        lista(crudo, 'contratos').push(v)
        crudo.borradores = lista(crudo, 'borradores').filter((x) => !(esObjeto(x) && x.creditoId === creditoId))
        return { ok: true, valor: v }
      })
    },

    registrarTasa(fecha, valor, motivo) {
      return escribir(null, (crudo, e) => {
        if (!esFecha(fecha)) return { ok: false, motivo: 'Fecha de referencia no válida.' }
        const v = tasaValida(valor)
        if (v === null) return { ok: false, motivo: 'Tasa no válida: porcentaje anual positivo con hasta 6 decimales.' }
        const previas = e.tasas.filter((t) => t.fecha === fecha).sort((a, b) => a.version - b.version)
        const ultima = previas.at(-1)
        if (ultima && ultima.valor === v) return { ok: false, motivo: `La TIIE simulada del ${fecha} ya es ${v} %: no se crea otra versión.` }
        const version = (ultima?.version ?? 0) + 1
        const m = motivo?.trim() || null
        if (version > 1 && (!m || m.length < 3)) return { ok: false, motivo: 'Corregir una tasa ya registrada exige un motivo.' }
        const id = `TIIE28|${fecha}#v${version}`
        if (e.idsOcupados.has(id)) return { ok: false, motivo: 'El identificador de la tasa ya está ocupado por un registro dañado: no se reutiliza.' }
        const t: TasaReferenciaDemo = { id, tasaId: 'TIIE28', fecha, valor: v, fuente: FUENTE_TIIE_SIMULADA, naturaleza: 'simulacion', capturadaEn: ahora(), version, motivo: version > 1 ? m : null }
        lista(crudo, 'tasas').push(t)
        return { ok: true, valor: t }
      })
    },

    registrarSolicitud(s, motivo) {
      return escribir(s.creditoId, (crudo, e) => {
        if (!e.creditos.some((c) => c.id === s.creditoId)) return { ok: false, motivo: 'Crédito DEMO no encontrado.' }
        const previas = e.solicitudes.filter((x) => x.creditoId === s.creditoId && x.disposicion === s.disposicion && x.periodo === s.periodo).sort((a, b) => a.version - b.version)
        const ultima = previas.at(-1)
        const cuerpo = (x: Omit<SolicitudBancariaDemo, 'id' | 'version' | 'capturadaEn' | 'motivo'>) =>
          JSON.stringify([x.fechaSolicitud, x.fechaPrevistaPago, x.intereses, x.capital, x.saldoInformado, x.inicioInformado, x.finInformado, x.referencia, x.documento, x.observaciones])
        const canon = { ...s, intereses: s.intereses === null ? null : (importeCanonico(s.intereses) ?? s.intereses), capital: s.capital === null ? null : (importeCanonico(s.capital) ?? s.capital), saldoInformado: s.saldoInformado === null ? null : (importeCanonico(s.saldoInformado) ?? s.saldoInformado) }
        if (ultima && cuerpo(ultima) === cuerpo(canon)) return { ok: false, motivo: `La solicitud ya está registrada sin cambios (versión ${ultima.version}).` }
        const version = (ultima?.version ?? 0) + 1
        const m = motivo?.trim() || null
        if (version > 1 && (!m || m.length < 3)) return { ok: false, motivo: `Indica el motivo del cambio respecto de la solicitud registrada (versión ${ultima!.version}).` }
        const id = `${s.creditoId}|${s.disposicion}|${s.periodo}#s${version}`
        if (e.idsOcupados.has(id)) return { ok: false, motivo: 'El identificador de la solicitud está ocupado por un registro dañado: no se reutiliza.' }
        // Importes canónicos a centavos (100 → 100.00). Un importe inválido se conserva para que la validación lo rechace.
        const imp = (x: string | null) => (x === null ? null : (importeCanonico(x) ?? x))
        const nueva: SolicitudBancariaDemo = { ...s, intereses: imp(s.intereses), capital: imp(s.capital), saldoInformado: imp(s.saldoInformado), id, version, capturadaEn: ahora(), motivo: version > 1 ? m : null }
        const p = VALIDADORES.solicitudes(nueva as unknown as Record<string, unknown>)
        if (p) return { ok: false, motivo: p }
        lista(crudo, 'solicitudes').push(nueva)
        return { ok: true, valor: nueva }
      })
    },

    registrarEvento(ev) {
      return escribir(ev.creditoId, (crudo, e) => {
        // Integridad de la cadena (IT07-C): una aplicación vigente por periodo, en orden; solo se revierte la más reciente.
        const activas = aplicacionesActivas(e, ev.creditoId, ev.disposicion)
        if (ev.tipo === 'aplicacion') {
          if (activas.some((a) => a.numeroPeriodo === ev.numeroPeriodo)) return { ok: false, motivo: 'El periodo ya tiene una aplicación vigente: no se aplica dos veces.' }
          if (ev.numeroPeriodo > 1 && !activas.some((a) => a.numeroPeriodo === ev.numeroPeriodo - 1)) return { ok: false, motivo: 'Falta la aplicación vigente del periodo anterior: las aplicaciones se registran en orden.' }
        } else if (activas.at(-1)?.id !== ev.aplicacionRevertidaId) return { ok: false, motivo: 'Solo se revierte la aplicación vigente más reciente de la disposición.' }
        const prefijo = `${ev.creditoId}|${ev.disposicion}#a`
        let n = 1
        while (e.idsOcupados.has(`${prefijo}${n}`)) n++
        const nuevo: EventoAplicacion = { ...ev, id: `${prefijo}${n}`, creadoEn: ahora() }
        const p = VALIDADORES.aplicaciones(nuevo as unknown as Record<string, unknown>)
        if (p) return { ok: false, motivo: p }
        lista(crudo, 'aplicaciones').push(nuevo)
        return { ok: true, valor: nuevo }
      })
    },

    eliminarCredito(creditoId) {
      return escribir(null, (crudo, e) => {
        if (!e.idsOcupados.has(creditoId) && !e.creditos.some((c) => c.id === creditoId)) return { ok: false, motivo: 'Crédito DEMO no encontrado.' }
        let n = 0
        for (const c of COLECCIONES) {
          if (c === 'tasas') continue
          const antes = lista(crudo, c).length
          crudo[c] = lista(crudo, c).filter((x) => !(esObjeto(x) && (c === 'creditos' ? x.id === creditoId : x.creditoId === creditoId)))
          n += antes - lista(crudo, c).length
        }
        return n > 0 ? { ok: true, valor: n } : { ok: false, motivo: 'Crédito DEMO no encontrado.' }
      })
    },

    registrarDocumento(d) {
      return escribir(d.creditoId, (crudo, e) => {
        let n = 1
        while (e.idsOcupados.has(`${d.creditoId}#d${n}`)) n++
        const doc: DocumentoContrato = { id: `${d.creditoId}#d${n}`, creditoId: d.creditoId, tipo: d.tipo, descripcion: d.descripcion.trim(), archivo: d.archivo, registradoEn: ahora() }
        const p = VALIDADORES.documentos(doc as unknown as Record<string, unknown>)
        if (p) return { ok: false, motivo: p }
        lista(crudo, 'documentos').push(doc)
        return { ok: true, valor: doc }
      })
    },
  })
}

/**
 * Eventos semánticos del modo de pruebas de usabilidad (sin efecto fuera de él). Solo identificadores y
 * estados: nunca importes, textos ni motivos capturados.
 */
function conSeguimiento(r: RepositorioSimulacion): RepositorioSimulacion {
  return {
    ...r,
    crearCredito(c) {
      const x = r.crearCredito(c)
      notificarPrueba(x.ok ? 'demo-credito-creado' : 'demo-credito-rechazado', { creditoId: c.id })
      return x
    },
    confirmarVersion(creditoId, motivo) {
      const x = r.confirmarVersion(creditoId, motivo)
      notificarPrueba(x.ok ? 'demo-contrato-confirmado' : 'demo-contrato-rechazado', { creditoId, ...(x.ok ? { version: x.valor.version } : {}) })
      return x
    },
    registrarTasa(fecha, valor, motivo) {
      const x = r.registrarTasa(fecha, valor, motivo)
      if (x.ok) notificarPrueba('demo-tasa-registrada', { fecha, version: x.valor.version })
      return x
    },
    registrarSolicitud(sol, motivo) {
      const x = r.registrarSolicitud(sol, motivo)
      notificarPrueba(x.ok ? 'demo-solicitud-registrada' : 'demo-solicitud-rechazada', { creditoId: sol.creditoId, disposicion: sol.disposicion, periodo: sol.periodo, ...(x.ok ? { version: x.valor.version } : {}) })
      return x
    },
    registrarEvento(ev) {
      const x = r.registrarEvento(ev)
      if (x.ok) notificarPrueba(ev.tipo === 'aplicacion' ? 'demo-amortizacion-aplicada' : 'demo-amortizacion-revertida', { creditoId: ev.creditoId, disposicion: ev.disposicion, periodo: ev.periodo })
      return x
    },
    registrarDocumento(d) {
      const x = r.registrarDocumento(d)
      if (x.ok) notificarPrueba('demo-documento-registrado', { creditoId: d.creditoId })
      return x
    },
    eliminarCredito(creditoId) {
      const x = r.eliminarCredito(creditoId)
      if (x.ok) notificarPrueba('demo-credito-eliminado', { creditoId })
      return x
    },
  }
}

/** Calendario generado para una disposición del borrador (convención DEMO documentada en amortizacion.ts). */
export function calendarioPara(inicio: string, diaCorte: number, numeroPeriodos: number) {
  return generarPeriodos(inicio, diaCorte, numeroPeriodos)
}

let simulacion: RepositorioSimulacion | null = null
let historialSimulacion: RepositorioHistorial | null = null

/** Repositorio de la simulación en este navegador (localStorage, o memoria si no está disponible). */
export function repositorioSimulacion(): RepositorioSimulacion {
  simulacion ??= crearRepositorioSimulacion(almacenLocal(CLAVE_SIMULACION))
  return simulacion
}

/** Historial técnico de la simulación: repositorio de IT04 con su propia clave; solo admite naturaleza 'simulacion'. */
export function historialDeSimulacion(): RepositorioHistorial {
  historialSimulacion ??= crearRepositorioHistorial(almacenLocal(CLAVE_HISTORIAL_SIMULACION), undefined, ['simulacion'])
  return historialSimulacion
}

/**
 * Quita del historial de la simulación las versiones técnicas y eventos de un crédito DEMO eliminado (sus
 * casos son independientes de los demás). Solo toca el almacén de simulación, nunca el historial técnico
 * documental u operativo. Si el almacén no es legible no se modifica.
 */
export function eliminarHistorialSimulacionDe(creditoId: string): boolean {
  try {
    const texto = localStorage.getItem(CLAVE_HISTORIAL_SIMULACION)
    if (!texto) return true
    const d = JSON.parse(texto) as { versiones?: unknown; eventos?: unknown }
    if (!Array.isArray(d.versiones) || !Array.isArray(d.eventos)) return false
    const delCredito = (x: unknown) => esObjeto(x) && typeof x.casoId === 'string' && x.casoId.includes(`|credito:${creditoId}|`)
    d.versiones = d.versiones.filter((x) => !delCredito(x))
    d.eventos = d.eventos.filter((x) => !delCredito(x))
    localStorage.setItem(CLAVE_HISTORIAL_SIMULACION, JSON.stringify(d))
    return true
  } catch {
    return false
  }
}
