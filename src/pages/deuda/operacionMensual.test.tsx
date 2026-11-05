import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppStateProvider } from '@/context/AppStateContext'
import OperacionMensual from './OperacionMensual'
import DetalleCredito from './DetalleCredito'
import { claveBorrador, descartarBorrador, guardarBorrador } from '@/data/operacion/borrador'
import { CASOS_DOCUMENTALES } from '@/data/operacion/calculo/documental'
import { contextoDocumental } from '@/data/operacion/calculo/contexto'
import { calcularIntereses } from '@/data/operacion/calculo/motor'
import { construirSnapshot } from '@/data/operacion/calculo/snapshot'
import { repositorioLocal } from '@/data/operacion/historial/repositorio'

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
  it('el detalle del crédito ofrece el acceso a la operación mensual («Cálculo mensual»)', () => {
    const html = render('/deuda/bx-120')
    expect(html).toContain('href="/deuda/bx-120/operacion-mensual')
    expect(html).toContain('Cálculo mensual')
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
    expect(html).toContain('no se guardan ni')
    expect(html).toContain('Consolidado no disponible: 0 de 9 disposiciones calculadas.')
  })

  it('crédito inexistente: estado de error con salida a la lista', () => {
    const html = render('/deuda/no-existe/operacion-mensual')
    expect(html).toContain('Crédito no encontrado')
    expect(html).toContain('Ir a bancos, créditos y disposiciones')
  })
  it('IT02 · sin periodo: pide mes y año y no muestra la preparación de insumos', () => {
    const html = render('/deuda/bx-120/operacion-mensual?disposicion=bx-120-d1')
    expect(html).toContain('Selecciona el mes y año para preparar los insumos de la operación mensual.')
    expect(html).not.toContain('Información del banco')
  })

  it('IT02 · BX 120 todas: aviso de correspondencia, estado por referencia y panorama del mes', () => {
    const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06')
    expect(html).toContain('no coinciden completamente con las disponibles en los datos del prototipo')
    expect(html.match(/Solo en archivo fuente/g)?.length).toBeGreaterThanOrEqual(2)
    expect(html).toContain('Solo en datos de demostración')
    expect(html).not.toContain('Correspondencia identificada')
    expect(html).toContain('Datos bancarios · junio 2026')
    expect(html).toContain('Sin capturar')
    expect(html).toContain('elige una disposición')
  })

  it('IT02 · BX 120 Primera: base del archivo fuente, periodo pendiente, captura bancaria y sin resultados calculados', () => {
    const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-hoja-primera')
    expect(html).toContain('Crédito BX.xlsm / 120_Primera / D9')
    expect(html).toContain('$107,752,995.08')
    expect(html).toContain('Periodo de intereses')
    expect(html).toContain('Pendiente de calendario contractual')
    expect(html).toContain('TIIE pendiente de fuente')
    expect(html).toContain('Amortización solicitada por el banco')
    expect(html).toContain('Intereses solicitados por el banco')
    expect(html).toContain('Información bancaria adicional')
    expect(html).toContain('Documento bancario')
    expect(html).toContain('El caso todavía no está listo para un cálculo validado')
    // IT03: la operación del crédito de demostración queda bloqueada; el caso documental va aparte y solo calcula a petición.
    expect(html).toContain('Cálculo bloqueado')
    expect(html).toContain('No es posible calcular con la información disponible.')
    expect(html).toContain('Caso documental de referencia · Excel')
    expect(html).toContain('Crédito BX.xlsm / 120_Primera / fila 158')
    expect(html).not.toContain('Intereses ordinarios calculados')
    expect(html).not.toMatch(/Pago total|Confirmar cálculo|Registrar pago|Conciliad/)
  })

  it('IT02 · BBVA Séptima (solo en archivo): campos pendientes sin valores fabricados', () => {
    const html = render('/deuda/bbva-806/operacion-mensual?mes=2026-06&disposicion=bbva-806-hoja-septima')
    expect(html).toContain('Solo en archivo fuente')
    expect(html).toContain('La disposición solo está registrada en el archivo fuente')
    expect(html).not.toMatch(/\$\s?\d/)
  })

  it('IT02 · Única: datos de demostración marcados, nunca como archivo fuente', () => {
    const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-d1')
    expect(html).toContain('Dato de demostración')
    expect(html).not.toContain('120_Primera / D9')
  })
  it('IT03 · Única (demostración): bloqueada, sin caso documental ni coordenadas de Banamex', () => {
    const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-d1')
    expect(html).toContain('Identidad del crédito confirmada: pendiente.')
    expect(html).not.toContain('Caso documental de referencia')
    expect(html).toContain('Referencia de origen pendiente de mapear.')
  })

  it('IT03 · BBVA: sin evidencia mapeada no muestra columnas de Banamex', () => {
    const html = render('/deuda/bbva-806/operacion-mensual?mes=2026-06&disposicion=bbva-806-d2')
    expect(html).toContain('Referencia de origen pendiente de mapear.')
    expect(html).not.toMatch(/columna [QZRSUXY]\b/)
    expect(html).not.toContain('120_Primera')
  })

  it('IT03 · BX 120 julio: sin caso documental para el periodo', () => {
    const html = render('/deuda/bx-120/operacion-mensual?mes=2026-07&disposicion=bx-120-hoja-primera')
    expect(html).not.toContain('Caso documental de referencia')
  })

  it('IT03 · consolidado: operación sin total y referencia documental separada del total del motor', () => {
    const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06')
    expect(html).toContain('Consolidado no disponible: 0 de 3 disposiciones calculadas.')
    expect(html).toContain('Total · referencia documental del Excel')
    expect(html).toContain('Total · reproducido por el motor (2 de 2)')
    expect(html).toContain('$489,811.71')
    expect(html).toContain('$489,809.93')
    expect(html).toContain('+ $1.78')
    expect(html).toContain('$434,750.78')
  })
  it('correctivo · consolidado con capitales 100.00 / 1.001 / 50.00: no falla, excluye el inválido y marca subtotal parcial', () => {
    const claves = ['bx-120-hoja-primera', 'bx-120-hoja-segunda', 'bx-120-d1'].map((d) => claveBorrador('bx-120', '2026-06', d))
    guardarBorrador(claves[0], { amortizacionBanco: '100.00' })
    guardarBorrador(claves[1], { amortizacionBanco: '1.001' })
    guardarBorrador(claves[2], { amortizacionBanco: '50.00' })
    try {
      const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06')
      expect(html).toContain('2 de 3 importes válidos · subtotal parcial $150.00, no es el total del crédito (formato inválido, excluido: Segunda)')
      expect(html).toContain('Formato inválido')
      expect(html).not.toContain('$1.00')
    } finally {
      claves.forEach(descartarBorrador)
    }
  })

  it('correctivo · interés bancario con tres decimales: formato inválido, sin diferencia', () => {
    const clave = claveBorrador('bx-120', '2026-06', 'bx-120-hoja-primera')
    guardarBorrador(clave, { interesesBanco: '100.005', amortizacionBanco: '-1' })
    try {
      const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-hoja-primera')
      expect(html).toContain('Formato inválido')
      expect(html).toContain('formato inválido; no se usa ni se suma')
      expect(html).not.toContain('$100.01')
      expect(html).not.toContain('$100.00')
    } finally {
      descartarBorrador(clave)
    }
  })
  it('IT04 · historial: operación bloqueada sin guardado de versión; seguimiento sin cálculo disponible', () => {
    const html = render('/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-hoja-primera')
    expect(html).toContain('Historial y revisiones')
    expect(html).toContain('Validación institucional: no disponible en esta versión')
    expect(html).toContain('El cálculo está bloqueado: no hay resultado que guardar como versión.')
    expect(html).toContain('Seguimiento de caso sin cálculo')
    expect(html).toContain('Calcula intereses para poder guardar una versión técnica de esta referencia documental de prueba.')
    expect(html).toContain('Referencia documental de prueba — no validada institucionalmente')
    expect(html).not.toMatch(/Aprobar|Autorizar|Validar institucionalmente|Cerrar mes|Firmar/)
  })

  it('IT04 · versiones guardadas: tabla, detalle de solo lectura y comparación desde la URL', () => {
    const caso = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Primera')!
    const ctx = contextoDocumental(caso, 'bx-120')
    const snap = (valor: string) =>
      construirSnapshot({ contexto: ctx, resultado: calcularIntereses(ctx), bancoIntereses: { ...caso.banco.intereses, valor, contexto: { ...caso.contexto } }, bancoCapital: caso.banco.amortizacion, resultadoArchivo: caso.esperado.interesesEstado })
    const repo = repositorioLocal()
    const r1 = repo.guardarVersion(snap('482093.96'))
    const r2 = repo.guardarVersion(snap('482094.00'), { motivo: 'Aviso corregido (escenario controlado).' })
    if (r1.estado !== 'creada' || r2.estado !== 'creada') throw new Error('no se guardó')
    const base = '/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-hoja-primera'
    const lista = render(base)
    expect(lista).toContain('2 versión(es) · última v2')
    expect(lista).toContain('+ $1.78')
    expect(lista).toContain('+ $1.74')
    const detalle = render(`${base}&version=${encodeURIComponent(r1.version.id)}`)
    expect(detalle).toContain('Versión v1 · solo lectura')
    expect(detalle).toContain('Fecha de referencia: 25 de mayo de 2026')
    expect(detalle).toContain(r1.version.huellaComparativo)
    expect(detalle).not.toMatch(/<input[^>]*value="482093.96"/)
    const comparacion = render(`${base}&version=${encodeURIComponent(r1.version.id)}&comparar=${encodeURIComponent(r2.version.id)}`)
    expect(comparacion).toContain('v1 contra v2')
    expect(comparacion).toContain('Motivo registrado en v2: Aviso corregido (escenario controlado).')
    expect(comparacion).toContain('La diferencia cambió de 1.78 a 1.74.')
  })
  it('correctivo IT04 · evidencia posterior visible en el detalle, separada de la inicial, sin nueva versión', () => {
    const repo = repositorioLocal()
    const v1 = repo.versionesDe('documental|doc:banamex-120-p04-0814128|120_Primera|2026-06|intereses-ordinarios')[0]
    const r = repo.registrarEvidencia({
      casoId: v1.casoId,
      versionId: v1.id,
      evidencia: { tipo: 'documento-local', descripcion: 'Aviso bancario de junio', nombre: '06. SOLIC PAGO BX JUN FIN 9.pdf', tipoArchivo: 'application/pdf', tamanoKb: 120, estado: 'archivo-no-almacenado' },
    })
    expect(r.estado).toBe('evento-registrado')
    const html = render(`/deuda/bx-120/operacion-mensual?mes=2026-06&disposicion=bx-120-hoja-primera&version=${encodeURIComponent(v1.id)}`)
    expect(html).toContain('Registradas al crear la versión')
    expect(html).toContain('Incorporadas después')
    expect(html).toContain('06. SOLIC PAGO BX JUN FIN 9.pdf · application/pdf · 120 KB — Referencia al documento, archivo no almacenado.')
    expect(html).toContain('no verificada por SAFIN')
    expect(html).toContain('Agregar referencia de evidencia')
    expect(html).toContain('2 versión(es)')
    expect(html).not.toMatch(/href="(blob:|data:)/)
  })
})
