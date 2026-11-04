/**
 * Dominio de SIMULACIÓN OPERATIVA (IT07): créditos DEMO creados desde la interfaz, con contrato hipotético
 * versionado, calendario, catálogo de TIIE simuladas, solicitudes bancarias simuladas y aplicaciones
 * simuladas de amortización. Universo aislado:
 * - No es documental (Banamex 120) ni la operación precargada del prototipo (seed), ni institucional.
 * - Sus reglas solo se aplican a créditos DEMO; sus tasas solo a simulaciones.
 * - Sus versiones técnicas viven en un historial propio y sus reportes dicen siempre
 *   «SIMULACIÓN — DATOS HIPOTÉTICOS — NO OFICIAL».
 */
import type { EsquemaAmortizacion } from '../operacion/calculo/amortizacion'
import type { ConvencionDias } from '../operacion/calculo/dias'
import type { PlantillaIntereses } from '../operacion/calculo/tipos'

export const LEYENDA_SIMULACION = 'SIMULACIÓN — DATOS HIPOTÉTICOS — NO OFICIAL'
export const FUENTE_TIIE_SIMULADA = 'Catálogo TIIE simulado — demostración.'
export const AUTOR_SIMULACION = 'Usuario local no autenticado'

export type TipoFinanciamientoDemo = 'Crédito simple' | 'Crédito en cuenta corriente' | 'Emisión bursátil'
export const TIPOS_FINANCIAMIENTO: TipoFinanciamientoDemo[] = ['Crédito simple', 'Crédito en cuenta corriente', 'Emisión bursátil']
export const MONEDAS_ADMITIDAS = ['MXN'] as const
export type PoliticaVigencia = 'bloquear-si-cruza' | 'vigente-al-inicio' | 'vigente-al-fin'

export const ETIQUETA_POLITICA: Record<PoliticaVigencia, string> = {
  'bloquear-si-cruza': 'Bloquear el cálculo si el periodo cruza un cambio de sobretasa',
  'vigente-al-inicio': 'Aplicar la sobretasa vigente el día de inicio del periodo',
  'vigente-al-fin': 'Aplicar la sobretasa vigente el día de fin del periodo',
}

export const ETIQUETA_PLANTILLA: Record<PlantillaIntereses, string> = {
  'interes-simple-act-360': 'Plantilla A · interés simple, días reales / 360',
  'interes-simple-act-365': 'Plantilla B · interés simple, días reales / 365',
}

export const ETIQUETA_CONVENCION: Record<ConvencionDias, string> = {
  'fin-menos-inicio-mas-uno': 'Días naturales con inicio y fin incluidos (fin − inicio + 1)',
  'fin-menos-inicio': 'Días naturales sin incluir el día de inicio (fin − inicio)',
}

export const ETIQUETA_ESQUEMA: Record<EsquemaAmortizacion, string> = {
  lineal: 'Capital lineal (monto ÷ amortizaciones; residuo de centavos en el último periodo)',
  bullet: 'Bullet (todo el capital al vencimiento)',
}

/** Datos generales del crédito DEMO. Identificador ficticio (DEMO-CRED-###): nunca un registro SHCP real. */
export interface CreditoDemo {
  id: string
  nombre: string
  acreedor: string
  tipoFinanciamiento: TipoFinanciamientoDemo
  moneda: 'MXN'
  descripcion: string
  referenciaContractual: string
  fechaContratacion: string
  fechaVencimiento: string
  montoContratado: string
  fechaPrimeraDisposicion: string
  tipoTasa: 'variable' | 'fija'
  periodicidad: 'mensual'
  numeroDisposiciones: number
  naturaleza: 'simulacion'
  creadoEn: string
}

/** Tramo de sobretasa con su vigencia (desde). El «hasta» se deriva del tramo siguiente. */
export interface TramoSobretasa {
  id: string
  /** Puntos porcentuales, texto decimal. */
  valor: string
  vigenteDesde: string
  motivo: string
  /** Versión contractual en la que se registró (procedencia). 0 = aún en borrador. */
  registradoEnVersion: number
}

export interface CondicionesDemo {
  tipoTasa: 'variable' | 'fija'
  tasaReferencia: 'TIIE28'
  /** Solo tasa fija: % anual. */
  tasaFija: string | null
  plantilla: PlantillaIntereses
  convencionDias: ConvencionDias
  esquema: EsquemaAmortizacion
  politicaVigencia: PoliticaVigencia
  sobretasas: TramoSobretasa[]
}

