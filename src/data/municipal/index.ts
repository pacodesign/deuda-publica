/**
 * Captura municipal (C01): flujo CONCEPTUAL para validar con SAFIN, no proceso aprobado.
 * La periodicidad mensual, los campos, el rol del Enlace municipal y la obligatoriedad
 * son hipótesis. No hay servidor ni correo: el borrador vive en el navegador.
 */
import { monthKey } from '@/utils/dates'

/** Municipios del Estado de Campeche. Catálogo a confirmar con SAFIN; sin cifras precargadas. */
export const MUNICIPIOS_CAMPECHE = [
  'Calakmul', 'Calkiní', 'Campeche', 'Candelaria', 'Carmen', 'Champotón', 'Dzitbalché',
  'Escárcega', 'Hecelchakán', 'Hopelchén', 'Palizada', 'Seybaplaya', 'Tenabo',
]

export type EstadoCaptura = 'sin-iniciar' | 'borrador' | 'enviado' | 'observado' | 'corregido' | 'validado' | 'congelado'

export type RolMunicipal = 'enlace' | 'safin'

/** Comentario de SAFIN sobre un campo de una obligación o sobre la captura en general. */
export interface Observacion {
  id: string
  obligacionId: string | null
  campo: string | null
  texto: string
  fecha: string
  /** Versión sobre la que se hizo la observación. */
  version: number
  atendida: boolean
}

/** Copia de lo enviado en cada envío o reenvío (historial simulado). */
export interface VersionCaptura {
  numero: number
  fecha: string
  declaracion: Declaracion | null
  obligaciones: Obligacion[]
}

export interface EventoCaptura {
  fecha: string
  rol: RolMunicipal
  accion: string
  de: EstadoCaptura
  a: EstadoCaptura
  comentario?: string
}

/**
 * - sin-deuda: el municipio no tiene obligaciones vigentes.
 * - sin-movimientos: tiene obligaciones, pero sin disposiciones, amortizaciones ni cargos en el mes.
 * - con-obligaciones: registra obligaciones con sus movimientos.
 */
export type Declaracion = 'sin-deuda' | 'sin-movimientos' | 'con-obligaciones'

export interface Obligacion {
  id: string
  /** Número de contrato o identificador interno del municipio. */
  identificador: string
  /** Clave de inscripción en el Registro Público Único, si existe. */
  claveRpu: string
  acreedor: string
  saldoInicial: number | null
  disposiciones: number | null
  amortizaciones: number | null
  intereses: number | null
  comisiones: number | null
  saldoFinal: number | null
  /** Fecha del último pago o movimiento del mes (YYYY-MM-DD), opcional. */
  fechaMovimiento: string
  /** Solo nombres de archivo: el prototipo no sube documentos. */
  evidencias: string[]
  explicacionDiferencia: string
}

export interface Captura {
  municipio: string
  periodo: string // 'YYYY-MM'
  estado: EstadoCaptura
  confirmado: boolean
  declaracion: Declaracion | null
  obligaciones: Obligacion[]
  actualizado: string | null // ISO
  enviado: string | null // ISO
  versiones: VersionCaptura[]
  observaciones: Observacion[]
  eventos: EventoCaptura[]
}

export interface ErrorCaptura {
  campo: string
  mensaje: string
  obligacionId?: string
}

/** Diferencia mayor a esta tolerancia (pesos) pide explicación; no bloquea el envío. */
export const TOLERANCIA_CONCILIACION = 1

export function nuevaObligacion(id: string): Obligacion {
  return {
    id,
    identificador: '',
    claveRpu: '',
    acreedor: '',
    saldoInicial: null,
    disposiciones: null,
    amortizaciones: null,
    intereses: null,
    comisiones: null,
    saldoFinal: null,
    fechaMovimiento: '',
    evidencias: [],
    explicacionDiferencia: '',
  }
}

export function capturaVacia(municipio: string, periodo: string): Captura {
  return {
    municipio,
    periodo,
    estado: 'sin-iniciar',
    confirmado: false,
    declaracion: null,
    obligaciones: [],
    actualizado: null,
    enviado: null,
    versiones: [],
    observaciones: [],
    eventos: [],
  }
}

