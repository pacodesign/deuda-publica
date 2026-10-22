/**
 * Expediente contractual de cada crédito. Lo que el prototipo no tiene se marca
 * como pendiente: no se inventan cuentas, fuentes de pago ni ligas a documentos.
 */
import type { Credito, Disposicion } from '@/types'

/**
 * Disposiciones registradas en los archivos fuente del área (nombres de hoja de cada
 * Excel, revisados el 21 oct 2026). Solo estructura: no se tomaron importes.
 */
const DISPOSICIONES_EN_ARCHIVO: Record<string, { archivo: string; hojas: string[] }> = {
  'bbva-806': {
    archivo: 'Crédito BBVA.xlsm',
    hojas: ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena'],
  },
  'santander-800': {
    archivo: 'Crédito Santander.xlsm',
    hojas: ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena'],
  },
  'bx-537': { archivo: 'Crédito BX.xlsm', hojas: ['Primera', 'Segunda', 'Tercera'] },
  'bx-254': { archivo: 'Crédito BX.xlsm', hojas: ['Única'] },
  'bx-120': { archivo: 'Crédito BX.xlsm', hojas: ['Primera', 'Segunda'] },
}

export interface DocumentoContractual {
  tipo: string
  descripcion: string
}

/** Tipos de documento del expediente (fuente F9 del handover). Ninguno está cargado en el prototipo. */
export const DOCUMENTOS_EXPEDIENTE: DocumentoContractual[] = [
  { tipo: 'Contrato de crédito', descripcion: 'Contrato original firmado con el acreedor.' },
  { tipo: 'Convenios modificatorios', descripcion: 'Cambios a tasa, plazo u otras condiciones.' },
  { tipo: 'Decreto de autorización', descripcion: 'Autorización del Congreso del Estado.' },
  { tipo: 'Constancia de inscripción RPU', descripcion: 'Registro Público Único de financiamientos.' },
  { tipo: 'Tabla de amortización', descripcion: 'Calendario de pagos pactado.' },
  { tipo: 'Contrato de fideicomiso / fuente de pago', descripcion: 'Mecanismo de pago, si aplica.' },
]

export interface ExpedienteCredito {
  claveRpu: string
  banco: string
  /** null = pendiente de captura (dato restringido). */
  cuentaPago: string | null
  fuentePago: string | null
  porcentajeAfectado: number | null
  fechaPrimeraDisposicion: string
  periodicidadAmortizacion: string
  /** true si la periodicidad es un supuesto del prototipo y no viene del contrato. */
  periodicidadEsSupuesto: boolean
}

export function expedienteDe(credito: Credito): ExpedienteCredito {
  const fechas = credito.disposiciones.map((d) => d.fechaDisposicion).sort()
  const cuponCero = credito.tipoFinanciamiento === 'Bono cupón cero'
  return {
    claveRpu: credito.srpu,
    banco: credito.acreedor,
    cuentaPago: null,
    fuentePago: null,
    porcentajeAfectado: null,
    fechaPrimeraDisposicion: fechas[0],
    periodicidadAmortizacion: cuponCero ? 'Pago único al vencimiento' : 'Mensual',
    periodicidadEsSupuesto: true,
  }
}

export interface FilaDisposicionExpediente {
  numero: string
  /** Disposición con datos en el prototipo; null si solo existe en el archivo fuente. */
  disposicion: Disposicion | null
  enArchivo: boolean
}

export interface RegistroDisposiciones {
  archivo: string | null
  filas: FilaDisposicionExpediente[]
  /** true si las disposiciones del prototipo no coinciden con las hojas del archivo fuente. */
  difiereDelArchivo: boolean
}

/**
 * Cruza las disposiciones del prototipo con las registradas en el archivo fuente.
 * Las que solo están en el archivo aparecen sin importes; las que solo están en el
 * prototipo se señalan para revisión.
 */
