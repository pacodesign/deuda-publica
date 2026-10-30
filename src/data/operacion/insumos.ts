/**
 * Insumos de la operación mensual por crédito · mes operativo · disposición (IT02). Adapta los datos
 * existentes a campos con valor, fuente, referencia y estado. No calcula importes: prepara lo que
 * recibirá el motor de IT03.
 *
 * Prioridad de fuentes: 1) archivo fuente del área con celda identificada; 2) datos históricos
 * documentados del periodo (ninguno incorporado aún); 3) datos del prototipo, marcados como
 * demostración; 4) pendiente. Nunca se toma un dato de otra disposición ni de un periodo vecino.
 */
import type { Credito } from '@/types'
import { etiquetaFecha } from '@/utils/insumos'
import { COLUMNAS_CALENDARIO_BX120, evidenciaDe, type EvidenciaHoja } from './evidencias'
import { discrepanciaDe, estadoCorrespondencia, type EstadoCorrespondencia } from './correspondencia'

export type EstadoCampo =
  | 'disponible-con-fuente'
  | 'demostracion'
  | 'pendiente-fuente'
  | 'pendiente-correspondencia'
  | 'pendiente-definicion'
  | 'capturado-borrador'
  | 'no-aplica'

export const ETIQUETA_ESTADO_CAMPO: Record<EstadoCampo, string> = {
  'disponible-con-fuente': 'Archivo fuente · sin validar',
  demostracion: 'Dato de demostración',
  'pendiente-fuente': 'Pendiente de fuente',
  'pendiente-correspondencia': 'Pendiente de correspondencia',
  'pendiente-definicion': 'Pendiente de definición',
  'capturado-borrador': 'Capturado en borrador local',
  'no-aplica': 'No aplica',
}

export type TipoCampo = 'texto' | 'importe' | 'fecha' | 'porcentaje'

/** Campo de solo lectura (datos maestros y variables del periodo). */
export interface CampoOperativo {
  id: string
  etiqueta: string
  tipo: TipoCampo
  /** Texto decimal o fecha ISO; null si no hay valor. */
  valor: string | null
  fuente: string
  referencia: string | null
  estado: EstadoCampo
  editable: false
  motivoPendiente: string | null
}

/** Campo bancario capturable. La obligatoriedad no está confirmada: se distingue, no se impone. */
export interface CampoBancario {
  id: 'amortizacionBanco' | 'interesesBanco' | 'inicioBanco' | 'finBanco' | 'fechaTiieBanco' | 'saldoInicialBanco' | 'saldoFinalBanco'
  etiqueta: string
  tipo: 'importe' | 'fecha'
  grupo: 'principal' | 'adicional'
  obligatoriedad: 'principal-por-confirmar' | 'condicional'
  /** Columna del calendario de 120_Primera que respalda el campo (ejemplo, no coordenada universal). */
  evidencia: string
}

export const CAMPOS_BANCARIOS: CampoBancario[] = [
  { id: 'amortizacionBanco', etiqueta: 'Amortización solicitada por el banco', tipo: 'importe', grupo: 'principal', obligatoriedad: 'principal-por-confirmar', evidencia: COLUMNAS_CALENDARIO_BX120.amortizacionBanco },
  { id: 'interesesBanco', etiqueta: 'Intereses solicitados por el banco', tipo: 'importe', grupo: 'principal', obligatoriedad: 'principal-por-confirmar', evidencia: COLUMNAS_CALENDARIO_BX120.interesesBanco },
  { id: 'inicioBanco', etiqueta: 'Inicio del periodo (banco)', tipo: 'fecha', grupo: 'adicional', obligatoriedad: 'condicional', evidencia: COLUMNAS_CALENDARIO_BX120.inicioBanco },
  { id: 'finBanco', etiqueta: 'Fin del periodo (banco)', tipo: 'fecha', grupo: 'adicional', obligatoriedad: 'condicional', evidencia: COLUMNAS_CALENDARIO_BX120.finBanco },
  { id: 'fechaTiieBanco', etiqueta: 'Fecha de referencia TIIE (banco)', tipo: 'fecha', grupo: 'adicional', obligatoriedad: 'condicional', evidencia: COLUMNAS_CALENDARIO_BX120.fechaTiieBanco },
  { id: 'saldoInicialBanco', etiqueta: 'Saldo inicial (banco)', tipo: 'importe', grupo: 'adicional', obligatoriedad: 'condicional', evidencia: COLUMNAS_CALENDARIO_BX120.saldoInicialBanco },
  { id: 'saldoFinalBanco', etiqueta: 'Saldo final (banco)', tipo: 'importe', grupo: 'adicional', obligatoriedad: 'condicional', evidencia: COLUMNAS_CALENDARIO_BX120.saldoFinalBanco },
]

