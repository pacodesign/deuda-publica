/** Créditos DEMO temporales del alta guiada y eliminación de un crédito con todo lo suyo. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Almacen } from '../operacion/historial/repositorio'
import { CLAVE_HISTORIAL_SIMULACION, crearRepositorioSimulacion } from './almacen'
import { cargarEscenario, ID_ESCENARIO_001, ID_ESCENARIO_002 } from './escenario'
import { CLAVE_TEMPORALES, eliminarCreditoDemo, esTemporal, limpiarTemporalesCaducados, marcarTemporal, renovarSenal } from './temporales'

function almacenWeb() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() }
}
function memoria(): Almacen {
  let t: string | null = null
  return { leer: () => t, escribir: (x) => void (t = x) }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', almacenWeb())
  vi.stubGlobal('sessionStorage', almacenWeb())
})

describe('eliminarCredito', () => {
  it('quita el crédito y todo lo suyo; conserva el otro crédito y el catálogo de TIIE', () => {
    const repo = crearRepositorioSimulacion(memoria())
    expect(cargarEscenario(repo, '001').ok).toBe(true)
    expect(cargarEscenario(repo, '002').ok).toBe(true)
    const tasasAntes = repo.estado().tasas.length
    localStorage.setItem(
      CLAVE_HISTORIAL_SIMULACION,
      JSON.stringify({ formato: 'historial-tecnico-local', versiones: [{ id: 'a', casoId: `simulacion|credito:${ID_ESCENARIO_002}|D1|2026-02|intereses-ordinarios` }, { id: 'b', casoId: `simulacion|credito:${ID_ESCENARIO_001}|D1|2026-02|intereses-ordinarios` }], eventos: [] }),
    )
    expect(eliminarCreditoDemo(ID_ESCENARIO_002, repo)).toBeNull()
    const e = repo.estado()
    expect(e.creditos.map((c) => c.id)).toEqual([ID_ESCENARIO_001])
    expect(e.contratos.every((v) => v.creditoId === ID_ESCENARIO_001)).toBe(true)
    expect(e.tasas.length).toBe(tasasAntes)
    expect(e.idsOcupados.has(ID_ESCENARIO_002)).toBe(false)
    const hist = JSON.parse(localStorage.getItem(CLAVE_HISTORIAL_SIMULACION)!)
    expect(hist.versiones.map((v: { id: string }) => v.id)).toEqual(['b'])
    // El identificador queda libre para un alta nueva.
    expect(cargarEscenario(repo, '002').ok).toBe(true)
  })

  it('un crédito inexistente no modifica nada', () => {
    const repo = crearRepositorioSimulacion(memoria())
    expect(eliminarCreditoDemo('DEMO-NO-EXISTE', repo)).toBe('Crédito DEMO no encontrado.')
  })
})

describe('temporales', () => {
  it('se eliminan solo los de pestañas cerradas (otra sesión y sin señal reciente)', () => {
    const repo = crearRepositorioSimulacion(memoria())
    cargarEscenario(repo, '001')
    cargarEscenario(repo, '002')
    marcarTemporal(ID_ESCENARIO_002, 1_000)
    expect(esTemporal(ID_ESCENARIO_002)).toBe(true)
    expect(esTemporal(ID_ESCENARIO_001)).toBe(false)
    // Misma pestaña: nunca se elimina.
    expect(limpiarTemporalesCaducados(10_000_000, repo)).toEqual([])
    // Otra pestaña (nueva sesión) con señal reciente: se respeta.
    sessionStorage.clear()
    expect(limpiarTemporalesCaducados(1_000 + 30_000, repo)).toEqual([])
    // Otra sesión y sin señal: pestaña cerrada → se elimina con todo lo suyo.
    expect(limpiarTemporalesCaducados(1_000 + 200_000, repo)).toEqual([ID_ESCENARIO_002])
    expect(repo.estado().creditos.map((c) => c.id)).toEqual([ID_ESCENARIO_001])
    expect(localStorage.getItem(CLAVE_TEMPORALES)).toBeNull()
  })

  it('la señal de la pestaña dueña mantiene vivo el temporal', () => {
    const repo = crearRepositorioSimulacion(memoria())
    cargarEscenario(repo, '002')
    marcarTemporal(ID_ESCENARIO_002, 0)
    renovarSenal(500_000)
    sessionStorage.clear()
    expect(limpiarTemporalesCaducados(520_000, repo)).toEqual([])
  })
})
