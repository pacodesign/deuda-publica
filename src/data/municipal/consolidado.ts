/**
 * Consolidado municipal (C02): solo entran capturas VALIDADAS o CONGELADAS.
 * Cada municipio cuenta una vez por mes (su versión vigente, nunca el historial).
 * Saldos = existencias al cierre (no se suman entre meses); flujos = suma de meses.
 */
import type { BloqueReporte, Celda } from '@/data/reportes/bloques'
import { monthLabel, monthRange } from '@/utils/dates'
import { MUNICIPIOS_CAMPECHE, claveCaptura, resumirCaptura, type Captura, type EstadoCaptura, type EstadoMunicipal } from '.'

export const ESTADOS_CONSOLIDABLES: EstadoCaptura[] = ['validado', 'congelado']

const ETIQUETA_ESTADO: Record<EstadoCaptura, string> = {
  'sin-iniciar': 'Sin iniciar',
  borrador: 'Borrador',
  enviado: 'Enviado',
  observado: 'Observado',
  corregido: 'Corregido',
  validado: 'Validado',
  congelado: 'Congelado',
}
export const etiquetaEstado = (e: EstadoCaptura) => ETIQUETA_ESTADO[e]

export interface Flujos {
  disposiciones: number
  amortizaciones: number
  intereses: number
  comisiones: number
}

export interface FilaMensual extends Flujos {
  municipio: string
  estado: EstadoCaptura
  incluido: boolean
  version: number
  declaracion: Captura['declaracion']
  saldoInicial: number
  saldoFinal: number
}

export interface Faltante {
  municipio: string
  motivo: string
}

export interface ConsolidadoMensual {
  mes: string
  abierto: boolean
  filas: FilaMensual[]
  totales: Flujos & { saldoInicial: number; saldoFinal: number }
  incluidos: number
  faltantes: Faltante[]
}

const capturaDe = (e: EstadoMunicipal, mes: string, municipio: string): Captura | null => e.capturas[claveCaptura(mes, municipio)] ?? null

function motivoFaltante(c: Captura | null): string {
  if (!c || c.estado === 'sin-iniciar') return 'Sin iniciar'
  if (c.estado === 'borrador') return 'En captura (borrador)'
  return `Pendiente de validar (${etiquetaEstado(c.estado).toLowerCase()})`
}

const sumar = (filas: FilaMensual[], k: keyof Flujos | 'saldoInicial' | 'saldoFinal') => filas.reduce((s, f) => s + f[k], 0)

export function consolidadoMensual(e: EstadoMunicipal, mes: string): ConsolidadoMensual {
  const filas: FilaMensual[] = []
  const faltantes: Faltante[] = []
  for (const municipio of MUNICIPIOS_CAMPECHE) {
    const c = capturaDe(e, mes, municipio)
    if (!c || !ESTADOS_CONSOLIDABLES.includes(c.estado)) {
      faltantes.push({ municipio, motivo: motivoFaltante(c) })
      continue
    }
    const r = resumirCaptura(c)
    filas.push({
      municipio,
      estado: c.estado,
      incluido: true,
      version: c.versiones.length,
      declaracion: c.declaracion,
      saldoInicial: r.saldoInicial,
      disposiciones: r.disposiciones,
      amortizaciones: r.amortizaciones,
      intereses: r.intereses,
      comisiones: r.comisiones,
      saldoFinal: r.saldoFinal,
    })
  }
  return {
    mes,
    abierto: e.periodos.includes(mes),
    filas,
    totales: {
      saldoInicial: sumar(filas, 'saldoInicial'),
      disposiciones: sumar(filas, 'disposiciones'),
      amortizaciones: sumar(filas, 'amortizaciones'),
      intereses: sumar(filas, 'intereses'),
      comisiones: sumar(filas, 'comisiones'),
      saldoFinal: sumar(filas, 'saldoFinal'),
    },
    incluidos: filas.length,
    faltantes,
  }
}

export interface FilaTrimestral extends Flujos {
  municipio: string
  /** Meses del trimestre que entran al consolidado (validados o congelados). */
  mesesIncluidos: string[]
  completo: boolean
  /** Saldo al cierre del último mes del trimestre; null si ese mes no está validado. */
  saldoFinal: number | null
}

export interface ConsolidadoTrimestral {
  anio: number
  trimestre: number
  meses: string[]
  mesesAbiertos: string[]
  filas: FilaTrimestral[]
  totales: Flujos & { saldoFinal: number }
  /** Municipios con los tres meses validados. */
  completos: number
  faltantes: Faltante[]
}