export interface ReferenciaDisposicion {
  clave: string
  numero: string
  enArchivo: boolean
  disposicionId: string | null
}

export interface InsumosDisposicion {
  creditoId: string
  mes: string
  disposicion: ReferenciaDisposicion
  correspondencia: EstadoCorrespondencia
  /** Evidencia de la hoja del archivo fuente, si se leyó su encabezado. */
  evidencia: EvidenciaHoja | null
  base: CampoOperativo[]
  periodo: CampoOperativo[]
}

const PROTOTIPO = 'Datos del prototipo (seed de demostración)'
const ref = (e: EvidenciaHoja, celda: string) => `${e.archivo} / ${e.hoja} / ${celda}`

function campo(c: Omit<CampoOperativo, 'editable' | 'motivoPendiente'> & { motivoPendiente?: string | null }): CampoOperativo {
  return { ...c, editable: false, motivoPendiente: c.motivoPendiente ?? null }
}

/** Datos maestros: archivo fuente si existe evidencia; si no, demostración solo para la misma disposición. */
function datosBase(credito: Credito, d: ReferenciaDisposicion, ev: EvidenciaHoja | null): CampoOperativo[] {
  const proto = d.disposicionId ? credito.disposiciones.find((x) => x.id === d.disposicionId) ?? null : null
  const cuponCero = credito.tipoFinanciamiento === 'Bono cupón cero'
  // Sin evidencia ni datos propios: si hay una discrepancia conocida, falta la correspondencia; si no, la fuente.
  const pendiente = discrepanciaDe(credito.id) ? 'pendiente-correspondencia' : 'pendiente-fuente'
  const motivoSinDatos =
    pendiente === 'pendiente-correspondencia'
      ? 'Disposición sin correspondencia validada: no se toman datos de otra referencia.'
      : 'La disposición solo está registrada en el archivo fuente; sus datos no se han incorporado.'
  const faltante = (id: string, etiqueta: string, tipo: TipoCampo): CampoOperativo =>
    campo({ id, etiqueta, tipo, valor: null, fuente: 'Sin fuente', referencia: null, estado: pendiente, motivoPendiente: motivoSinDatos })

  const identificacion = campo({
    id: 'disposicion',
    etiqueta: 'Disposición',
    tipo: 'texto',
    valor: d.numero,
    fuente: ev ? 'Archivo fuente' : d.enArchivo ? 'Registro de hojas del archivo fuente' : PROTOTIPO,
    referencia: ev ? ref(ev, 'D8') : null,
    estado: ev || d.enArchivo ? 'disponible-con-fuente' : 'demostracion',
  })

  if (ev) {
    return [
      identificacion,
      campo({ id: 'registro', etiqueta: 'Registro SHCP', tipo: 'texto', valor: ev.registroShcp.valor, fuente: 'Archivo fuente', referencia: ref(ev, ev.registroShcp.celda), estado: 'disponible-con-fuente' }),
      campo({ id: 'montoDispuesto', etiqueta: 'Monto dispuesto', tipo: 'importe', valor: ev.montoDispuesto.valor, fuente: 'Archivo fuente', referencia: ref(ev, ev.montoDispuesto.celda), estado: 'disponible-con-fuente' }),
      campo({ id: 'fechaDisposicion', etiqueta: 'Fecha de disposición', tipo: 'fecha', valor: ev.fechaDisposicion.valor, fuente: 'Archivo fuente', referencia: ref(ev, ev.fechaDisposicion.celda), estado: 'disponible-con-fuente' }),
      campo({ id: 'tipoTasa', etiqueta: 'Tasa de referencia', tipo: 'texto', valor: ev.tasaReferencia.valor, fuente: 'Archivo fuente', referencia: ref(ev, ev.tasaReferencia.celda), estado: 'disponible-con-fuente' }),
      campo({ id: 'sobretasa', etiqueta: 'Sobretasa original', tipo: 'porcentaje', valor: ev.sobretasaOriginal.valor, fuente: 'Archivo fuente', referencia: ref(ev, ev.sobretasaOriginal.celda), estado: 'disponible-con-fuente' }),
      campo({
        id: 'sobretasaNueva',
        etiqueta: 'Nueva sobretasa',
        tipo: 'porcentaje',
        valor: ev.sobretasaNueva.valor,
        fuente: 'Archivo fuente',
        referencia: ref(ev, ev.sobretasaNueva.celda),
        estado: 'pendiente-definicion',
        motivoPendiente: 'El archivo no indica desde qué periodo aplica ni el convenio que la respalda.',
      }),
      campo({
        id: 'calendario',
        etiqueta: 'Calendario de amortización',
        tipo: 'texto',
        valor: `${ev.amortizacion.periodos} amortizaciones mensuales crecientes (${ev.amortizacion.crecimiento} %), del ${etiquetaFecha(ev.amortizacion.primera)} al ${etiquetaFecha(ev.amortizacion.ultima)}`,
        fuente: 'Archivo fuente (encabezado)',
        referencia: ref(ev, ev.amortizacion.celdas),
        estado: 'disponible-con-fuente',
        motivoPendiente: 'La tabla de amortización por periodo no se ha importado.',
      }),
      campo({ id: 'vencimiento', etiqueta: 'Fecha de vencimiento', tipo: 'fecha', valor: ev.fechaVencimiento.valor, fuente: 'Archivo fuente', referencia: ref(ev, ev.fechaVencimiento.celda), estado: 'disponible-con-fuente' }),
    ]
  }

  if (!proto) {
    return [
      identificacion,
      faltante('montoDispuesto', 'Monto dispuesto', 'importe'),
      faltante('fechaDisposicion', 'Fecha de disposición', 'fecha'),
      faltante('tipoTasa', 'Tasa de referencia', 'texto'),
      faltante('sobretasa', 'Sobretasa contractual', 'porcentaje'),
      faltante('calendario', 'Calendario de amortización', 'texto'),
    ]
  }

  return [
    identificacion,
    campo({ id: 'registro', etiqueta: 'Referencia del financiamiento', tipo: 'texto', valor: credito.srpu, fuente: PROTOTIPO, referencia: null, estado: 'demostracion' }),
    campo({ id: 'montoDispuesto', etiqueta: 'Monto dispuesto', tipo: 'importe', valor: proto.montoDispuesto.toFixed(2), fuente: PROTOTIPO, referencia: null, estado: 'demostracion' }),
    campo({ id: 'fechaDisposicion', etiqueta: 'Fecha de disposición', tipo: 'fecha', valor: proto.fechaDisposicion, fuente: PROTOTIPO, referencia: null, estado: 'demostracion' }),
    cuponCero
      ? campo({ id: 'tipoTasa', etiqueta: 'Tasa de referencia', tipo: 'texto', valor: null, fuente: PROTOTIPO, referencia: null, estado: 'no-aplica', motivoPendiente: 'Bono cupón cero: sin tasa variable periódica.' })
      : campo({ id: 'tipoTasa', etiqueta: 'Tasa de referencia', tipo: 'texto', valor: credito.tasaReferenciaNombre, fuente: PROTOTIPO, referencia: null, estado: 'demostracion' }),
    campo({ id: 'sobretasa', etiqueta: 'Sobretasa contractual', tipo: 'porcentaje', valor: String(credito.historialSobretasa[0]?.sobretasa ?? credito.sobretasa), fuente: PROTOTIPO, referencia: null, estado: 'demostracion' }),
    campo({
      id: 'calendario',
      etiqueta: 'Calendario de amortización',
      tipo: 'texto',
      valor: null,
      fuente: 'Sin fuente',
      referencia: null,
      estado: 'pendiente-fuente',
      motivoPendiente: 'Los pagos del prototipo se generan de forma lineal para la demostración; no son la tabla contractual.',
    }),
    campo({ id: 'vencimiento', etiqueta: 'Fecha de vencimiento', tipo: 'fecha', valor: credito.fechaVencimiento, fuente: PROTOTIPO, referencia: null, estado: 'demostracion' }),
  ]
}

