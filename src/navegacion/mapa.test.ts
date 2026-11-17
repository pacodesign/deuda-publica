import { describe, expect, it } from 'vitest'
import app from '../App.tsx?raw'
import { GRUPOS_NAV, RUTAS, SECCIONES_INTELIGENCIA, destinoActivo, grupoDeDestino, migas, seccionDeRutaAnterior, subseccionInteligencia, tituloDeRuta, type ResolutorNombres, universoDeRuta } from './mapa'

const NOMBRES: ResolutorNombres = {
  credito: (id) => (id === 'bbva-806' ? { nombre: 'BBVA 806', acreedor: 'BBVA' } : undefined),
  disposicion: (c, d) => (c === 'bbva-806' && d === 'd1' ? { numero: 'Primera' } : undefined),
  reporte: (id) => (id === 'formato-02' ? 'Formato 02' : undefined),
}

/**
 * Rutas declaradas en App.tsx, con un ejemplo concreto para cada parámetro. Se excluye /pruebas/*: el modo de
 * pruebas de usabilidad es una pantalla aparte (sin menú ni migas) y solo existe con control explícito.
 */
function rutasDeLaApp(): string[] {
  return [...app.matchAll(/path="([^"]+)"/g)].filter((m) => m[1] !== '/pruebas/*').map((m) =>
    m[1].replace(':creditoId', 'bbva-806').replace(':disposicionId', 'd1').replace(':reporteId', 'formato-02').replace(':id', 'composicion-banca').replace(':demoId', 'DEMO-CRED-001'),
  )
}

