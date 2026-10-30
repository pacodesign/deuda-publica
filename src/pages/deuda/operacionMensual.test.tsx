import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppStateProvider } from '@/context/AppStateContext'
import OperacionMensual from './OperacionMensual'
import DetalleCredito from './DetalleCredito'

function render(url: string) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <AppStateProvider>
        <Routes>
          <Route path="/deuda/:creditoId/operacion-mensual" element={<OperacionMensual />} />
          <Route path="/deuda/:creditoId" element={<DetalleCredito />} />
        </Routes>
      </AppStateProvider>
    </MemoryRouter>,
  )
}

describe('operación mensual (iteración 1: navegación)', () => {
  it('el detalle del crédito ofrece el acceso a Operación mensual', () => {
    const html = render('/deuda/bx-120')
    expect(html).toContain('href="/deuda/bx-120/operacion-mensual')
    expect(html).toContain('Operación mensual')
  })

  it('sin periodo: identifica banco y crédito, no elige un mes por defecto y lista las disposiciones', () => {
    const html = render('/deuda/bx-120/operacion-mensual')
    expect(html).toContain('Banco: Banamex')
    expect(html).toContain('Banamex BX 120')
    expect(html).toContain('SRPU-BX-120')
    expect(html).toContain('Sin periodo seleccionado')
    expect(html).toContain('Falta seleccionar el periodo')
    expect(html).toContain('Todas las disposiciones (3)')
    for (const n of ['Primera', 'Segunda', 'Única']) expect(html).toContain(n)
    expect(html).toContain('href="/deuda/bx-120"')
  })

  it('con periodo y disposición: los muestra y limita la tabla a la disposición elegida', () => {
    const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-d1')
    expect(html).toContain('Junio 2026')
    expect(html).toContain('Alcance: Disposición Única')
    expect(html).toContain('Ver todas')
    expect(html).toContain('Disposición Única de Banamex BX 120')
  })

  it('no muestra importes ni aparenta cálculo o registro', () => {
    const html = render('/deuda/bbva-806/operacion-mensual?mes=2026-06')
    expect(html).not.toMatch(/\$\s?\d/)
    expect(html).toContain('no calcula importes ni genera registros')
  })

  it('crédito inexistente: estado de error con salida a la lista', () => {
    const html = render('/deuda/no-existe/operacion-mensual')
    expect(html).toContain('Crédito no encontrado')
    expect(html).toContain('Ir a bancos, créditos y disposiciones')
  })
})