export function disposicionesConRegistro(credito: Credito): RegistroDisposiciones {
  const registro = DISPOSICIONES_EN_ARCHIVO[credito.id]
  if (!registro) {
    return {
      archivo: null,
      filas: credito.disposiciones.map((d) => ({ numero: d.numero, disposicion: d, enArchivo: false })),
      difiereDelArchivo: false,
    }
  }
  const porNumero = new Map(credito.disposiciones.map((d) => [d.numero, d]))
  const filas: FilaDisposicionExpediente[] = registro.hojas.map((hoja) => ({
    numero: hoja,
    disposicion: porNumero.get(hoja) ?? null,
    enArchivo: true,
  }))
  const soloPrototipo = credito.disposiciones.filter((d) => !registro.hojas.includes(d.numero))
  filas.push(...soloPrototipo.map((d) => ({ numero: d.numero, disposicion: d, enArchivo: false })))
  const difiereDelArchivo = soloPrototipo.length > 0 || filas.some((f) => f.disposicion === null)
  return { archivo: registro.archivo, filas, difiereDelArchivo }
}

// ---- Expediente integral (ajuste A03, 22 oct 2026) ----

export const PENDIENTE = 'Pendiente de información'

/**
 * De dónde sale cada dato del expediente:
 * - archivo-fuente: estructura tomada de los Excel del área (sin importes).
 * - prototipo: dato del seed de demostración.
 * - derivado: calculado por el prototipo a partir de pagos o fechas de demostración.
 * - pendiente: no hay fuente; se muestra "Pendiente de información".
 */
export type OrigenDato = 'archivo-fuente' | 'prototipo' | 'derivado' | 'pendiente'

export type SeccionExpediente =
  | 'Identificación'
  | 'Montos y fechas'
  | 'Amortización'
  | 'Tasas'
  | 'Registros'
  | 'Condiciones contractuales'

export interface CampoExpediente {
  id: string
  seccion: SeccionExpediente
  etiqueta: string
  /** null = pendiente de información. */
  valor: string | null
  origen: OrigenDato
  /** Cómo se obtuvo o qué falta para completarlo. */
  trazabilidad: string
}

const pend = (id: string, seccion: SeccionExpediente, etiqueta: string, falta: string): CampoExpediente => ({
  id,
  seccion,
  etiqueta,
  valor: null,
  origen: 'pendiente',
  trazabilidad: falta,
})

export interface ContextoExpediente {
  /** Corte del periodo seleccionado ('YYYY-MM') o null si no hay corte. */
  corte: string | null
  saldoAlCorte: number | null
  capitalAmortizadoAlCorte: number | null
  tasaAlCorte: { referencia: number; sobretasa: number; integrada: number; vigenteDesde: string } | null
  formatoMoneda: (v: number) => string
  formatoFecha: (iso: string) => string
  formatoTasa: (v: number) => string
}

