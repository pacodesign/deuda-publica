/**
 * Escenarios de referencia de la simulación (IT07). Contienen SOLO datos de entrada hipotéticos (contrato,
 * disposiciones, calendario y TIIE simuladas): ningún resultado. Los intereses, diferencias y saldos los
 * produce el motor cuando el usuario opera cada mes. Las TIIE son ficticias: no son valores de Banxico.
 */
import { generarPeriodos, sumarDias } from '../operacion/calculo/amortizacion'
import type { RepositorioSimulacion, Resultado } from './almacen'
import type { ConfiguracionDemo, CreditoDemo, DisposicionDemo } from './tipos'

export const ID_ESCENARIO_001 = 'DEMO-CRED-001'
export const ID_ESCENARIO_002 = 'DEMO-CRED-002'

export const CREDITO_001: Omit<CreditoDemo, 'creadoEn'> = {
  id: ID_ESCENARIO_001,
  nombre: 'Crédito DEMO 001 — Financiamiento hipotético de tasa variable',
  acreedor: 'Banco Ejemplo',
  tipoFinanciamiento: 'Crédito simple',
  moneda: 'MXN',
  descripcion: 'Escenario de referencia IT07. Contrato hipotético para demostrar la operación mensual sin hojas de cálculo.',
  referenciaContractual: 'CONTRATO-DEMO-001 (simulado)',
  fechaContratacion: '2026-01-15',
  fechaVencimiento: '2027-01-25',
  montoContratado: '12000000.00',
  fechaPrimeraDisposicion: '2026-01-26',
  tipoTasa: 'variable',
  periodicidad: 'mensual',
  numeroDisposiciones: 1,
  naturaleza: 'simulacion',
}

/** Disposición con calendario generado por la convención DEMO y ajustes explícitos de fecha de referencia. */
function disposicion(clave: string, numero: number, fecha: string, monto: string, diaCorte: number, n: number, ajustes: Record<number, string> = {}): DisposicionDemo {
  return {
    clave,
    numero,
    fecha,
    monto,
    inicioCalendario: fecha,
    diaCorte,
    numeroPeriodos: n,
    periodos: generarPeriodos(fecha, diaCorte, n).map((p) => ({ ...p, fechaReferenciaTasa: ajustes[p.numero] ?? p.fechaReferenciaTasa })),
  }
}

export const CONFIGURACION_001: ConfiguracionDemo = {
  condiciones: {
    tipoTasa: 'variable',
    tasaReferencia: 'TIIE28',
    tasaFija: null,
    plantilla: 'interes-simple-act-360',
    convencionDias: 'fin-menos-inicio-mas-uno',
    esquema: 'lineal',
    politicaVigencia: 'bloquear-si-cruza',
    sobretasas: [{ id: 'sobretasa-1', valor: '0.75', vigenteDesde: '2026-01-15', motivo: 'Contrato DEMO (condición inicial)', registradoEnVersion: 0 }],
  },
  // Febrero toma la TIIE del 23 de enero de 2026 (fecha de referencia fijada en el escenario, no derivada).
  disposiciones: [disposicion('D1', 1, '2026-01-26', '12000000.00', 25, 12, { 1: '2026-01-23' })],
}

/** TIIE 28 simuladas (ficticias) del escenario. */
export const TIIE_001: [string, string][] = [
  ['2026-01-23', '7.00'],
  ['2026-02-25', '6.80'],
  ['2026-03-25', '6.60'],
]

export const CREDITO_002: Omit<CreditoDemo, 'creadoEn'> = {
  ...CREDITO_001,
  id: ID_ESCENARIO_002,
  nombre: 'Crédito DEMO 002 — Financiamiento hipotético con dos disposiciones',
  descripcion: 'Escenario IT07 con dos disposiciones de fechas y montos distintos y una misma regla contractual DEMO.',
  referenciaContractual: 'CONTRATO-DEMO-002 (simulado)',
  fechaVencimiento: '2027-06-30',
  montoContratado: '20000000.00',
  numeroDisposiciones: 2,
}

export const CONFIGURACION_002: ConfiguracionDemo = {
  condiciones: { ...CONFIGURACION_001.condiciones },
  disposiciones: [
    disposicion('D1', 1, '2026-01-26', '8000000.00', 25, 12, { 1: '2026-01-23' }),
    disposicion('D2', 2, '2026-02-10', '5000000.00', 9, 12),
  ],
}

/** TIIE adicionales para las fechas de referencia de la disposición D2 (ficticias). */
export const TIIE_002: [string, string][] = [
  ['2026-02-09', '7.05'],
  ['2026-03-09', '6.85'],
]