export function consolidadoTrimestral(e: EstadoMunicipal, anio: number, trimestre: number): ConsolidadoTrimestral {
  const meses = monthRange(`${anio}-${String(trimestre * 3 - 2).padStart(2, '0')}`, `${anio}-${String(trimestre * 3).padStart(2, '0')}`)
  const mensuales = meses.map((m) => consolidadoMensual(e, m))
  const filas: FilaTrimestral[] = []
  const faltantes: Faltante[] = []
  for (const municipio of MUNICIPIOS_CAMPECHE) {
    const porMes = mensuales.map((cm) => cm.filas.find((f) => f.municipio === municipio) ?? null)
    const incluidos = porMes.filter((f): f is FilaMensual => f !== null)
    if (incluidos.length === 0) {
      faltantes.push({ municipio, motivo: 'Ningún mes del trimestre validado' })
      continue
    }
    const ultimo = porMes[porMes.length - 1]
    const suma = (k: keyof Flujos) => incluidos.reduce((s, f) => s + f[k], 0)
    filas.push({
      municipio,
      mesesIncluidos: incluidos.map((_, i) => meses[porMes.indexOf(incluidos[i])]),
      completo: incluidos.length === meses.length,
      saldoFinal: ultimo ? ultimo.saldoFinal : null,
      disposiciones: suma('disposiciones'),
      amortizaciones: suma('amortizaciones'),
      intereses: suma('intereses'),
      comisiones: suma('comisiones'),
    })
    if (incluidos.length < meses.length) {
      const sin = meses.filter((_, i) => porMes[i] === null).map((m) => monthLabel(m).toLowerCase())
      faltantes.push({ municipio, motivo: `Incompleto: sin validar ${sin.join(', ')}` })
    }
  }
  const sumaF = (k: keyof Flujos) => filas.reduce((s, f) => s + f[k], 0)
  return {
    anio,
    trimestre,
    meses,
    mesesAbiertos: meses.filter((m) => e.periodos.includes(m)),
    filas,
    totales: {
      saldoFinal: filas.reduce((s, f) => s + (f.saldoFinal ?? 0), 0),
      disposiciones: sumaF('disposiciones'),
      amortizaciones: sumaF('amortizaciones'),
      intereses: sumaF('intereses'),
      comisiones: sumaF('comisiones'),
    },
    completos: filas.filter((f) => f.completo).length,
    faltantes,
  }
}

const NOTAS_COMUNES = [
  'BORRADOR de análisis municipal. Flujo conceptual por validar con SAFIN; captura simulada guardada en el navegador.',
  'Solo entran capturas validadas o congeladas; cada municipio cuenta una vez por mes con su versión vigente.',
  'Saldos al cierre: no se suman entre meses. Flujos: suma de los meses validados.',
]

export function bloqueMunicipalMensual(cm: ConsolidadoMensual): BloqueReporte {
  return {
    id: `municipal-mensual|${cm.mes}`,
    titulo: `Deuda municipal · ${monthLabel(cm.mes)}`,
    subtitulo: `Pesos (MXN) · ${cm.incluidos} de ${MUNICIPIOS_CAMPECHE.length} municipios validados`,
    etiquetaPeriodo: monthLabel(cm.mes),
    corte: cm.mes,
    tabla: {
      columnas: [
        { header: 'Municipio', tipo: 'texto' },
        { header: 'Estado', tipo: 'texto' },
        { header: 'Saldo inicial', tipo: 'moneda' },
        { header: 'Disposiciones', tipo: 'moneda' },
        { header: 'Amortizaciones', tipo: 'moneda' },
        { header: 'Intereses', tipo: 'moneda' },
        { header: 'Comisiones y otros', tipo: 'moneda' },
        { header: 'Saldo final', tipo: 'moneda' },
      ],
      filas: [
        ...cm.filas.map((f) => ({
          celdas: [f.municipio, `${etiquetaEstado(f.estado)} · v${f.version}`, f.saldoInicial, f.disposiciones, f.amortizaciones, f.intereses, f.comisiones, f.saldoFinal] as Celda[],
        })),
        ...cm.faltantes.map((f) => ({ celdas: [f.municipio, f.motivo, null, null, null, null, null, null] as Celda[] })),
      ],
      total: ['Total validado', '', cm.totales.saldoInicial, cm.totales.disposiciones, cm.totales.amortizaciones, cm.totales.intereses, cm.totales.comisiones, cm.totales.saldoFinal],
    },
    notas: [...NOTAS_COMUNES, `Municipios faltantes: ${cm.faltantes.length}.`],
  }
}

export function bloqueMunicipalTrimestral(ct: ConsolidadoTrimestral): BloqueReporte {
  return {
    id: `municipal-trimestral|${ct.anio}-${ct.trimestre}T`,
    titulo: `Deuda municipal · ${ct.trimestre}T ${ct.anio}`,
    subtitulo: `Pesos (MXN) · saldo al cierre de ${monthLabel(ct.meses[2]).toLowerCase()} y flujos del trimestre`,
    etiquetaPeriodo: `${ct.trimestre}T ${ct.anio}`,
    corte: ct.meses[2],
    tabla: {
      columnas: [
        { header: 'Municipio', tipo: 'texto' },
        { header: 'Meses validados', tipo: 'texto' },
        { header: 'Disposiciones', tipo: 'moneda' },
        { header: 'Amortizaciones', tipo: 'moneda' },
        { header: 'Intereses', tipo: 'moneda' },
        { header: 'Comisiones y otros', tipo: 'moneda' },
        { header: 'Saldo al cierre del trimestre', tipo: 'moneda' },
      ],
      filas: ct.filas.map((f) => ({
        celdas: [
          f.municipio,
          `${f.mesesIncluidos.length} de 3${f.completo ? '' : ' · incompleto'}`,
          f.disposiciones,
          f.amortizaciones,
          f.intereses,
          f.comisiones,
          f.saldoFinal,
        ] as Celda[],
      })),
      total: ['Total validado', `${ct.completos} completos`, ct.totales.disposiciones, ct.totales.amortizaciones, ct.totales.intereses, ct.totales.comisiones, ct.totales.saldoFinal],
    },
    notas: [
      ...NOTAS_COMUNES,
      'Saldo al cierre del trimestre = saldo final del último mes, solo si ese mes está validado; si no, "Sin dato".',
      ...ct.faltantes.map((f) => `${f.municipio}: ${f.motivo}.`),
    ],
  }
}