/** Campos del expediente integral, agrupados por sección, con origen y trazabilidad. */
export function camposExpediente(credito: Credito, ctx: ContextoExpediente): CampoExpediente[] {
  const cuponCero = credito.tipoFinanciamiento === 'Bono cupón cero'
  const registro = disposicionesConRegistro(credito)
  const fechas = credito.disposiciones.map((d) => d.fechaDisposicion).sort()
  const dispuesto = credito.disposiciones.reduce((s, d) => s + d.montoDispuesto, 0)
  const plazoMeses = Math.round(
    (new Date(`${credito.fechaVencimiento}T00:00:00`).getTime() - new Date(`${credito.fechaContratacion}T00:00:00`).getTime()) / (30.4375 * 86_400_000),
  )
  const enArchivo = registro.filas.filter((f) => f.enArchivo).length
  const { formatoMoneda: $, formatoFecha: f, formatoTasa: t } = ctx

  const campos: CampoExpediente[] = [
    // Identificación
    { id: 'acreedor', seccion: 'Identificación', etiqueta: 'Acreedor', valor: credito.acreedor, origen: 'prototipo', trazabilidad: 'Seed de demostración; el archivo del área lo nombra por acreedor.' },
    { id: 'tipo', seccion: 'Identificación', etiqueta: 'Tipo de financiamiento', valor: credito.tipoFinanciamiento, origen: 'prototipo', trazabilidad: 'Seed de demostración.' },
    pend('deudor', 'Identificación', 'Deudor u obligado', 'Contrato de crédito (F9).'),
    pend('cuenta', 'Identificación', 'Cuenta bancaria de pago', 'Dato restringido: contrato o instrucción de pago; definir quién puede verlo.'),
    pend('banco-cuenta', 'Identificación', 'Banco de la cuenta de pago', 'Instrucción de pago o contrato de fideicomiso.'),
    // Montos y fechas
    {
      id: 'monto-contratado',
      seccion: 'Montos y fechas',
      etiqueta: 'Monto contratado',
      valor: $(credito.montoContratado),
      origen: 'derivado',
      trazabilidad: 'En el prototipo es la suma de las disposiciones cargadas; confirmar contra el contrato.',
    },
    { id: 'monto-dispuesto', seccion: 'Montos y fechas', etiqueta: 'Monto dispuesto (disposiciones con datos)', valor: $(dispuesto), origen: 'derivado', trazabilidad: 'Suma de las disposiciones con importe en el prototipo.' },
    pend('monto-por-disponer', 'Montos y fechas', 'Monto por disponer', 'Requiere el monto contratado del contrato.'),
    { id: 'fecha-contratacion', seccion: 'Montos y fechas', etiqueta: 'Fecha de contratación', valor: f(credito.fechaContratacion), origen: 'prototipo', trazabilidad: 'Seed de demostración; confirmar contra el contrato.' },
    { id: 'primera-disposicion', seccion: 'Montos y fechas', etiqueta: 'Primera disposición', valor: fechas[0] ? f(fechas[0]) : null, origen: fechas[0] ? 'prototipo' : 'pendiente', trazabilidad: 'Fechas de las disposiciones cargadas.' },
    { id: 'ultima-disposicion', seccion: 'Montos y fechas', etiqueta: 'Última disposición con datos', valor: fechas.length ? f(fechas[fechas.length - 1]) : null, origen: fechas.length ? 'prototipo' : 'pendiente', trazabilidad: 'Fechas de las disposiciones cargadas.' },
    registro.archivo
      ? {
          id: 'disposiciones',
          seccion: 'Montos y fechas',
          etiqueta: 'Disposiciones',
          valor: `${enArchivo} en el archivo fuente · ${registro.filas.filter((x) => x.disposicion && x.enArchivo).length} con importes en el prototipo`,
          origen: 'archivo-fuente',
          trazabilidad: `Hojas de ${registro.archivo} (solo estructura, sin importes).`,
        }
      : { id: 'disposiciones', seccion: 'Montos y fechas', etiqueta: 'Disposiciones', valor: String(credito.disposiciones.length), origen: 'prototipo', trazabilidad: 'Seed de demostración; sin archivo fuente registrado para cotejar.' },
    { id: 'vencimiento', seccion: 'Montos y fechas', etiqueta: 'Fecha de vencimiento', valor: f(credito.fechaVencimiento), origen: 'prototipo', trazabilidad: 'Seed de demostración; confirmar contra el contrato.' },
    { id: 'plazo', seccion: 'Montos y fechas', etiqueta: 'Plazo', valor: `${plazoMeses} meses`, origen: 'derivado', trazabilidad: 'Meses entre contratación y vencimiento.' },
    // Amortización
    pend('esquema', 'Amortización', 'Esquema de amortización contractual', 'Tabla de amortización del contrato.'),
    {
      id: 'calendario-prototipo',
      seccion: 'Amortización',
      etiqueta: 'Calendario usado por el prototipo',
      valor: cuponCero ? 'Pago único al vencimiento' : 'Mensual, lineal por disposición',
      origen: 'prototipo',
      trazabilidad: 'Supuesto de los datos de demostración; no es el calendario contractual.',
    },
    pend('gracia', 'Amortización', 'Periodo de gracia', 'Contrato de crédito.'),
    {
      id: 'amortizado',
      seccion: 'Amortización',
      etiqueta: 'Capital amortizado al corte',
      valor: ctx.capitalAmortizadoAlCorte === null ? null : $(ctx.capitalAmortizadoAlCorte),
      origen: ctx.capitalAmortizadoAlCorte === null ? 'pendiente' : 'derivado',
      trazabilidad: 'Monto dispuesto − saldo insoluto al corte (concilia con el saldo).',
    },
    {
      id: 'saldo',
      seccion: 'Amortización',
      etiqueta: 'Saldo insoluto al corte',
      valor: ctx.saldoAlCorte === null ? null : $(ctx.saldoAlCorte),
      origen: ctx.saldoAlCorte === null ? 'pendiente' : 'derivado',
      trazabilidad: 'Saldo posterior al último pago registrado hasta el corte.',
    },
    // Tasas
    {
      id: 'tipo-tasa',
      seccion: 'Tasas',
      etiqueta: 'Tipo de tasa',
      valor: cuponCero ? 'No aplica (bono cupón cero)' : `Variable · ${credito.tasaReferenciaNombre} + sobretasa`,
      origen: 'prototipo',
      trazabilidad: 'Seed de demostración.',
    },
    {
      id: 'tasa-vigente',
      seccion: 'Tasas',
      etiqueta: 'Tasa vigente en el periodo',
      valor: cuponCero ? 'No aplica' : ctx.tasaAlCorte ? `${t(ctx.tasaAlCorte.integrada)} (TIIE ${t(ctx.tasaAlCorte.referencia)} + ${t(ctx.tasaAlCorte.sobretasa)})` : null,
      origen: cuponCero ? 'prototipo' : ctx.tasaAlCorte ? 'derivado' : 'pendiente',
      trazabilidad: 'TIIE del mes de corte (tabla simulada) + sobretasa vigente en esa fecha según el historial.',
    },
    {
      id: 'sobretasa-pactada',
      seccion: 'Tasas',
      etiqueta: 'Sobretasa pactada originalmente',
      valor: cuponCero ? 'No aplica' : t(credito.sobretasa),
      origen: 'prototipo',
      trazabilidad: 'Primera versión del historial de sobretasa (seed de demostración).',
    },
    pend('convencion', 'Tasas', 'Convención de cálculo de intereses', 'Contrato (p. ej. días naturales / 360). El prototipo usa tasa anual / 12.'),
    pend('determinacion-tasa', 'Tasas', 'Fecha de determinación de la tasa', 'Contrato de crédito.'),
    // Registros
    { id: 'rpu', seccion: 'Registros', etiqueta: 'Clave de inscripción RPU', valor: credito.srpu, origen: 'prototipo', trazabilidad: 'Clave simulada del prototipo; la real se coteja en el Registro Público Único (F5).' },
    pend('fecha-rpu', 'Registros', 'Fecha de inscripción RPU', 'Constancia de inscripción en el Registro Público Único.'),
    pend('registro-estatal', 'Registros', 'Inscripción en el registro estatal', 'Registro de obligaciones del Estado.'),
    pend('decreto', 'Registros', 'Decreto de autorización', 'Decreto del Congreso del Estado.'),
    // Condiciones contractuales
    pend('fuente-pago', 'Condiciones contractuales', 'Fuente de pago', 'Contrato o fideicomiso (p. ej. Fondo General de Participaciones).'),
    pend('porcentaje-afectado', 'Condiciones contractuales', 'Porcentaje afectado', 'Contrato o decreto.'),
    pend('garantia', 'Condiciones contractuales', 'Garantía o mecanismo de pago', 'Contrato de fideicomiso o mandato.'),
    pend('destino', 'Condiciones contractuales', 'Destino de los recursos', 'Contrato y decreto de autorización.'),
    pend('comisiones', 'Condiciones contractuales', 'Comisiones pactadas', 'Contrato de crédito.'),
    pend('obligaciones', 'Condiciones contractuales', 'Obligaciones de hacer y no hacer', 'Contrato de crédito.'),
    pend('vencimiento-anticipado', 'Condiciones contractuales', 'Causales de vencimiento anticipado', 'Contrato de crédito.'),
    pend('calificacion', 'Condiciones contractuales', 'Calificación crediticia requerida', 'Contrato de crédito (cláusula de ajuste de sobretasa, si existe).'),
  ]
  return campos
}

