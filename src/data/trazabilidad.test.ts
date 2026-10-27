import { describe, expect, it } from 'vitest'
import { CREDITOS, creditoPorId, resumenPeriodo } from '@/data'
import { generarFormato02Institucional } from './reportes/formato02'
import { aCentavos, conciliarFormato02, trazaFlujo, trazaSaldoCredito, trazaSaldoTotal } from './trazabilidad'
import { periodoMes, periodoTrimestre } from '@/utils/periodos'

const PERIODOS = [periodoMes('2025-06'), periodoMes('2026-08'), periodoTrimestre(2026, 3)]

describe('trazabilidad · saldo total', () => {
  it.each(PERIODOS)('se reconstruye exactamente con el saldo de cada crédito al mismo corte (%o)', (p) => {
    const r = resumenPeriodo(p)
    const t = trazaSaldoTotal(p, r.saldoAlCierre)
    expect(t.componentes).toHaveLength(CREDITOS.length)
    expect(aCentavos(t.sumaComponentes)).toBe(aCentavos(r.saldoAlCierre!))
    expect(t.diferencia).toBe(0)
    expect(t.componentes.every((c) => c.href?.startsWith('/deuda/') && c.fuente)).toBe(true)
  })

  it('queda pendiente de validación por un faltante conocido, no por una diferencia', () => {
    const p = periodoMes('2026-08')
    const t = trazaSaldoTotal(p, resumenPeriodo(p).saldoAlCierre)
    expect(t.estado).toBe('pendiente-validacion')
    expect(t.motivos.join(' ')).toMatch(/datos faltantes conocidos/)
    expect(t.componentes.find((c) => c.id === 'bbva-806')?.faltante).toMatch(/6 de 9 disposiciones/)
  })

  it('sin corte: sin información, sin componentes ni cifras', () => {
    const t = trazaSaldoTotal(periodoMes('2023-01'), null)
    expect(t.estado).toBe('sin-informacion')
    expect(t.valor).toBeNull()
    expect(t.componentes).toEqual([])
  })

  it('un total que no coincide con sus componentes se marca y la diferencia se muestra sin ajustar', () => {
    const p = periodoMes('2026-08')
    const real = resumenPeriodo(p).saldoAlCierre!
    const t = trazaSaldoTotal(p, real + 12.34) // copia alterada solo para probar el estado de error
    expect(t.diferencia).toBe(12.34)
    expect(t.estado).toBe('pendiente-validacion')
    expect(t.motivos[0]).toMatch(/difiere de la suma de sus componentes por 12.34/)
  })
})

describe('trazabilidad · flujos', () => {
  it.each(PERIODOS)('capital e intereses son la suma de los pagos de cada crédito en los meses del periodo (%o)', (p) => {
    const r = resumenPeriodo(p)
    const cap = trazaFlujo(p, 'capital', r.flujos.capital)
    const int = trazaFlujo(p, 'intereses', r.flujos.intereses)
    expect(aCentavos(cap.sumaComponentes)).toBe(aCentavos(r.flujos.capital))
    expect(aCentavos(int.sumaComponentes)).toBe(aCentavos(r.flujos.intereses))
    expect(cap.diferencia).toBe(0)
    expect(int.diferencia).toBe(0)
    expect(cap.regla).toMatch(/no se suma con intereses/)
  })

  it('un periodo parcial lo avisa sin cambiar el estado', () => {
    const p = periodoTrimestre(2026, 3)
    const t = trazaFlujo(p, 'capital', resumenPeriodo(p).flujos.capital)
    expect(t.avisos.join(' ')).toMatch(/Periodo parcial/)
  })
})

describe('trazabilidad · saldo de un crédito', () => {
  it('crédito sin faltantes: verificable (suma exacta de sus disposiciones)', () => {
    const t = trazaSaldoCredito(creditoPorId('fonrec-1')!, '2026-08')
    expect(t.estado).toBe('verificable')
    expect(t.diferencia).toBe(0)
  })

  it('crédito con disposiciones del archivo sin importes: se listan como "sin importes", no como cero', () => {
    const t = trazaSaldoCredito(creditoPorId('bbva-806')!, '2026-08')
    expect(t.componentes).toHaveLength(9)
    expect(t.componentes.filter((c) => c.valor === null)).toHaveLength(6)
    expect(aCentavos(t.sumaComponentes)).toBe(aCentavos(t.valor!))
    expect(t.estado).toBe('pendiente-validacion')
  })
})

describe('conciliación con el Formato 02 (modelo existente)', () => {
  it('la diferencia es exactamente el saldo excluido por la metodología; el residuo es 0 al centavo', () => {
    for (const [a, q] of [[2025, 2], [2026, 2], [2026, 3]]) {
      const f = generarFormato02Institucional(periodoTrimestre(a, q))!
      const c = conciliarFormato02(f)
      const exclusion = c.pasos.find((p) => p.tipo === 'exclusion')!
      expect(exclusion.etiqueta).toMatch(/Bonos cupón cero/)
      expect(aCentavos(exclusion.valor)).toBe(aCentavos(f.conciliacion.diferencia))
      expect(c.residuo).toBe(0)
      expect(f.conciliacion.explicacion).toMatch(/igual, al centavo/)
    }
  })

  it('las diferencias por crédito (centavos) se muestran y dejan la conciliación pendiente; no se presentan como aprobadas', () => {
    const c = conciliarFormato02(generarFormato02Institucional(periodoTrimestre(2026, 3))!)
    expect(c.diferenciasPorCredito.length).toBeGreaterThan(0)
    expect(c.diferenciasPorCredito.every((d) => Math.abs(d.diferencia) < 1)).toBe(true) // observación, no tolerancia
    expect(c.estado).toBe('pendiente-validacion')
    expect(c.motivos.join(' ')).toMatch(/pendiente de confirmar con SAFIN/)
  })

  it('sin saldo al 31 de diciembre anterior lo indica', () => {
    const c = conciliarFormato02(generarFormato02Institucional(periodoTrimestre(2024, 2))!)
    expect(c.motivos.join(' ')).toMatch(/Sin saldo al 31 de diciembre anterior/)
  })

  it('un residuo distinto de cero se muestra sin ajustar (copia alterada del formato)', () => {
    const f = generarFormato02Institucional(periodoTrimestre(2026, 2))!
    const alterado = { ...f, conciliacion: { ...f.conciliacion, saldoFormato: f.conciliacion.saldoFormato - 5.5 } }
    const c = conciliarFormato02(alterado)
    expect(c.residuo).toBe(5.5)
    expect(c.pasos.at(-1)).toMatchObject({ tipo: 'diferencia', valor: 5.5, nota: 'Se muestra sin ajustar' })
    expect(c.motivos[0]).toMatch(/no explicada/)
  })
})
