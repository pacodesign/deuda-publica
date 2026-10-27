/**
 * Formato 02 · Estado de la deuda pública a cargo del Poder Ejecutivo.
 * Replica la estructura de la hoja "Formato 02" del archivo trimestral del área
 * (05 Reporte 2T2026 General). Los flujos son acumulados de enero al corte; los
 * saldos son existencias al 31 de diciembre anterior y al corte.
 * Los bonos cupón cero van en su propia sección y no se suman al consolidado
 * (nota 3 del formato).
 */
import type { Credito } from '@/types'
import { CREDITOS, PAGOS_FLAT, saldoCreditoEnCorte } from '../generate'
import { DISPONIBILIDAD, totalSaldoEnCorte } from '../queries'
import { monthKey } from '@/utils/dates'
import type { ConsolidadoTrimestral } from '../municipal/consolidado'
import {
  cierreAnioAnterior,
  convertirPeriodo,
  periodoRango,
  resolverPeriodo,
  type Periodo,
  type PeriodoResuelto,
} from '@/utils/periodos'

export interface FilaCreditoF02 {
  creditoId: string
  deudor: string
  acreedor: string
  credito: string
  claveRpu: string
  /** Saldo al 31 de diciembre del año anterior; null si ese corte no existe. */
  montoAnterior: number | null
  endeudamiento: number
  desendeudamiento: number
  /** null = sin información en el prototipo (no se presenta como cero). */
  descuentos: number | null
  revaluaciones: number | null
  interesesPagados: number
  saldoAlCorte: number
  vencimiento: string
  /**
   * saldo al corte − (saldo anterior + endeudamiento − desendeudamiento).
   * Puede ser distinto de 0 (centavos); el modelo lo atribuye al redondeo de los pagos, pendiente de confirmar. null si no hay saldo anterior.
   */
  diferenciaConciliacion: number | null
}

export interface TotalesF02 {
  montoAnterior: number | null
  endeudamiento: number
  desendeudamiento: number
  interesesPagados: number
  saldoAlCorte: number
}

export interface SubseccionF02 {
  titulo: 'Corto plazo' | 'Largo plazo'
  filas: FilaCreditoF02[]
  /** Texto cuando no hay filas. */
  sinFilas?: string
}

export interface SeccionF02 {
  id: string
  titulo: string
  subsecciones: SubseccionF02[]
  total: TotalesF02
  /** false para bonos cupón cero: se muestran pero no se suman al consolidado. */
  sumaEnConsolidado: boolean
  nota?: string
}

export interface SeccionSinDatos {
  titulo: string
  nota: string
}

export interface Formato02 {
  resuelto: PeriodoResuelto
  /** El formato es trimestral: si el periodo elegido era otro, se usa su trimestre. */
  periodoAjustado: boolean
  corteSaldo: string
  corteAnterior: string
  /** Meses acumulados en los flujos (enero al corte). */
  mesesFlujo: string[]
  consolidado: TotalesF02
  secciones: SeccionF02[]
  sinInformacion: SeccionSinDatos[]
  /** Apartado municipal: pendiente, o el consolidado trimestral VALIDADO de la captura municipal simulada (C02). */
  municipal: SeccionSinDatos & { consolidado: ConsolidadoTrimestral | null }
  conciliacion: { saldoPlataforma: number; saldoFormato: number; diferencia: number; explicacion: string }
  notas: string[]
}

const DEUDOR = 'Poder Ejecutivo del Estado'

function corteDisponible(mk: string) {
  return mk >= DISPONIBILIDAD.primero && mk <= DISPONIBILIDAD.ultimo
}