describe('mapa de navegación', () => {
  it('cada ruta de la app tiene título y destino de menú (ninguna queda fuera de la arquitectura)', () => {
    const rutas = rutasDeLaApp()
    expect(rutas.length).toBe(24) // 20 + 4 de la simulación DEMO (IT07)
    for (const r of rutas) {
      expect(tituloDeRuta(r), r).not.toBe('Deuda Pública')
      expect(grupoDeDestino(destinoActivo(r)), r).toBeDefined()
    }
  })

  it('IT07 · rutas DEMO: títulos propios, sin universo de deuda y migas hacia el expediente DEMO', () => {
    expect(tituloDeRuta('/deuda/demo/DEMO-CRED-001')).toBe('Expediente DEMO')
    expect(tituloDeRuta('/deuda/demo/DEMO-CRED-001/operacion-mensual')).toBe('Operación mensual · simulación DEMO')
    const m = migas('/deuda/demo/DEMO-CRED-001/reporte', '', { ...NOMBRES, creditoDemo: (id) => (id === 'DEMO-CRED-001' ? { nombre: 'Crédito DEMO 001' } : undefined) })
    expect(m.map((x) => x.label).slice(-3)).toEqual(['Créditos DEMO (simulación)', 'Crédito DEMO 001', 'Reporte de simulación'])
    expect(migas('/deuda/demo/OTRO', '', NOMBRES).at(-1)!.label).toBe('Crédito DEMO no encontrado')
  })

  it('cada destino del menú apunta a una ruta existente', () => {
    for (const d of GRUPOS_NAV.flatMap((g) => g.items)) {
      const path = d.href.split('?')[0]
      expect(RUTAS.some((r) => r.patron.test(path)), d.href).toBe(true)
    }
  })

  it('los ids de destino son únicos y Reportes es un grupo propio', () => {
    const ids = GRUPOS_NAV.flatMap((g) => g.items.map((i) => i.id))
    expect(new Set(ids).size).toBe(ids.length)
    expect(GRUPOS_NAV.map((g) => g.label)).toEqual([
      undefined,
      'Consulta y análisis',
      'Deuda y expedientes',
      'Reportes',
      'Inteligencia financiera para deuda',
      'Municipios · flujo conceptual',
      'Funciones auxiliares',
    ])
  })

  it('cada ruta declara su universo; lo municipal nunca se marca como estatal', () => {
    expect(universoDeRuta('/')).toBe('estatal')
    expect(universoDeRuta('/deuda/bbva-806')).toBe('estatal')
    expect(universoDeRuta('/municipal')).toBe('municipal')
    expect(universoDeRuta('/alertas')).toBe('entidad-shcp')
    expect(destinoActivo('/municipal', '?vista=consolidado')).toBe('municipal-consolidado')
    expect(destinoActivo('/municipal', '?rol=enlace&municipio=Calkiní')).toBe('municipal-enlace')
    expect(migas('/municipal', '?rol=enlace', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Municipios · flujo conceptual', 'Captura municipal', 'Vista del enlace municipal'])
  })

  it('Alertas, comparativos y proyecciones es una sola entrada del menú con cuatro subsecciones internas', () => {
    for (const [ruta, q] of [['/alertas', ''], ['/alertas', '?vista=comparativo'], ['/costo', ''], ['/proyeccion', '']]) expect(destinoActivo(ruta, q)).toBe('inteligencia')
    expect(GRUPOS_NAV.find((g) => g.id === 'inteligencia')!.items.map((i) => i.label)).toEqual(['Alertas, comparativos y proyecciones'])
    expect(subseccionInteligencia('/alertas')).toBe('alertas')
    expect(subseccionInteligencia('/alertas', '?vista=comparativo')).toBe('comparativo')
    expect(subseccionInteligencia('/costo')).toBe('costo')
    expect(subseccionInteligencia('/proyeccion')).toBe('proyeccion')
    expect(subseccionInteligencia('/deuda')).toBeUndefined()
    expect(SECCIONES_INTELIGENCIA.map((s) => s.id)).toEqual(['alertas', 'comparativo', 'costo', 'proyeccion'])
    expect(SECCIONES_INTELIGENCIA.every((s) => s.href === `/inteligencia?seccion=${s.id}`)).toBe(true)
    expect(subseccionInteligencia('/inteligencia', '?seccion=costo')).toBe('costo')
    expect(subseccionInteligencia('/inteligencia')).toBe('alertas')
    expect(destinoActivo('/inteligencia', '?seccion=proyeccion')).toBe('inteligencia')
    // Las rutas anteriores redirigen a su sección
    expect(seccionDeRutaAnterior('/alertas', '?vista=comparativo')).toBe('comparativo')
    expect(seccionDeRutaAnterior('/costo')).toBe('costo')
    expect(seccionDeRutaAnterior('/proyeccion')).toBe('proyeccion')
  })

  it('migas de deuda siguen banco → crédito → disposición', () => {
    expect(migas('/deuda/bbva-806/d1', '', NOMBRES)).toEqual([
      { label: 'Inicio', href: '/' },
      { label: 'Deuda y expedientes' },
      { label: 'Bancos, créditos y disposiciones', href: '/deuda' },
      { label: 'BBVA', href: '/deuda?banco=BBVA' },
      { label: 'BBVA 806', href: '/deuda/bbva-806' },
      { label: 'Disposición Primera' },
    ])
    expect(migas('/deuda/no-existe', '', NOMBRES).at(-1)).toEqual({ label: 'Crédito no encontrado' })
    expect(migas('/deuda/bbva-806/operacion-mensual', '?mes=2026-06', NOMBRES).slice(-3)).toEqual([
      { label: 'BBVA', href: '/deuda?banco=BBVA' },
      { label: 'BBVA 806', href: '/deuda/bbva-806' },
      { label: 'Operación mensual' },
    ])
    expect(tituloDeRuta('/deuda/bbva-806/operacion-mensual')).toBe('Operación mensual')
    expect(destinoActivo('/deuda/bbva-806/operacion-mensual')).toBe('deuda')
  })

  it('migas de reportes y páginas de primer nivel', () => {
    expect(migas('/', '', NOMBRES)).toEqual([])
    expect(migas('/reportes/formato-02', '', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Reportes', 'Catálogo de reportes', 'Formato 02'])
    expect(destinoActivo('/reportes/formato-02')).toBe('formato-02')
    expect(destinoActivo('/reportes/formato-01')).toBe('formato-01')
    expect(destinoActivo('/reportes/otro')).toBe('reportes')
    expect(migas('/reportes/ejecutivo', '', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Reportes', 'Reporte ejecutivo'])
    expect(migas('/costo', '', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Inteligencia financiera para deuda', 'Costo financiero'])
    expect(migas('/alertas', '?vista=comparativo', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Inteligencia financiera para deuda', 'Comparativo interestatal'])
    // La página actual nunca es enlace.
    expect(migas('/historico', '', NOMBRES).at(-1)?.href).toBeUndefined()
  })
})