export interface PeriodoDemo {
  numero: number
  inicio: string
  fin: string
  fechaPago: string
  fechaReferenciaTasa: string
}

export interface DisposicionDemo {
  clave: string
  numero: number
  fecha: string
  monto: string
  inicioCalendario: string
  diaCorte: number
  numeroPeriodos: number
  /** null hasta que se genera el calendario. */
  periodos: PeriodoDemo[] | null
}

/** Configuración contractual DEMO (borrador o versión). */
export interface ConfiguracionDemo {
  condiciones: CondicionesDemo
  disposiciones: DisposicionDemo[]
}

/** Procedencia: versión contractual en la que se registró cada parte de la configuración. */
export interface Procedencia {
  reglaIntereses: number
  amortizacion: number
  /** Por clave de disposición: datos y calendario. */
  disposiciones: Record<string, number>
}

/** Versión contractual DEMO inmutable. */
export interface VersionContratoDemo {
  /** `${creditoId}#c${version}` */
  id: string
  creditoId: string
  version: number
  creadoEn: string
  motivo: string | null
  configuracion: ConfiguracionDemo
  procedencia: Procedencia
}

/** Tasa del catálogo simulado. Corregir un valor crea una versión nueva; la anterior se conserva. */
export interface TasaReferenciaDemo {
  /** `TIIE28|${fecha}#v${version}` */
  id: string
  tasaId: 'TIIE28'
  fecha: string
  valor: string
  fuente: typeof FUENTE_TIIE_SIMULADA
  naturaleza: 'simulacion'
  capturadaEn: string
  version: number
  motivo: string | null
}

export interface DocumentoLocal {
  nombre: string
  tipo: string
  kb: number
}

/** Solicitud de pago del banco, simulada. Nunca implica pago realizado, autorizado ni contabilizado. */
export interface SolicitudBancariaDemo {
  /** `${creditoId}|${disposicion}|${periodo}#s${version}` */
  id: string
  creditoId: string
  disposicion: string
  periodo: string
  version: number
  fechaSolicitud: string | null
  fechaPrevistaPago: string | null
  intereses: string | null
  capital: string | null
  saldoInformado: string | null
  inicioInformado: string | null
  finInformado: string | null
  referencia: string
  documento: DocumentoLocal | null
  observaciones: string
  capturadaEn: string
  motivo: string | null
}

/** Evento de la simulación del saldo: aplicación de amortización o su reversión. Solo se agregan. */
export interface EventoAplicacion {
  /** `${creditoId}|${disposicion}#a${n}` */
  id: string
  tipo: 'aplicacion' | 'reversion'
  creditoId: string
  disposicion: string
  periodo: string
  numeroPeriodo: number
  /** Solo aplicación. */
  capitalAplicado: string | null
  origenCapital: 'previsto' | 'banco' | null
  saldoAnterior: string | null
  saldoPosterior: string | null
  versionTecnicaId: string | null
  huellaCalculo: string | null
  versionContrato: number | null
  /** Solo reversión. */
  aplicacionRevertidaId: string | null
  motivo: string | null
  creadoEn: string
}

export interface DocumentoContrato {
  id: string
  creditoId: string
  tipo: 'contrato' | 'convenio' | 'calendario' | 'aviso'
  descripcion: string
  archivo: DocumentoLocal | null
  registradoEn: string
}

export const ETIQUETA_DOCUMENTO: Record<DocumentoContrato['tipo'], string> = {
  contrato: 'Contrato DEMO',
  convenio: 'Convenio modificatorio DEMO',
  calendario: 'Calendario DEMO',
  aviso: 'Aviso bancario DEMO',
}

export interface ProblemaSimulacion {
  coleccion: string
  id: string | null
  creditoId: string | null
  detalle: string
}

/** Estado de configuración del crédito. Nunca «autorizado», «aprobado» ni «registro SHCP válido». */
export type EstadoConfiguracion = 'borrador' | 'incompleto' | 'configurado' | 'actualizado'
export const ETIQUETA_ESTADO_CONFIGURACION: Record<EstadoConfiguracion, string> = {
  borrador: 'Borrador de configuración',
  incompleto: 'Configuración incompleta',
  configurado: 'Contrato DEMO configurado',
  actualizado: 'Versión contractual DEMO actualizada',
}