function filaCredito(c: Credito, corte: string, corteAnterior: string, meses: Set<string>): FilaCreditoF02 {
  const pagos = PAGOS_FLAT.filter((p) => p.creditoId === c.id && meses.has(monthKey(p.fecha)))
  const inicioEjercicio = `${corte.slice(0, 4)}-01`
  const montoAnterior = corteDisponible(corteAnterior) ? saldoCreditoEnCorte(c, corteAnterior) : null
  const endeudamiento = c.disposiciones
    .filter((d) => monthKey(d.fechaDisposicion) >= inicioEjercicio && monthKey(d.fechaDisposicion) <= corte)
    .reduce((s, d) => s + d.montoDispuesto, 0)
  const desendeudamiento = pagos.reduce((s, p) => s + p.capital, 0)
  const saldoAlCorte = saldoCreditoEnCorte(c, corte)
  return {
    creditoId: c.id,
    deudor: DEUDOR,
    acreedor: c.acreedor,
    credito: c.nombre,
    claveRpu: c.srpu,
    montoAnterior,
    endeudamiento,
    desendeudamiento,
    descuentos: null,
    revaluaciones: null,
    interesesPagados: pagos.reduce((s, p) => s + p.intereses, 0),
    saldoAlCorte,
    vencimiento: c.fechaVencimiento,
    diferenciaConciliacion:
      montoAnterior === null ? null : Math.round((saldoAlCorte - (montoAnterior + endeudamiento - desendeudamiento)) * 100) / 100,
  }
}

export function totalizar(filas: FilaCreditoF02[]): TotalesF02 {
  const sinAnterior = filas.some((f) => f.montoAnterior === null)
  return {
    montoAnterior: sinAnterior ? null : filas.reduce((s, f) => s + (f.montoAnterior ?? 0), 0),
    endeudamiento: filas.reduce((s, f) => s + f.endeudamiento, 0),
    desendeudamiento: filas.reduce((s, f) => s + f.desendeudamiento, 0),
    interesesPagados: filas.reduce((s, f) => s + f.interesesPagados, 0),
    saldoAlCorte: filas.reduce((s, f) => s + f.saldoAlCorte, 0),
  }
}

function sumarTotales(ts: TotalesF02[]): TotalesF02 {
  return {
    montoAnterior: ts.some((t) => t.montoAnterior === null) ? null : ts.reduce((s, t) => s + (t.montoAnterior ?? 0), 0),
    endeudamiento: ts.reduce((s, t) => s + t.endeudamiento, 0),
    desendeudamiento: ts.reduce((s, t) => s + t.desendeudamiento, 0),
    interesesPagados: ts.reduce((s, t) => s + t.interesesPagados, 0),
    saldoAlCorte: ts.reduce((s, t) => s + t.saldoAlCorte, 0),
  }
}

const SIN_CORTO_PLAZO = 'Sin créditos de corto plazo en el prototipo'

