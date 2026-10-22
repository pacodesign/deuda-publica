/**
 * Construye créditos, disposiciones, pagos y cortes a partir de seed.ts.
 * Todo se calcula una sola vez al cargar el módulo, así que cualquier
 * pantalla que lea de aquí ve exactamente los mismos números.
 */
import type { Credito, Disposicion, Pago, Corte, EstatusCredito, VersionSobretasa } from '@/types'
import { construirHistorialSobretasa, sobretasaVigente, tiieDelMes } from './tasas'
import {
  CREDITOS_SEED,
  HORIZONTE_INICIO,
  HORIZONTE_FIN,
  type CreditoSeed,
  type DisposicionSeed,
} from './seed'
import { addMonths, monthDiff, monthKey, monthRange, monthLabel, lastDayOfMonth } from '@/utils/dates'

const HORIZONTE_INICIO_KEY = monthKey(HORIZONTE_INICIO)
const HORIZONTE_FIN_KEY = monthKey(HORIZONTE_FIN)

export function archivoOrigenPara(acreedor: string): string {
  const map: Record<string, string> = {
    BBVA: 'Crédito BBVA.xlsm',
    Banamex: 'Crédito BX.xlsm',
    Santander: 'Crédito Santander.xlsm',
    Banobras: 'Pagos Banobras.xlsx',
    FONREC: 'Crédito FONREC.xlsx',
    PROFISE: 'Crédito PROFISE.xlsx',
  }
  return map[acreedor] ?? `Crédito ${acreedor}.xlsx`
}

function construirDisposicion(
  seed: CreditoSeed,
  dSeed: DisposicionSeed,
  disposicionIndex: number,
  historialSobretasa: VersionSobretasa[],
): Disposicion {
  const disposicionId = `${seed.id}-d${disposicionIndex + 1}`
  const planStart = monthKey(dSeed.fechaDisposicion)
  const planEnd = monthKey(seed.fechaVencimiento)
  const totalPeriodos = Math.max(monthDiff(planStart, planEnd), 1)
  const capitalPorPeriodo = dSeed.monto / totalPeriodos

  if (seed.esCuponCero) {
    return {
      id: disposicionId,
      numero: dSeed.numero,
      fechaDisposicion: dSeed.fechaDisposicion,
      montoDispuesto: dSeed.monto,
      saldoInicial: dSeed.monto,
      pagos: [],
      esCuponCero: true,
    }
  }

  // Periodo (índice) del horizonte en el que empieza a existir la disposición.
  const primerPeriodoPago = addMonths(planStart, 1)
  const rangoInicio = primerPeriodoPago > HORIZONTE_INICIO_KEY ? primerPeriodoPago : HORIZONTE_INICIO_KEY
  const rangoFin = planEnd < HORIZONTE_FIN_KEY ? planEnd : HORIZONTE_FIN_KEY

  const pagos: Pago[] = []

  if (rangoInicio <= rangoFin) {
    const meses = monthRange(rangoInicio, rangoFin)
    // Saldo justo antes del primer mes generado, considerando amortización previa al horizonte.
    const periodosPrevios = monthDiff(primerPeriodoPago, rangoInicio)
    let saldo = dSeed.monto - capitalPorPeriodo * periodosPrevios

    meses.forEach((mk) => {
      const periodoGlobal = monthDiff(primerPeriodoPago, mk) + 1
      const esUltimoPeriodoDelPlan = periodoGlobal >= totalPeriodos
      const capital = esUltimoPeriodoDelPlan ? saldo : capitalPorPeriodo
      const saldoAntes = saldo
      const tiie = tiieDelMes(mk)
      // Sobretasa vigente en el mes del pago, no la actual para todo el historial.
      const sobretasa = sobretasaVigente(historialSobretasa, mk)
      const tasaIntegrada = tiie + sobretasa
      const intereses = saldoAntes * (tasaIntegrada / 100) / 12
      const saldoPosterior = Math.max(saldoAntes - capital, 0)
      saldo = saldoPosterior

      pagos.push({
        id: `${disposicionId}-${mk}`,
        fecha: `${mk}-25`,
        capital: Math.round(capital * 100) / 100,
        intereses: Math.round(intereses * 100) / 100,
        saldoPosterior: Math.round(saldoPosterior * 100) / 100,
        tiieAplicada: tiie,
        sobretasa,
        tasaIntegrada: Math.round(tasaIntegrada * 10000) / 10000,
        archivoOrigen: archivoOrigenPara(seed.acreedor),
        hojaOrigen: dSeed.numero,
        corteCarga: mk,
      })

      if (esUltimoPeriodoDelPlan) return
    })
  }

  // Saldo inicial de la disposición (al momento de dispersarse).
  return {
    id: disposicionId,
    numero: dSeed.numero,
    fechaDisposicion: dSeed.fechaDisposicion,
    montoDispuesto: dSeed.monto,
    saldoInicial: dSeed.monto,
    pagos,
  }
}

