/** Modo de pruebas de usabilidad: aislamiento por espacio, bitácora, destinos autorizados y escenarios. */
import { beforeEach, describe, expect, it, vi } from 'vitest'

/** Almacenamiento web en memoria con la API completa (length/key incluidos). */
function almacenWeb() {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size
    },
    volcado: () => Object.fromEntries([...m.entries()].sort(([a], [b]) => a.localeCompare(b))),
  }
}
type AlmacenWeb = ReturnType<typeof almacenWeb>
let ls: AlmacenWeb
let ss: AlmacenWeb

beforeEach(() => {
  vi.resetModules()
  ls = almacenWeb()
  ss = almacenWeb()
  vi.stubGlobal('localStorage', ls)
  vi.stubGlobal('sessionStorage', ss)
  vi.stubGlobal('window', { localStorage: ls, sessionStorage: ss, dispatchEvent: () => true })
})

const activar = (sesion: string, tarea: string, corrida = `${sesion}-${tarea}-c1`) => ss.setItem('deuda-proto:pruebas:activa', JSON.stringify({ sesion, tarea, corrida }))

describe('espacio aislado', () => {
  it('sin espacio activo las claves no cambian; con espacio se prefijan por participante y tarea', async () => {
    const e = await import('./espacio')
    expect(e.claveAlmacen('deuda-proto:historial-tecnico:v1')).toBe('deuda-proto:historial-tecnico:v1')
    activar('P01', 'DP-03')
    e.recargarEspacioParaPruebas()
    expect(e.claveAlmacen('deuda-proto:historial-tecnico:v1')).toBe('deuda-proto:pruebas:esp:P01:DP-03|deuda-proto:historial-tecnico:v1')
  })

  it('los repositorios toman la clave del espacio con el que carga la página', async () => {
    activar('P01', 'DP-04')
    const { CLAVE_HISTORIAL } = await import('@/data/operacion/historial/repositorio')
    const { CLAVE_SIMULACION } = await import('@/data/simulacion/almacen')
    expect(CLAVE_HISTORIAL).toBe('deuda-proto:pruebas:esp:P01:DP-04|deuda-proto:historial-tecnico:v1')
    expect(CLAVE_SIMULACION).toBe('deuda-proto:pruebas:esp:P01:DP-04|deuda-proto:simulacion:v1')
  })

  it('vaciarEspacio borra solo las claves de esa tarea (no datos reales, otras tareas ni la bitácora)', async () => {
    const e = await import('./espacio')
    ls.setItem('deuda-proto:historial-tecnico:v1', 'REAL')
    ls.setItem('deuda-proto:pruebas:bitacora:v1', 'BITACORA')
    ls.setItem('deuda-proto:pruebas:esp:P01:DP-03|x', 'OTRA')
    ls.setItem('deuda-proto:pruebas:esp:P01:DP-05|deuda-proto:historial-tecnico:v1', 'ESCENARIO')
    ls.setItem('deuda-proto:pruebas:esp:P01:DP-05|meta', 'META')
    ss.setItem('deuda-proto:pruebas:esp:P01:DP-05|deuda-proto:asistente-alta:v1', 'BORRADOR')
    expect(e.vaciarEspacio('P01', 'DP-05')).toBe(3)
    expect(Object.keys(ls.volcado())).toEqual(['deuda-proto:historial-tecnico:v1', 'deuda-proto:pruebas:bitacora:v1', 'deuda-proto:pruebas:esp:P01:DP-03|x'])
  })
})