/** Completa capturas guardadas por versiones anteriores del prototipo (C01) con los campos de C02. */
export function normalizarCaptura(c: Partial<Captura> & Pick<Captura, 'municipio' | 'periodo'>): Captura {
  return { ...capturaVacia(c.municipio, c.periodo), ...c, versiones: c.versiones ?? [], observaciones: c.observaciones ?? [], eventos: c.eventos ?? [] }
}

const n = (v: number | null) => v ?? 0

export interface Conciliacion {
  esperado: number | null
  diferencia: number | null
  requiereExplicacion: boolean
}

/**
 * Control orientativo de stock: saldo final esperado = saldo inicial + disposiciones − amortizaciones.
 * Intereses y comisiones son flujos de costo: no cambian el saldo.
 */
export function conciliar(o: Obligacion): Conciliacion {
  if (o.saldoInicial === null || o.saldoFinal === null) return { esperado: null, diferencia: null, requiereExplicacion: false }
  const esperado = o.saldoInicial + n(o.disposiciones) - n(o.amortizaciones)
  const diferencia = Math.round((o.saldoFinal - esperado) * 100) / 100
  return { esperado, diferencia, requiereExplicacion: Math.abs(diferencia) > TOLERANCIA_CONCILIACION }
}

const tieneMovimientos = (o: Obligacion) => [o.disposiciones, o.amortizaciones, o.intereses, o.comisiones].some((v) => (v ?? 0) !== 0)

export function validarObligacion(o: Obligacion, periodo: string, declaracion: Declaracion | null): ErrorCaptura[] {
  const e: ErrorCaptura[] = []
  const err = (campo: string, mensaje: string) => e.push({ campo, mensaje, obligacionId: o.id })
  if (!o.acreedor.trim()) err('acreedor', 'Indica el acreedor.')
  if (o.saldoInicial === null) err('saldoInicial', 'Indica el saldo inicial del mes.')
  if (o.saldoFinal === null) err('saldoFinal', 'Indica el saldo final del mes.')
  const montos: [keyof Obligacion, string][] = [
    ['saldoInicial', 'saldo inicial'],
    ['disposiciones', 'disposiciones'],
    ['amortizaciones', 'amortizaciones'],
    ['intereses', 'intereses'],
    ['comisiones', 'comisiones y otros cargos'],
    ['saldoFinal', 'saldo final'],
  ]
  for (const [campo, nombre] of montos) {
    const v = o[campo] as number | null
    if (v !== null && (!Number.isFinite(v) || v < 0)) err(campo, `El monto de ${nombre} no puede ser negativo.`)
  }
  if (o.fechaMovimiento && monthKey(o.fechaMovimiento) !== periodo) err('fechaMovimiento', 'La fecha debe estar dentro del mes que se reporta.')
  if (declaracion === 'sin-movimientos' && tieneMovimientos(o)) {
    err('movimientos', 'Declaraste "sin movimientos": disposiciones, amortizaciones, intereses y comisiones deben ir en cero o vacíos.')
  }
  const c = conciliar(o)
  if (c.requiereExplicacion && !o.explicacionDiferencia.trim()) {
    err('explicacionDiferencia', 'El saldo final no cuadra con el control orientativo: explica la diferencia (no impide enviar una vez explicada).')
  }
  return e
}

export function validarCaptura(c: Captura): ErrorCaptura[] {
  const e: ErrorCaptura[] = []
  if (!c.confirmado) e.push({ campo: 'confirmado', mensaje: 'Confirma el municipio y el periodo.' })
  if (!c.declaracion) e.push({ campo: 'declaracion', mensaje: 'Elige una declaración para el mes.' })
  if (c.declaracion === 'sin-deuda' && c.obligaciones.length > 0) {
    e.push({ campo: 'declaracion', mensaje: 'Declaraste "sin deuda" pero hay obligaciones registradas: elimínalas o cambia la declaración.' })
  }
  if ((c.declaracion === 'con-obligaciones' || c.declaracion === 'sin-movimientos') && c.obligaciones.length === 0) {
    e.push({ campo: 'obligaciones', mensaje: 'Registra al menos una obligación con su saldo.' })
  }
  if (c.declaracion !== 'sin-deuda') for (const o of c.obligaciones) e.push(...validarObligacion(o, c.periodo, c.declaracion))
  return e
}

