import { describe, expect, it } from 'vitest'
import { consultaDeuda, hrefExplorador, recordarConsultaDeuda } from './contexto'
import { migas } from './mapa'

describe('memoria de la búsqueda en Deuda', () => {
  it('recuerda filtros, vista y orden, sin el periodo compartido', () => {
    recordarConsultaDeuda('?tipo=Banca+comercial&estatus=Vigente&orden=saldo%3Adesc&periodo=2026-08&vista=creditos')
    expect(consultaDeuda()).not.toContain('periodo')
    expect(hrefExplorador()).toBe('/deuda?tipo=Banca+comercial&estatus=Vigente&orden=saldo%3Adesc&vista=creditos')
  })
  it('al volver a un banco conserva tipo, estatus y orden, y quita la búsqueda de texto', () => {
    recordarConsultaDeuda('?q=806&estatus=Vigente&orden=saldo%3Aasc')
    const href = hrefExplorador('BBVA')
    const p = new URLSearchParams(href.split('?')[1])
    expect(p.get('banco')).toBe('BBVA')
    expect(p.get('vista')).toBe('creditos')
    expect(p.get('estatus')).toBe('Vigente')
    expect(p.get('orden')).toBe('saldo:asc')
    expect(p.get('q')).toBeNull()
  })
  it('las migas del crédito regresan a la búsqueda recordada', () => {
    recordarConsultaDeuda('?estatus=Vigente&vista=creditos')
    const m = migas('/deuda/bbva-806', '', {
      credito: () => ({ nombre: 'BBVA 806', acreedor: 'BBVA' }),
      disposicion: () => undefined,
      reporte: () => undefined,
      explorador: hrefExplorador,
    })
    expect(m.find((x) => x.label === 'Bancos, créditos y disposiciones')?.href).toBe('/deuda?estatus=Vigente&vista=creditos')
    expect(m.find((x) => x.label === 'BBVA')?.href).toBe('/deuda?estatus=Vigente&vista=creditos&banco=BBVA')
  })
})
