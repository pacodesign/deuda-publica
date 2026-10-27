import { describe, expect, it } from 'vitest'
import app from '../App.tsx?raw'
import { GRUPOS_NAV, RUTAS, destinoActivo, grupoDeDestino, migas, tituloDeRuta, universoDeRuta, type ResolutorNombres } from './mapa'

const NOMBRES: ResolutorNombres = {
  credito: (id) => (id === 'bbva-806' ? { nombre: 'BBVA 806', acreedor: 'BBVA' } : undefined),
  disposicion: (c, d) => (c === 'bbva-806' && d === 'd1' ? { numero: 'Primera' } : undefined),
  reporte: (id) => (id === 'formato-02' ? 'Formato 02' : undefined),
}

/** Rutas declaradas en App.tsx, con un ejemplo concreto para cada parámetro. */
function rutasDeLaApp(): string[] {
  return [...app.matchAll(/path="([^"]+)"/g)].map((m) =>
    m[1].replace(':creditoId', 'bbva-806').replace(':disposicionId', 'd1').replace(':reporteId', 'formato-02').replace(':id', 'composicion-banca'),
  )
}

describe('mapa de navegación', () => {
  it('cada ruta de la app tiene título y destino de menú (ninguna queda fuera de la arquitectura)', () => {
    const rutas = rutasDeLaApp()
    expect(rutas.length).toBe(17)
    for (const r of rutas) {
      expect(tituloDeRuta(r), r).not.toBe('Deuda Pública')
      expect(grupoDeDestino(destinoActivo(r)), r).toBeDefined()
    }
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
      'Inteligencia',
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

  it('el comparativo interestatal es la vista ?vista=comparativo de Sistema de Alertas', () => {
    expect(destinoActivo('/alertas')).toBe('alertas')
    expect(destinoActivo('/alertas', '?vista=comparativo')).toBe('comparativo')
    expect(grupoDeDestino('comparativo')?.label).toBe('Inteligencia')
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
  })

  it('migas de reportes y páginas de primer nivel', () => {
    expect(migas('/', '', NOMBRES)).toEqual([])
    expect(migas('/reportes/formato-02', '', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Reportes', 'Catálogo de reportes', 'Formato 02'])
    expect(destinoActivo('/reportes/formato-02')).toBe('formato-02')
    expect(destinoActivo('/reportes/formato-01')).toBe('formato-01')
    expect(destinoActivo('/reportes/otro')).toBe('reportes')
    expect(migas('/reportes/ejecutivo', '', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Reportes', 'Reporte ejecutivo'])
    expect(migas('/costo', '', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Inteligencia', 'Costo financiero'])
    expect(migas('/alertas', '?vista=comparativo', NOMBRES).map((m) => m.label)).toEqual(['Inicio', 'Inteligencia', 'Sistema de Alertas', 'Comparativo interestatal'])
    // La página actual nunca es enlace.
    expect(migas('/historico', '', NOMBRES).at(-1)?.href).toBeUndefined()
  })
})
