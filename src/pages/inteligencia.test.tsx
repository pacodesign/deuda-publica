import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppStateProvider } from '@/context/AppStateContext'
import SistemaAlertas from './SistemaAlertas'
import CostoFinanciero from './CostoFinanciero'
import Proyeccion from './Proyeccion'
import InteligenciaFinanciera from './InteligenciaFinanciera'
import { costoPorCredito, proyectar } from '@/data'
import { comparativoIndicador, posicionDe } from '@/data/sda/comparativo'
import { medicionPublicada } from '@/data/sda'
import { formatCurrency } from '@/utils/format'
import { periodoTrimestre } from '@/utils/periodos'
import type { ReactNode } from 'react'

function render(pagina: ReactNode, url: string) {
  return renderToStaticMarkup(<MemoryRouter initialEntries={[url]}><AppStateProvider>{pagina}</AppStateProvider></MemoryRouter>)
}

describe('lectura estratégica: integración entre pantalla, periodo y motor existente', () => {
  it.each(['2026-Q1', '2026-Q2'])('Alertas conserva los valores oficiales y separa su verificación · %s', (periodo) => {
    const trimestre = Number(periodo.at(-1))
    const publicado = medicionPublicada('Campeche', `2026-${trimestre}T`)!
    const html = render(<SistemaAlertas />, `/alertas?periodo=${periodo}`)
    for (const valor of [publicado.ind1, publicado.ind2, publicado.ind3]) expect(html).toContain(`${valor!.toFixed(1)} %`)
    expect(html).toContain(`Código ${publicado.resultadoCodigo}`)
    expect(html).toContain('etiqueta deducida')
    expect(html).toContain('Verificación propia')
    expect(html).toContain('Definición, periodo y fuente')
    expect(html).toContain('href="https://')
  })

  it.each(['2026-Q1', '2026-Q2'])('comparativo usa el universo nacional y los valores oficiales por indicador · %s', (periodo) => {
    const medicion = `2026-${periodo.at(-1)}T`
    const html = render(<SistemaAlertas />, `/alertas?vista=comparativo&periodo=${periodo}`)
    for (const numero of [1, 2, 3] as const) {
      const c = comparativoIndicador(medicion, numero)!
      const posicion = posicionDe(c, 'Campeche')!
      expect(html).toContain(`${posicion.lugar} de ${c.total}`)
      expect(html).toContain(`${c.mediana.toFixed(1)} %`)
      expect(html).toContain(`${posicion.valor.toFixed(1)} %`)
    }
    expect(html).toContain('Los empates comparten lugar')
    expect(html).toContain('nunca se toman como cero')
    expect(html).toContain('no cambia la mediana ni la posición nacional')
    expect(html).toContain('Valores SHCP · referencias calculadas')
    expect(html).toContain('no significa deuda negativa')
  })

  it('costo parcial: el resumen muestra solo flujos de los meses disponibles y no suma toda la serie', () => {
    const filas = costoPorCredito(periodoTrimestre(2026, 3))
    const html = render(<CostoFinanciero />, '/costo?periodo=2026-Q3')
    expect(html).toContain(formatCurrency(filas.reduce((s, f) => s + f.intereses, 0)))
    expect(html).toContain(formatCurrency(filas.reduce((s, f) => s + f.capital, 0)))
    expect(html).toContain('2 mes(es) con datos')
    expect(html).toContain('no equivale a $0.00')
    expect(html).toContain('/deuda/bx-537?periodo=2026-Q3')
    expect(html).toContain('periodos anteriores a la selección del resumen')
  })

  it('costo sin periodo: no presenta ceros como datos disponibles', () => {
    const html = render(<CostoFinanciero />, '/costo?periodo=2023-01')
    expect(html).toContain('Sin información para este periodo')
    expect(html).not.toContain('Cómo leerlo:')
    expect(html).not.toContain('$0.00')
  })

  it('un corte temprano sin cierre de la serie conserva el resumen y el detalle por crédito', () => {
    const html = render(<CostoFinanciero />, '/costo?periodo=2024-01')
    expect(html).toContain('Sin cierres para esta granularidad')
    expect(html).toContain('Intereses pagados')
    expect(html).toContain('/deuda/bx-537?periodo=2024-01')
  })

  it('proyección conserva su base, distingue histórico simulado y compara con 0 pb', () => {
    const r = proyectar()
    const html = render(<Proyeccion />, '/proyeccion?periodo=2025')
    expect(html).toContain(formatCurrency(r.totales.capital))
    expect(html).toContain(formatCurrency(r.totales.intereses))
    expect(html).toContain('El periodo consultado')
    expect(html).toContain('no se aplica aquí')
    expect(html).toContain('Diferencia de intereses:')
    expect(html).toContain('$0.00')
    expect(html).toContain('no representa un pronóstico de mercado')
    expect(html).toContain('100 puntos base (pb) = 1 punto porcentual')
    expect(html).toContain('Supuestos fijos')
    expect(html).toContain('no toda la cartera estatal')
    expect(html).toContain('histórico simulado')
  })

  it('página única: submenú con las cuatro secciones, todas renderizadas y la pedida marcada', () => {
    const html = render(<InteligenciaFinanciera />, '/inteligencia?seccion=costo&periodo=2025')
    expect(html).toContain('aria-label="Secciones de inteligencia financiera"')
    for (const id of ['alertas', 'comparativo', 'costo', 'proyeccion']) expect(html).toContain(`id="seccion-inteligencia-${id}"`)
    expect(html).toContain('aria-current="location"')
    expect(html.match(/aria-current="location"/g)).toHaveLength(1)
    // Una sola medición SHCP para Alertas y Comparativo: un solo selector de medición
    expect(html.match(/id="medicion-label"/g)).toHaveLength(1)
  })
})