/** Carga un escenario de referencia a través del mismo repositorio que usa la interfaz. */
export function cargarEscenario(repo: RepositorioSimulacion, cual: '001' | '002'): Resultado<string> {
  const credito = cual === '001' ? CREDITO_001 : CREDITO_002
  const cfg = cual === '001' ? CONFIGURACION_001 : CONFIGURACION_002
  const tasas = cual === '001' ? TIIE_001 : [...TIIE_001, ...TIIE_002]
  const r = repo.crearCredito(credito)
  if (!r.ok) return r
  const b = repo.guardarBorrador(credito.id, structuredClone(cfg))
  if (!b.ok) return b
  const v = repo.confirmarVersion(credito.id, 'Contrato DEMO inicial (escenario de referencia).')
  if (!v.ok) return v
  const existentes = repo.estado().tasas
  for (const [fecha, valor] of tasas) {
    if (existentes.some((t) => t.fecha === fecha)) continue
    const t = repo.registrarTasa(fecha, valor, null)
    if (!t.ok) return t
  }
  return { ok: true, valor: credito.id }
}

// ---------- Relleno de formularios con datos DEMO (no guarda nada: el usuario revisa y confirma) ----------

/** Datos del formulario de alta: los del escenario 001 con el siguiente identificador libre. */
export function datosAltaDemo(idLibre: string) {
  const c = CREDITO_001
  return {
    id: idLibre,
    nombre: idLibre === ID_ESCENARIO_001 ? c.nombre : `Crédito ${idLibre} — Financiamiento hipotético de tasa variable`,
    acreedor: c.acreedor,
    tipoFinanciamiento: c.tipoFinanciamiento,
    moneda: c.moneda as string,
    descripcion: 'Crédito hipotético para practicar la operación mensual. Datos DEMO, no oficiales.',
    referenciaContractual: `CONTRATO-${idLibre} (simulado)`,
    fechaContratacion: c.fechaContratacion,
    fechaVencimiento: c.fechaVencimiento,
    montoContratado: c.montoContratado,
    fechaPrimeraDisposicion: c.fechaPrimeraDisposicion,
    tipoTasa: c.tipoTasa,
    numeroDisposiciones: String(c.numeroDisposiciones),
  }
}

/**
 * Configuración DEMO para el borrador de un crédito. Si el crédito tiene los datos del escenario 001, es
 * exactamente su configuración (incluida la fecha de referencia del 23/01/2026). Si no, se deriva de los
 * datos del crédito: sobretasa 0.75 pp desde la contratación, montos iguales que no exceden lo contratado,
 * corte el día 25 y hasta 12 periodos mensuales dentro del vencimiento.
 */
export function configuracionDemoPara(c: Pick<CreditoDemo, 'fechaContratacion' | 'fechaVencimiento' | 'montoContratado' | 'fechaPrimeraDisposicion' | 'tipoTasa' | 'numeroDisposiciones'>): ConfiguracionDemo {
  const mismo = (['fechaContratacion', 'fechaVencimiento', 'montoContratado', 'fechaPrimeraDisposicion', 'tipoTasa', 'numeroDisposiciones'] as const).every((k) => c[k] === CREDITO_001[k])
  if (mismo) return structuredClone(CONFIGURACION_001)
  const n = c.numeroDisposiciones
  const centavos = BigInt(c.montoContratado.replace('.', '')) / BigInt(n)
  const monto = `${centavos / 100n}.${String(centavos % 100n).padStart(2, '0')}`
  const disposiciones = Array.from({ length: n }, (_, i) => {
    const fecha = sumarDias(c.fechaPrimeraDisposicion, 15 * i)
    let periodos = 12
    while (periodos > 1 && generarPeriodos(fecha, 25, periodos).at(-1)!.fin > c.fechaVencimiento) periodos--
    return disposicion(`D${i + 1}`, i + 1, fecha, monto, 25, periodos)
  })
  return {
    condiciones: {
      ...CONFIGURACION_001.condiciones,
      tipoTasa: c.tipoTasa,
      tasaFija: c.tipoTasa === 'fija' ? '8.5' : null,
      sobretasas: c.tipoTasa === 'fija' ? [] : [{ id: 'sobretasa-1', valor: '0.75', vigenteDesde: c.fechaContratacion, motivo: 'Contrato DEMO (condición inicial)', registradoEnVersion: 0 }],
    },
    disposiciones,
  }
}

/** TIIE simuladas conocidas de los escenarios (ficticias). */
const TIIE_ESCENARIOS = new Map([...TIIE_001, ...TIIE_002])

/**
 * Siguiente TIIE simulada a registrar: la primera fecha de referencia del calendario que aún no tiene
 * tasa, con el valor ficticio del escenario si existe; si no, 7.00 % como valor ficticio sugerido.
 */
export function tiieDemoPara(fechasFaltantes: string[]): { fecha: string; valor: string; delEscenario: boolean } | null {
  const fecha = fechasFaltantes[0]
  if (!fecha) return null
  const v = TIIE_ESCENARIOS.get(fecha)
  return { fecha, valor: v ?? '7.00', delEscenario: v !== undefined }
}