export type EstadoDocumento = 'pendiente' | 'disponible-prototipo' | 'referencia-origen'

export interface DocumentoExpediente {
  /** Identificador estable del vínculo documento–crédito. */
  id: string
  creditoId: string
  grupo: 'Contrato' | 'Convenios modificatorios' | 'Tablas de amortización' | 'Registros y autorizaciones' | 'Fuente de pago' | 'Archivos de origen'
  titulo: string
  descripcion: string
  estado: EstadoDocumento
  /** Ruta interna del prototipo; nunca una liga inventada. */
  rutaInterna: string | null
}

/** Documentos vinculados a un crédito. Sin documentos reales: pendientes; sin ligas inventadas. */
export function documentosDe(credito: Credito, archivoPagos: string): DocumentoExpediente[] {
  const base = (grupo: DocumentoExpediente['grupo'], clave: string, titulo: string, descripcion: string, estado: EstadoDocumento = 'pendiente', rutaInterna: string | null = null) => ({
    id: `${credito.id}:${clave}`,
    creditoId: credito.id,
    grupo,
    titulo,
    descripcion,
    estado,
    rutaInterna,
  })
  const registro = disposicionesConRegistro(credito)
  return [
    base('Contrato', 'contrato', 'Contrato de crédito', 'Contrato original firmado con el acreedor.'),
    ...credito.historialSobretasa.slice(1).map((v) =>
      base('Convenios modificatorios', `convenio-${v.desde}`, `Convenio que respalda el cambio de sobretasa del ${v.desde}`, `${v.nota}${v.esDemo ? ' (cambio ilustrativo del prototipo)' : ''}.`),
    ),
    base('Convenios modificatorios', 'convenios-otros', 'Otros convenios modificatorios', 'Cambios a plazo, calendario u otras condiciones.'),
    base('Tablas de amortización', 'tabla-contractual', 'Tabla de amortización contractual', 'Calendario de pagos pactado con el acreedor.'),
    ...credito.disposiciones.map((d) =>
      base(
        'Tablas de amortización',
        `pagos-${d.id}`,
        `Pagos registrados · disposición ${d.numero}`,
        'Historial de pagos de la disposición en el prototipo (datos de demostración), con su origen por pago.',
        'disponible-prototipo',
        `/deuda/${credito.id}/${d.id}`,
      ),
    ),
    base('Registros y autorizaciones', 'constancia-rpu', 'Constancia de inscripción RPU', 'Registro Público Único de financiamientos.'),
    base('Registros y autorizaciones', 'decreto', 'Decreto de autorización', 'Autorización del Congreso del Estado.'),
    base('Fuente de pago', 'fideicomiso', 'Contrato de fideicomiso o mandato de pago', 'Mecanismo de fuente de pago, si aplica.'),
    base(
      'Archivos de origen',
      'archivo-pagos',
      `Archivo del área: ${registro.archivo ?? archivoPagos}`,
      registro.archivo
        ? `Archivo operativo del área con una hoja por disposición (${registro.filas.filter((x) => x.enArchivo).map((x) => x.numero).join(', ')}). Se consulta en la carpeta del área; no está incluido en el prototipo.`
        : 'Archivo operativo del área referido por los pagos del prototipo. Se consulta en la carpeta del área; no está incluido en el prototipo.',
      'referencia-origen',
    ),
  ]
}