describe('bitácora', () => {
  it('registra eventos solo con la tarea iniciada y nunca durante la preparación', async () => {
    activar('P02', 'DP-03', 'C1')
    const b = await import('./bitacora')
    const e = await import('./espacio')
    b.crearCorrida({ id: 'C1', sesion: 'P02', tarea: 'DP-03', versionEscenario: 1 })
    e.notificarPrueba('antes-de-iniciar')
    const s = await import('./sesion')
    s.comenzar('C1')
    e.enSilencio(() => e.notificarPrueba('preparacion'))
    e.notificarPrueba('calculo-ejecutado', { casoId: 'x', estado: 'calculado' })
    expect(b.corridaPorId('C1')!.eventos.map((x) => x.tipo)).toEqual(['tarea-iniciada', 'calculo-ejecutado'])
  })

  it('exporta CSV con una fila por corrida y celdas escapadas', async () => {
    const b = await import('./bitacora')
    b.crearCorrida({ id: 'C1', sesion: 'P03', tarea: 'DP-02', versionEscenario: 1 })
    b.actualizarCorrida('C1', (c) => {
      c.iniciadaEn = '2026-11-17T10:00:00.000Z'
      c.eventos.push({ en: '2026-11-17T10:00:01.000Z', ms: 1000, tipo: 'tarea-iniciada' }, { en: '2026-11-17T10:00:05.000Z', ms: 5000, tipo: 'contexto-operacion' })
    })
    const [cabecera, fila] = b.bitacoraCSV().split('\n')
    expect(cabecera.split(',').slice(0, 3)).toEqual(['sesion', 'tarea', 'corrida'])
    expect(fila.startsWith('P03,DP-02,C1,1,')).toBe(true)
    expect(fila.endsWith('tarea-iniciada > contexto-operacion')).toBe(true)
    expect(JSON.parse(b.bitacoraJSON()).formato).toBe('bitacora-pruebas-usabilidad')
  })

  it('una bitácora ilegible se respalda, no se pierde', async () => {
    ls.setItem('deuda-proto:pruebas:bitacora:v1', '{dañada')
    const b = await import('./bitacora')
    expect(b.leerBitacora().corridas).toEqual([])
    expect(Object.keys(ls.volcado()).some((k) => k.startsWith('deuda-proto:pruebas:bitacora:v1:ilegible:'))).toBe(true)
  })
})

describe('destinos de retorno', () => {
  it('solo admite https de typeform.com', async () => {
    const { urlPermitida, urlRetorno } = await import('./destinos')
    expect(urlPermitida('https://form.typeform.com/to/abc')).toBe(true)
    expect(urlPermitida('https://safin.typeform.com/to/abc')).toBe(true)
    expect(urlPermitida('http://form.typeform.com/to/abc')).toBe(false)
    expect(urlPermitida('https://typeform.com.evil.example/to/abc')).toBe(false)
    expect(urlPermitida('javascript:alert(1)')).toBe(false)
    // Una clave que no está en la lista nunca produce URL (no hay redirección abierta).
    expect(urlRetorno('https://evil.example', { pid: 'P01' })).toBeNull()
    expect(urlRetorno('no-configurado', { pid: 'P01' })).toBeNull()
  })

  it('el código de participante es pseudónimo y acotado', async () => {
    const { codigoValido } = await import('./sesion')
    expect(codigoValido('P01')).toBe(true)
    expect(codigoValido('Geovanni Pérez')).toBe(false)
    expect(codigoValido('a@b.mx')).toBe(false)
  })
})

describe('escenarios', () => {
  const IDS = ['DP-02', 'DP-03', 'DP-04', 'DP-05', 'DP-06', 'DP-07', 'DP-08', 'DP-09'] as const
  const sinTiempos = (o: Record<string, string>) => JSON.stringify(o).replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, 'T')

  for (const id of IDS) {
    it(`${id}: se prepara, valida su estado inicial y NO queda cumplida por la preparación`, async () => {
      const { tareaPorId, cumplida } = await import('./tareas')
      const t = tareaPorId(id)!
      expect(t.preparar()).toBeNull()
      expect(t.validar()).toEqual([])
      expect(cumplida(t.verificar([]))).toBe(false)
    })
  }

  it('la preparación es reproducible (mismo estado en dos navegadores limpios)', async () => {
    const volcados: string[] = []
    for (let i = 0; i < 2; i++) {
      vi.resetModules()
      ls.clear()
      const { tareaPorId } = await import('./tareas')
      expect(tareaPorId('DP-09')!.preparar()).toBeNull()
      volcados.push(sinTiempos(ls.volcado()))
    }
    expect(volcados[0]).toBe(volcados[1])
  })

  it('cada tarea usa un solo universo (documental o DEMO)', async () => {
    const { TAREAS } = await import('./tareas')
    for (const t of TAREAS) {
      vi.resetModules()
      ls.clear()
      const m = await import('./tareas')
      m.tareaPorId(t.id)!.preparar()
      const claves = Object.keys(ls.volcado())
      if (t.universo === 'documental') expect(claves.some((k) => k.includes('simulacion'))).toBe(false)
      else expect(claves.some((k) => k.includes('historial-tecnico'))).toBe(false)
    }
  })
})
