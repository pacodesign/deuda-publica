import { describe, expect, it } from 'vitest'
import { resumenPeriodo } from '@/data'
import { generarFormato02Institucional } from '@/data/reportes/formato02'
import { escenarioDemostracion } from '@/data/municipal/escenario'
import { consolidadoTrimestral } from '@/data/municipal/consolidado'
import { periodoTrimestre } from '@/utils/periodos'
import { RUTAS } from './mapa'
import { UNIVERSOS } from './universos'

describe('universos de deuda', () => {
  it('la deuda municipal (escenario de demostración) no cambia ninguna cifra estatal ni el consolidado del Formato 02', () => {
    const p = periodoTrimestre(2026, 3)
    const municipal = escenarioDemostracion()
    const sin = generarFormato02Institucional(p)!
    const con = generarFormato02Institucional(p, (a, q) => consolidadoTrimestral(municipal, a, q))!
    expect(con.municipal.consolidado).not.toBeNull() // el apartado sí se llena
    expect(con.consolidado).toEqual(sin.consolidado) // pero no se suma
    expect(con.conciliacion).toEqual(sin.conciliacion)
    expect(resumenPeriodo(p).saldoAlCierre).toBe(sin.conciliacion.saldoPlataforma)
  })

  it('solo /municipal pertenece al universo municipal y cada universo dice qué excluye', () => {
    expect(RUTAS.filter((r) => r.universo === 'municipal').map((r) => r.nav)).toEqual(['municipal'])
    expect(UNIVERSOS.estatal.excluye).toMatch(/no es un consolidado estatal \+ municipal/)
    expect(UNIVERSOS.municipal.excluye).toMatch(/No se suma a la deuda estatal/)
  })
})