function construirCredito(seed: CreditoSeed): Credito {
  const historialSobretasa = construirHistorialSobretasa(seed.fechaContratacion, seed.sobretasa, seed.cambiosSobretasa)
  return {
    id: seed.id,
    nombre: seed.nombre,
    acreedor: seed.acreedor,
    categoria: seed.categoria,
    tipoFinanciamiento: seed.tipoFinanciamiento,
    srpu: seed.srpu,
    montoContratado: seed.disposiciones.reduce((s, d) => s + d.monto, 0),
    fechaContratacion: seed.fechaContratacion,
    fechaVencimiento: seed.fechaVencimiento,
    tasaReferenciaNombre: seed.tasaReferenciaNombre,
    sobretasa: seed.sobretasa,
    historialSobretasa,
    disposiciones: seed.disposiciones.map((d, i) => construirDisposicion(seed, d, i, historialSobretasa)),
  }
}

export const CREDITOS: Credito[] = CREDITOS_SEED.map(construirCredito)

export const CORTES: Corte[] = monthRange(HORIZONTE_INICIO_KEY, HORIZONTE_FIN_KEY).map((mk) => ({
  id: mk,
  label: monthLabel(mk),
  fecha: lastDayOfMonth(mk),
}))

export const CORTE_MAS_RECIENTE = CORTES[CORTES.length - 1]

/** Saldo de una disposición a un corte dado (YYYY-MM). */
export function saldoDisposicionEnCorte(disp: Disposicion, corteKey: string): number {
  if (disp.esCuponCero) {
    return corteKey >= monthKey(disp.fechaDisposicion) ? disp.montoDispuesto : 0
  }
  if (corteKey < monthKey(disp.fechaDisposicion)) return 0
  let ultimoSaldo = disp.saldoInicial
  for (const pago of disp.pagos) {
    if (monthKey(pago.fecha) <= corteKey) {
      ultimoSaldo = pago.saldoPosterior
    } else {
      break
    }
  }
  return ultimoSaldo
}

/** Saldo de un crédito (suma de disposiciones) a un corte dado. */
export function saldoCreditoEnCorte(credito: Credito, corteKey: string): number {
  return credito.disposiciones.reduce((s, d) => s + saldoDisposicionEnCorte(d, corteKey), 0)
}

export function ultimoPagoDisposicion(disp: Disposicion): Pago | undefined {
  return disp.pagos[disp.pagos.length - 1]
}

export function estatusCreditoEnCorte(credito: Credito, corteKey: string): EstatusCredito {
  const saldo = saldoCreditoEnCorte(credito, corteKey)
  const vencKey = monthKey(credito.fechaVencimiento)
  if (saldo <= 0 && corteKey >= vencKey) return 'Liquidado'
  const mesesParaVencer = monthDiff(corteKey, vencKey)
  if (mesesParaVencer <= 6) return 'Próximo a vencer'
  return 'Vigente'
}

/** Lista plana de pagos con contexto de crédito/disposición, para consultas y reportes. */
export interface PagoConContexto extends Pago {
  creditoId: string
  creditoNombre: string
  acreedor: string
  categoria: Credito['categoria']
  disposicionId: string
  disposicionNumero: string
}

export const PAGOS_FLAT: PagoConContexto[] = CREDITOS.flatMap((credito) =>
  credito.disposiciones.flatMap((disp) =>
    disp.pagos.map((pago) => ({
      ...pago,
      creditoId: credito.id,
      creditoNombre: credito.nombre,
      acreedor: credito.acreedor,
      categoria: credito.categoria,
      disposicionId: disp.id,
      disposicionNumero: disp.numero,
    })),
  ),
)