export interface ResumenCaptura {
  obligaciones: number
  saldoInicial: number
  disposiciones: number
  amortizaciones: number
  intereses: number
  comisiones: number
  saldoFinal: number
  conDiferencia: number
}

/** Totales de una captura: saldos al inicio y cierre del mes y flujos del mes. */
export function resumirCaptura(c: Captura): ResumenCaptura {
  const os = c.declaracion === 'sin-deuda' ? [] : c.obligaciones
  const suma = (k: keyof Obligacion) => os.reduce((s, o) => s + ((o[k] as number | null) ?? 0), 0)
  return {
    obligaciones: os.length,
    saldoInicial: suma('saldoInicial'),
    disposiciones: suma('disposiciones'),
    amortizaciones: suma('amortizaciones'),
    intereses: suma('intereses'),
    comisiones: suma('comisiones'),
    saldoFinal: suma('saldoFinal'),
    conDiferencia: os.filter((o) => conciliar(o).requiereExplicacion).length,
  }
}

/** Texto de la invitación. En el prototipo se muestra, nunca se envía. */
export function textoInvitacion(municipio: string, periodoEtiqueta: string, enlace: string): string {
  return [
    `Asunto: Reporte mensual de deuda municipal · ${municipio} · ${periodoEtiqueta}`,
    '',
    `Enlace municipal de ${municipio}:`,
    '',
    `La Secretaría de Administración y Finanzas abrió el periodo ${periodoEtiqueta} para reportar las obligaciones financieras del municipio.`,
    'Le pedimos confirmar el periodo y declarar si el municipio no tiene deuda, no tuvo movimientos o registrar cada obligación con su evidencia.',
    '',
    `Acceso: ${enlace}`,
  ].join('\n')
}

// ---- Guardado local (borrador). No es persistencia real: vive solo en este navegador. ----

const CLAVE_ALMACEN = 'deuda-proto:municipal:v1'

export interface EstadoMunicipal {
  periodos: string[] // 'YYYY-MM', abiertos por SAFIN
  capturas: Record<string, Captura> // clave `${periodo}|${municipio}`
}

export const ESTADO_MUNICIPAL_VACIO: EstadoMunicipal = { periodos: [], capturas: {} }

export const claveCaptura = (periodo: string, municipio: string) => `${periodo}|${municipio}`

type AlmacenNavegador = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface Almacen {
  /** false si el navegador bloquea el almacenamiento: se trabaja solo en memoria. */
  disponible: boolean
  cargar(): EstadoMunicipal
  guardar(e: EstadoMunicipal): boolean
  borrar(): void
}

export function crearAlmacen(storage?: AlmacenNavegador | null): Almacen {
  let s: AlmacenNavegador | null = null
  try {
    s = storage === undefined ? window.localStorage : storage
    s?.setItem(`${CLAVE_ALMACEN}:prueba`, '1')
    s?.removeItem(`${CLAVE_ALMACEN}:prueba`)
  } catch {
    s = null
  }
  return {
    disponible: s !== null,
    cargar() {
      try {
        const crudo = s?.getItem(CLAVE_ALMACEN)
        if (!crudo) return ESTADO_MUNICIPAL_VACIO
        const e = JSON.parse(crudo) as EstadoMunicipal
        if (!Array.isArray(e.periodos) || !e.capturas || typeof e.capturas !== 'object') return ESTADO_MUNICIPAL_VACIO
        return { periodos: e.periodos, capturas: Object.fromEntries(Object.entries(e.capturas).map(([k, c]) => [k, normalizarCaptura(c)])) }
      } catch {
        return ESTADO_MUNICIPAL_VACIO
      }
    },
    guardar(e) {
      try {
        s?.setItem(CLAVE_ALMACEN, JSON.stringify(e))
        return s !== null
      } catch {
        return false
      }
    },
    borrar() {
      try {
        s?.removeItem(CLAVE_ALMACEN)
      } catch {
        // sin almacenamiento: nada que borrar
      }
    },
  }
}
