import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppStateProvider } from '@/context/AppStateContext'
import { CASOS_DOCUMENTALES } from '@/data/operacion/calculo/documental'
import { contextoDocumental } from '@/data/operacion/calculo/contexto'
import { calcularIntereses } from '@/data/operacion/calculo/motor'
import { construirSnapshot } from '@/data/operacion/calculo/snapshot'
import { repositorioLocal } from '@/data/operacion/historial/repositorio'
import { construirReporteOperacion } from '@/data/reportes/operacion/modelo'
import ReporteOperacionMensual from './ReporteOperacionMensual'
import CatalogoReportes from './CatalogoReportes'

const render = (url: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <AppStateProvider>
        <Routes>
          <Route path="/reportes" element={<CatalogoReportes />} />
          <Route path="/reportes/operacion-mensual" element={<ReporteOperacionMensual />} />
        </Routes>
      </AppStateProvider>
    </MemoryRouter>,
  )
const URL_DOC = '/reportes/operacion-mensual?naturaleza=documental&sujeto=banamex-120-p04-0814128&mes=2026-06'

describe('IT05 · página del reporte técnico', () => {
  it('catálogo: sección técnica separada y entrada sin formato oficial', () => {
    const html = render('/reportes')
    // Catálogo visual (iteración de reportes): el técnico es una tarjeta propia, filtrable como «Técnicos».
    expect(html).toContain('Reporte de operación mensual')
    expect(html).toContain('Técnicos (1)')
    expect(html).toContain('href="/reportes/operacion-mensual')
    expect(render('/reportes?tipo=tecnico')).not.toContain('LDF Formato 2')
  })

  it('estados vacíos: sin sujeto y sin registros (operación bloqueada)', () => {
    expect(render('/reportes/operacion-mensual')).toContain('Selecciona un financiamiento o crédito')
    expect(render('/reportes/operacion-mensual?naturaleza=operacion&sujeto=bx-120')).toContain('Sin registros disponibles')
  })

  it('sin versiones del mes documental: exportación restringida y diagnóstico sin consolidado', () => {
    const html = render(URL_DOC)
    expect(html).toContain('Exportación restringida')
    expect(html).toContain('Consolidado no disponible')
    const botones = [...html.matchAll(/<button[^>]*>(?:(?!<\/button>).)*(Imprimir \/ guardar PDF|Descargar Excel)/g)].map((x) => x[0])
    expect(botones).toHaveLength(2)
    expect(botones.every((b) => /disabled=""/.test(b))).toBe(true)
  })

  it('T24 · pantalla/PDF: mismas cifras y advertencias que el modelo', () => {
    const repo = repositorioLocal()
    for (const caso of CASOS_DOCUMENTALES) {
      const ctx = contextoDocumental(caso, 'bx-120')
      repo.guardarVersion(
        construirSnapshot({
          contexto: ctx,
          resultado: calcularIntereses(ctx),
          bancoIntereses: caso.banco.intereses,
          bancoCapital: caso.banco.amortizacion,
          resultadoArchivo: caso.esperado.interesesEstado,
        }),
      )
    }
    const m = construirReporteOperacion(repo, { naturaleza: 'documental', sujetoId: 'banamex-120-p04-0814128', periodo: '2026-06' }, new Date())!
    const html = render(URL_DOC)
    for (const t of ['$489,811.71', '$489,809.93', '+ $1.78', '$434,750.78', '$482,095.74', '$482,093.96', '$7,715.97', '2 de 2 (100 %)', 'Exportación técnica completa', 'BORRADOR / NO OFICIAL', 'No validado por SAFIN.', 'Sin integración contable institucional.', 'Conciliación contable institucional pendiente de integración y validación.'])
      expect(html).toContain(t)
    expect(m.consolidado!.interesesEstado.suma).toBe('489811.71')
    // IT06 · AUD-04: la versión documental se consulta en línea; sin enlace al crédito de demostración.
    expect(html).toContain('Ver versión documental')
    expect(html).not.toContain('/deuda/bx-120')
    expect(html).toContain('Intereses Estado · disposiciones comparables')
    expect(html).not.toMatch(/Aprobad|Autorizad|Reporte oficial|Periodo cerrado|Firma de/)
    expect(html).not.toContain('Firmantes')
  })
  it('IT06 · AUD-02 · mes sin versiones: consultable, sin importes ni consolidado, exportación restringida', () => {
    const html = render('/reportes/operacion-mensual?naturaleza=documental&sujeto=banamex-120-p04-0814128&mes=2026-07')
    expect(html).toContain('Mes operativo 2026-07')
    expect(html).toContain('Sin versión técnica')
    expect(html).toContain('Consolidado no disponible')
    expect(html).toContain('Exportación restringida')
    expect(html).not.toMatch(/\$\d/)
  })

  it('IT06 · mes inválido en la URL: no se construye el reporte', () => {
    expect(render('/reportes/operacion-mensual?naturaleza=documental&sujeto=banamex-120-p04-0814128&mes=2026-13')).toContain('Selecciona el periodo operativo')
  })

  it('IT06 · AUD-04 · operación del prototipo: acción explícita «Abrir crédito del prototipo»', () => {
    const html = render('/reportes/operacion-mensual?naturaleza=operacion&sujeto=bx-120&mes=2026-06')
    expect(html).toContain('Abrir crédito del prototipo')
    expect(html).toContain('href="/deuda/bx-120/operacion-mensual?mes=2026-06&amp;disposicion=')
    expect(html).not.toContain('Ver versión documental')
  })
})

