/** Iteración visual · catálogo de reportes: grid completo, filtros, vista previa demo y datos demo coherentes. */
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { SnackbarProvider } from '@ds/index'
import { AppStateProvider } from '@/context/AppStateContext'
import { CATALOGO_VISUAL, CREDITOS_MOCK, previaMock, saldoFinal } from '@/data/reportes/visual'
import CatalogoReportes from './CatalogoReportes'
import DetalleReporte from './DetalleReporte'

const render = (url: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <SnackbarProvider>
        <AppStateProvider>
          <Routes>
            <Route path="/reportes" element={<CatalogoReportes />} />
            <Route path="/reportes/:reporteId" element={<DetalleReporte />} />
          </Routes>
        </AppStateProvider>
      </SnackbarProvider>
    </MemoryRouter>,
  )

const INSTITUCIONALES = ['Formato 01', 'Formato 02', 'LDF Formato 2', 'LDF Formato 2 CP', 'LDF Formato 3', 'LDF Formato 3 CP', 'CACECAM 01', 'CACECAM 02', 'CACECAM 03', 'CACECAM 04', 'Transparencia 01', 'Transparencia 02', 'Transparencia 03', 'Transparencia 04', 'Banobras 01', 'Banobras 02', 'Banobras 03']

describe('Catálogo visual de reportes', () => {
  it('incluye los 17 reportes institucionales identificados, además del ejecutivo y el técnico', () => {
    expect(CATALOGO_VISUAL.filter((r) => r.tipo === 'institucional').map((r) => r.codigo)).toEqual(INSTITUCIONALES)
    expect(CATALOGO_VISUAL.map((r) => r.tipo).filter((t) => t !== 'institucional')).toEqual(['ejecutivo', 'tecnico'])
    expect(new Set(CATALOGO_VISUAL.map((r) => r.id)).size).toBe(CATALOGO_VISUAL.length)
  })

  it('el grid muestra cada tarjeta con título, descripción, Previsualizar y Descargar', () => {
    const html = render('/reportes')
    for (const r of CATALOGO_VISUAL) {
      expect(html, r.id).toContain(`id="tarjeta-${r.id}"`)
      expect(html).toContain(r.descripcion)
      expect(html).toContain(`aria-label="Previsualizar ${r.codigo}"`)
      expect(html).toContain(`aria-label="Descargar ${r.codigo}"`)
    }
    expect(html).toContain('Institucionales (17)')
    // Los que tienen generador enlazan a su vista real; los demás a la vista previa demo.
    expect(html).toContain('href="/reportes/formato-02"')
    expect(html).toContain('href="/reportes/ldf-f2"')
  })

  it('filtros por tipo y búsqueda', () => {
    const tec = render('/reportes?tipo=tecnico')
    expect(tec).toContain('tarjeta-operacion-mensual')
    expect(tec).not.toContain('tarjeta-ldf-f2"')
    const q = render('/reportes?q=cacecam')
    expect((q.match(/id="tarjeta-/g) ?? []).length).toBe(4)
    expect(render('/reportes?q=zzz')).toContain('No hay reportes que coincidan')
  })

  it('vista previa demo: reporte correcto, advertencia no oficial y estructura formal', () => {
    const html = render('/reportes/cacecam-03')
    expect(html).toContain('Relación deuda pública / PIB estatal')
    expect(html).toContain('Esta es una previsualización de demostración')
    expect(html).toContain('Demo visual · no oficial · pendiente de validación')
    expect(html).toContain('Volver al catálogo')
    expect(html).toContain('Deuda / PIB estatal')
    expect(render('/reportes/no-existe')).toContain('Reporte no encontrado')
  })

  it('cada reporte institucional sin generador tiene contenido demo con tablas o indicadores', () => {
    for (const r of CATALOGO_VISUAL.filter((x) => x.tipo === 'institucional')) {
      const p = previaMock(r.id)
      expect(p, r.id).not.toBeNull()
      expect(p!.secciones.some((s) => s.tabla || s.indicadores), r.id).toBe(true)
      expect(p!.notas.join(' ')).toMatch(/no provienen de SAFIN/)
    }
  })

  it('datos demo coherentes: saldo final = inicial + disposiciones − amortizaciones en todos los reportes', () => {
    const fin = CREDITOS_MOCK.reduce((a, c) => a + saldoFinal(c), 0)
    expect(fin).toBe(2_665_000_000)
    const f02 = previaMock('formato-02')!.secciones[0].tabla!.total!
    const ldf = previaMock('ldf-f2')!.secciones[1].tabla!.total!
    const t04 = previaMock('transparencia-04')!.secciones[0].tabla!.total!
    expect([f02[5], ldf[5], t04[2]]).toEqual([fin, fin, fin])
    // La cuenta pública 2025 termina donde empieza el trimestre 2026.
    expect(previaMock('ldf-f2-cp')!.secciones[1].tabla!.total![5]).toBe(CREDITOS_MOCK.reduce((a, c) => a + c.saldoInicial, 0))
  })
})