/** Genera el Formato 02 para el trimestre del periodo; null si no hay cortes. */
export function generarFormato02Institucional(
  periodo: Periodo,
  /** Proveedor del consolidado municipal del trimestre (lo lee la pantalla del navegador); opcional. */
  municipalDelTrimestre?: (anio: number, trimestre: number) => ConsolidadoTrimestral | null,
): Formato02 | null {
  const trimestral = periodo.tipo === 'trimestre' ? periodo : convertirPeriodo(periodo, 'trimestre', DISPONIBILIDAD)
  const municipal = municipalDelTrimestre?.(Number(trimestral.inicio.slice(0, 4)), Math.ceil(Number(trimestral.fin.slice(5)) / 3)) ?? null
  const conMunicipal = municipal !== null && municipal.filas.length > 0
  const resuelto = resolverPeriodo(trimestral, DISPONIBILIDAD)
  const corte = resuelto.corteSaldo
  if (!corte) return null

  const corteAnterior = cierreAnioAnterior(corte)
  const acumulado = resolverPeriodo(periodoRango(`${corte.slice(0, 4)}-01`, corte), DISPONIBILIDAD)
  const meses = new Set(acumulado.mesesFlujo)

  const filasDe = (pred: (c: Credito) => boolean) =>
    CREDITOS.filter(pred)
      .map((c) => filaCredito(c, corte, corteAnterior, meses))
      .sort((a, b) => a.acreedor.localeCompare(b.acreedor) || a.credito.localeCompare(b.credito))

  const esBcc = (c: Credito) => c.tipoFinanciamiento === 'Bono cupón cero'
  const seccion = (id: string, titulo: string, filas: FilaCreditoF02[], sumaEnConsolidado = true, nota?: string): SeccionF02 => ({
    id,
    titulo,
    subsecciones: [
      { titulo: 'Corto plazo', filas: [], sinFilas: SIN_CORTO_PLAZO },
      { titulo: 'Largo plazo', filas, sinFilas: filas.length === 0 ? 'Sin créditos registrados' : undefined },
    ],
    total: totalizar(filas),
    sumaEnConsolidado,
    nota,
  })

  const secciones: SeccionF02[] = [
    seccion('banca-comercial', 'Deuda directa · Banca comercial', filasDe((c) => c.categoria === 'Banca comercial' && !esBcc(c))),
    seccion('banca-desarrollo', 'Deuda directa · Banca de desarrollo', filasDe((c) => c.categoria === 'Banca de desarrollo' && !esBcc(c))),
    seccion(
      'bonos-cupon-cero',
      'Emisiones bursátiles · Bonos cupón cero',
      filasDe(esBcc),
      false,
      'Bonos cupón cero: el capital lo paga el Gobierno Federal por cuenta del Estado; no se consideran en la suma del consolidado.',
    ),
  ]

  const consolidado = sumarTotales(secciones.filter((s) => s.sumaEnConsolidado).map((s) => s.total))
  const saldoPlataforma = totalSaldoEnCorte(corte)
  const diferencia = saldoPlataforma - consolidado.saldoAlCorte
  // La explicación se calcula (no se supone): diferencia vs saldo de las secciones que el formato no suma.
  const excluido = secciones.filter((s) => !s.sumaEnConsolidado).reduce((t, s) => t + s.total.saldoAlCorte, 0)
  const centavos = (v: number) => Math.round(v * 100)
  const residuo = (centavos(diferencia) - centavos(excluido)) / 100

  return {
    resuelto,
    periodoAjustado: periodo.tipo !== 'trimestre',
    corteSaldo: corte,
    corteAnterior,
    mesesFlujo: acumulado.mesesFlujo,
    consolidado,
    secciones,
    sinInformacion: [
      { titulo: 'Administración pública paraestatal', nota: 'Sin información en el prototipo' },
      { titulo: 'Deuda indirecta', nota: 'Sin información en el prototipo' },
    ],
    municipal: {
      titulo: 'Deuda de los ayuntamientos sin aval del Poder Ejecutivo del Estado',
      nota: conMunicipal
        ? `Captura municipal SIMULADA (navegador) · solo validadas o congeladas · ${municipal!.filas.length} municipio(s), ${municipal!.completos} con el trimestre completo. Flujos del trimestre (no acumulados al año); no se suma al consolidado.`
        : 'Pendiente de carga. Se alimentará con el flujo de captura municipal (iteración C).',
      consolidado: conMunicipal ? municipal : null,
    },
    conciliacion: {
      saldoPlataforma,
      saldoFormato: consolidado.saldoAlCorte,
      diferencia,
      explicacion:
        centavos(diferencia) === 0
          ? 'El consolidado coincide con el saldo total de la plataforma.'
          : residuo === 0
            ? 'La diferencia es igual, al centavo, al saldo de los bonos cupón cero, que la plataforma incluye en el saldo total y el formato excluye del consolidado (nota 3).'
            : `De la diferencia, ${excluido.toFixed(2)} pesos corresponden a los bonos cupón cero excluidos por el formato; quedan ${residuo.toFixed(2)} pesos sin explicar (se muestran sin ajustar).`,
    },
    notas: [
      'Flujos (endeudamiento, desendeudamiento e intereses) acumulados de enero al corte.',
      'Descuentos y revaluaciones: sin información en el prototipo; no se presentan como cero.',
      'No se incluye una columna de servicio de la deuda (capital + intereses): el formato los presenta por separado.',
    ],
  }
}
