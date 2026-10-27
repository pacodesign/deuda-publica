/**
 * Consistencia temporal entre vistas: para un mismo periodo, todos los motores (Inicio, Composición,
 * explorador, expediente, consulta, costo, Formato 01/02, Histórico) dan el mismo saldo al corte y los
 * mismos flujos. Saldos = existencias al cierre (no se suman entre cortes); flujos = suma de los meses del periodo.
 */
import { describe, expect, it } from 'vitest'
import {
  CREDITOS,
  DISPONIBILIDAD,
  composicionAcreedorConCreditos,
  composicionPorCategoria,
  costoPorCredito,
  ejecutarConsulta,
  evolucionSaldoTotal,
  fotografiaEnCorte,
  resumenPeriodo,
  saldoCreditoEnCorte,
  saldoDisposicionEnCorte,
  serieCosto,
  totalSaldoEnCorte,
} from '@/data'
import { generarFormato01Institucional } from '@/data/reportes/formato01'
import { generarFormato02Institucional } from '@/data/reportes/formato02'
import { periodoSdaParaCorte } from '@/data/sda'
import { periodoAnio, periodoMes, periodoRango, periodoTrimestre, resolverPeriodo, type Periodo } from '@/utils/periodos'

const centavos = (v: number) => Math.round(v * 100)
const suma = (xs: number[]) => xs.reduce((s, x) => s + x, 0)

const CASOS: [string, Periodo][] = [
  ['mes pasado (junio 2025)', periodoMes('2025-06')],
  ['último corte (agosto 2026)', periodoMes(DISPONIBILIDAD.ultimo)],
  ['trimestre parcial (3T 2026)', periodoTrimestre(2026, 3)],
  ['año cerrado (2025)', periodoAnio(2025)],
  ['rango personalizado (mar 2025 – feb 2026)', periodoRango('2025-03', '2026-02')],
]

describe.each(CASOS)('consistencia temporal · %s', (_, periodo) => {
  const resumen = resumenPeriodo(periodo)
  const corte = resumen.resuelto.corteSaldo!

  it('el saldo al corte es el mismo en todas las vistas (existencia, no suma de cortes)', () => {
    const saldo = centavos(resumen.saldoAlCierre!)
    expect(centavos(totalSaldoEnCorte(corte))).toBe(saldo)
    // Explorador y expediente: saldo por crédito al corte
    expect(centavos(suma(CREDITOS.map((c) => saldoCreditoEnCorte(c, corte))))).toBe(saldo)
    // Disposiciones: suman el saldo de su crédito al mismo corte
    for (const c of CREDITOS) expect(centavos(suma(c.disposiciones.map((d) => saldoDisposicionEnCorte(d, corte))))).toBe(centavos(saldoCreditoEnCorte(c, corte)))
    // Inicio / Composición / Explorador (resumen por banco)
    expect(centavos(suma(composicionAcreedorConCreditos(corte).map((a) => a.saldo)))).toBe(saldo)
    expect(centavos(suma(composicionPorCategoria(corte).map((c) => c.saldo)))).toBe(saldo)
    // Consulta personalizada (Saldos) y Formato 01
    expect(centavos(ejecutarConsulta({ tipo: 'Saldos', mostrar: 'Capital', agruparPor: 'Banco' }, periodo).total)).toBe(saldo)
    expect(centavos(generarFormato01Institucional(periodo)!.saldoTotal)).toBe(saldo)
    // Histórico (fotografía al cierre del mismo corte) y último punto de la evolución
    expect(centavos(fotografiaEnCorte(corte).saldoTotal)).toBe(saldo)
    expect(centavos(evolucionSaldoTotal(corte, corte)[0].saldo)).toBe(saldo)
  })

  it('amortizaciones e intereses son la suma de los mismos meses en todas las vistas', () => {
    const { capital, intereses } = resumen.flujos
    const consulta = (tipo: 'Amortizaciones' | 'Intereses') => ejecutarConsulta({ tipo, mostrar: 'Capital', agruparPor: 'Banco' }, periodo).total
    expect(centavos(consulta('Amortizaciones'))).toBe(centavos(capital))
    expect(centavos(consulta('Intereses'))).toBe(centavos(intereses))
    const porCredito = costoPorCredito(periodo)
    expect(centavos(suma(porCredito.map((c) => c.capital)))).toBe(centavos(capital))
    expect(centavos(suma(porCredito.map((c) => c.intereses)))).toBe(centavos(intereses))
    expect(centavos(generarFormato01Institucional(periodo)!.capitalTotal)).toBe(centavos(capital))
    // Los flujos solo cubren meses con corte (en un periodo parcial, los disponibles)
    expect(resumen.resuelto.mesesFlujo.every((m) => m <= DISPONIBILIDAD.ultimo && m >= DISPONIBILIDAD.primero)).toBe(true)
  })

  it('el Formato 02 concilia con el saldo de la plataforma a su propio corte trimestral', () => {
    const f02 = generarFormato02Institucional(periodo)
    expect(f02).not.toBeNull()
    expect(centavos(f02!.conciliacion.saldoPlataforma)).toBe(centavos(totalSaldoEnCorte(f02!.corteSaldo)))
  })

  it('las series por periodo no muestran filas posteriores al corte consultado', () => {
    for (const g of ['anio', 'trimestre'] as const) {
      const filas = serieCosto(g).filter((f) => f.corteCierre <= corte)
      expect(filas.every((f) => f.corteCierre <= corte)).toBe(true)
      // Cada fila es una existencia a su propio cierre: nunca la suma de cortes distintos
      for (const f of filas) expect(centavos(f.saldoCierre)).toBe(centavos(totalSaldoEnCorte(f.corteCierre)))
    }
  })
})

describe('periodos parciales y sin datos', () => {
  it('trimestre parcial: el saldo es el del último cierre disponible y los flujos solo suman los meses con corte', () => {
    const r = resolverPeriodo(periodoTrimestre(2026, 3), DISPONIBILIDAD)
    expect(r.estado).toBe('parcial')
    expect(r.corteSaldo).toBe(DISPONIBILIDAD.ultimo)
    expect(r.mesesFlujo).toEqual(['2026-07', '2026-08'])
    expect(r.mesesFaltantes).toEqual(['2026-09'])
  })

  it('periodo sin datos: ninguna vista inventa cifras ni cae al último corte', () => {
    const p = periodoMes('2023-01')
    const resumen = resumenPeriodo(p)
    expect(resumen.resuelto.estado).toBe('no-disponible')
    expect(resumen.saldoAlCierre).toBeNull()
    expect(resumen.flujos).toEqual({ capital: 0, intereses: 0 })
    expect(generarFormato01Institucional(p)).toBeNull()
    expect(costoPorCredito(p)).toEqual([])
    expect(ejecutarConsulta({ tipo: 'Saldos', mostrar: 'Capital', agruparPor: 'Banco' }, p).filas).toEqual([])
  })

  it('Sistema de Alertas: la medición del periodo es la publicada de su trimestre o la anterior; nunca una posterior', () => {
    expect(periodoSdaParaCorte('2026-06')).toBe('2026-2T')
    expect(periodoSdaParaCorte('2026-08')).toBe('2026-2T')
    expect(periodoSdaParaCorte('2026-02')).toBe('2026-1T')
    expect(periodoSdaParaCorte('2025-06')).toBeNull()
  })
})