/**
 * Variables del periodo de intereses del Estado. Ninguna fuente del prototipo las resuelve para un mes:
 * el calendario contractual no está incorporado y la TIIE del prototipo es una serie mensual ilustrativa.
 * Quedan pendientes, con la evidencia de dónde vive cada una en el archivo cuando se conoce.
 */
function variablesPeriodo(ev: EvidenciaHoja | null): CampoOperativo[] {
  const enArchivo = (col: string) => (ev ? `${ev.archivo} / ${ev.hoja} / columna ${col} (una fila por periodo; no importada)` : null)
  const p = (id: string, etiqueta: string, tipo: TipoCampo, col: string, motivo: string, estado: EstadoCampo = 'pendiente-fuente') =>
    campo({ id, etiqueta, tipo, valor: null, fuente: 'Sin fuente para este periodo', referencia: enArchivo(col), estado, motivoPendiente: motivo })
  return [
    p('inicioEstado', 'Inicio del periodo de intereses (Estado)', 'fecha', COLUMNAS_CALENDARIO_BX120.inicioEstado, 'Pendiente de calendario contractual: no se deriva del primer día del mes.'),
    p('finEstado', 'Fin del periodo de intereses (Estado)', 'fecha', COLUMNAS_CALENDARIO_BX120.finEstado, 'Pendiente de calendario contractual: no se deriva del último día del mes.'),
    p('fechaTiieEstado', 'Fecha de referencia TIIE (Estado)', 'fecha', COLUMNAS_CALENDARIO_BX120.fechaTiieEstado, 'Regla temporal para elegir la fecha de la TIIE pendiente de definición.', 'pendiente-definicion'),
    p(
      'tiieEstado',
      'TIIE de referencia',
      'porcentaje',
      COLUMNAS_CALENDARIO_BX120.tiieEstado,
      'TIIE pendiente de fuente. La serie mensual del prototipo es ilustrativa y no se usa como referencia contractual.',
    ),
    p('saldoInicialEstado', 'Saldo inicial (Estado)', 'importe', COLUMNAS_CALENDARIO_BX120.saldoInicialEstado, 'Sin registro mensual anterior. El saldo simulado al corte no es un saldo validado.'),
    p('fechaPago', 'Fecha prevista de pago', 'fecha', COLUMNAS_CALENDARIO_BX120.fechaPago, 'Sin fuente verificable para el periodo.'),
  ]
}

const evidenciaPara = (credito: Credito, d: ReferenciaDisposicion) => (d.enArchivo ? evidenciaDe(credito.id, d.numero) ?? null : null)

/** Datos maestros de una disposición (no dependen del mes operativo). */
export function datosBaseDisposicion(credito: Credito, disposicion: ReferenciaDisposicion): CampoOperativo[] {
  return datosBase(credito, disposicion, evidenciaPara(credito, disposicion))
}

export function insumosDisposicion(credito: Credito, mes: string, disposicion: ReferenciaDisposicion): InsumosDisposicion {
  const ev = evidenciaPara(credito, disposicion)
  return {
    creditoId: credito.id,
    mes,
    disposicion,
    correspondencia: estadoCorrespondencia(credito.id, disposicion),
    evidencia: ev,
    base: datosBase(credito, disposicion, ev),
    periodo: variablesPeriodo(ev),
  }
}

export const esPendiente = (e: EstadoCampo) => e === 'pendiente-fuente' || e === 'pendiente-correspondencia' || e === 'pendiente-definicion'
