/**
 * IT07-C · Integridad de reportes y consolidaciones DEMO: N01–N20 y reconstrucción. Una revisión histórica
 * solo participa en los totales vigentes si se demuestra que sigue vigente (fail-closed).
 */
import { describe, expect, it } from 'vitest'
import { generarPeriodos } from '../operacion/calculo/amortizacion'
import { construirSnapshot } from '../operacion/calculo/snapshot'
import { sumaImportes } from '../operacion/calculo/motor'
import { crearRepositorioHistorial, type Almacen } from '../operacion/historial/repositorio'
import { construirLibroSimulacion } from '@/utils/excel'
import { crearRepositorioSimulacion } from './almacen'
import { cargarEscenario, ID_ESCENARIO_001 as ID, ID_ESCENARIO_002 as ID2 } from './escenario'
import { calcularPeriodo, entradaSnapshot, evaluarPeriodo, eventoAplicacion, motivoNoAplicable } from './operacion'
import { construirReporteDemo, type ModeloReporteDemo } from './reporte'
import type { ConfiguracionDemo } from './tipos'

function memoria(): Almacen & { texto: string | null } {
  const a = { texto: null as string | null, leer: () => a.texto, escribir: (t: string) => void (a.texto = t) }
  return a
}
let reloj = Date.parse('2026-11-05T10:00:00.000Z')
const tic = () => new Date((reloj += 1000))

function entorno() {
  const almacen = memoria()
  const almacenHist = memoria()
  return { almacen, almacenHist, repo: crearRepositorioSimulacion(almacen, tic), hist: crearRepositorioHistorial(almacenHist, tic, ['simulacion']) }
}
type Entorno = ReturnType<typeof entorno>

function solicitud(en: Entorno, mes: string, intereses: string | null, capital: string | null, o: { credito?: string; disp?: string; motivo?: string } = {}) {
  const r = en.repo.registrarSolicitud(
    { creditoId: o.credito ?? ID, disposicion: o.disp ?? 'D1', periodo: mes, fechaSolicitud: null, fechaPrevistaPago: null, intereses, capital, saldoInformado: null, inicioInformado: null, finInformado: null, referencia: `Aviso ${mes}`, documento: null, observaciones: '' },
    o.motivo ?? null,
  )
  expect(r.ok, r.ok ? '' : r.motivo).toBe(true)
}

/** Calcula, guarda la versión técnica y (opcional) aplica la amortización simulada. */
function revisar(en: Entorno, mes: string, o: { aplicar?: boolean; credito?: string; disp?: string; motivo?: string } = {}) {
  const p = evaluarPeriodo(en.repo.estado(), o.credito ?? ID, o.disp ?? 'D1', mes)!
  const r = calcularPeriodo(p)!
  expect(r.estado, `${mes}: ${JSON.stringify(p.bloqueos)}`).toBe('calculado')
  const snap = construirSnapshot(entradaSnapshot(p, r)!)
  const g = en.hist.guardarVersion(snap, { motivo: o.motivo ?? null })
  expect(['creada', 'duplicada']).toContain(g.estado)
  const id = (g as { version: { id: string } }).version.id
  if (o.aplicar !== false) {
    expect(motivoNoAplicable(p, { origen: 'previsto', resultadoVigente: true, versionGuardadaId: id })).toBeNull()
    expect(en.repo.registrarEvento(eventoAplicacion(p, 'previsto', id, snap.huellaCalculo)).ok).toBe(true)
  }
  return snap
}

function tresMeses() {
  const en = entorno()
  cargarEscenario(en.repo, '001')
  for (const [mes, i] of [['2026-02', '80083.33'], ['2026-03', '64594.00'], ['2026-04', '63292.00']]) {
    solicitud(en, mes, i, '1000000.00')
    revisar(en, mes)
  }
  return en
}

/** Nueva versión contractual a partir de la vigente. */
function nuevaVersion(en: Entorno, cambio: (c: ConfiguracionDemo) => void, motivo = 'Cambio DEMO', credito = ID) {
  const cfg = structuredClone(en.repo.estado().contratos.filter((v) => v.creditoId === credito).sort((a, b) => a.version - b.version).at(-1)!.configuracion)
  cambio(cfg)
  expect(en.repo.guardarBorrador(credito, cfg).ok).toBe(true)
  const r = en.repo.confirmarVersion(credito, motivo)
  expect(r.ok, r.ok ? '' : r.motivo).toBe(true)
}

const reporte = (en: Entorno, credito = ID, desde = '2026-02', hasta = '2026-04') => construirReporteDemo(en.repo.estado(), en.hist, credito, desde, hasta)!
const estados = (m: ModeloReporteDemo) => m.filas.map((f) => `${f.disposicion}·${f.mes}:${f.elegibilidad.estado}`)

describe('IT07-C · elegibilidad de revisiones en el reporte DEMO', () => {
  it('Regresión · escenario normal: vigente completo con los fixtures exactos', () => {
    const m = reporte(tresMeses())
    expect(m.estado).toBe('vigente-completo')
    expect(m.total).toMatchObject({ interesesEstado: '207969.44', interesesBanco: '207969.33', diferenciaIntereses: '0.11', capitalPrevisto: '3000000.00', capitalAplicado: '3000000.00', saldoFinalCredito: '9000000.00' })
  })

  it('N01/N02/N17 · monto retroactivo: ninguna revisión elegible, sin totales antiguos, solo diagnóstico', () => {
    const en = tresMeses()
    nuevaVersion(en, (c) => void (c.disposiciones[0].monto = '11000000.00'), 'Corrección retroactiva DEMO')
    const m = reporte(en)
    expect(estados(m)).toEqual(['D1·2026-02:desactualizada', 'D1·2026-03:calculo-actual-bloqueado', 'D1·2026-04:calculo-actual-bloqueado'])
    expect(m.cobertura).toMatchObject({ historicas: 3, vigentes: 0, excluidas: 3, estado: 'parcial' })
    expect(m.estado).toBe('solo-diagnostico')
    expect(m.exportabilidad.nivel).toBe('diagnostico')
    // N19: sin datos elegibles, null (no cero).
    expect(m.total).toMatchObject({ interesesEstado: null, interesesBanco: null, diferenciaIntereses: null, capitalPrevisto: null, capitalAplicado: null, saldoFinalCredito: null })
    expect(m.total.saldoFinal[0]).toMatchObject({ valor: null, ultimoHistorico: '9000000.00' })
    // Las cifras históricas siguen consultables por fila.
    expect(m.filas.map((f) => f.historico?.interesesEstado)).toEqual(['80083.33', '64594.44', '63291.67'])
    expect(m.filas[0].elegibilidad.motivos[0]).toMatch(/cambió el capital previsto|cambió el saldo inicial/)
  })

  it('N03 · el historial, las aplicaciones y el almacén no cambian al consultar el reporte', () => {
    const en = tresMeses()
    nuevaVersion(en, (c) => void (c.disposiciones[0].monto = '11000000.00'))
    const [a, b] = [en.almacen.texto, en.almacenHist.texto]
    reporte(en)
    reporte(en)
    expect([en.almacen.texto, en.almacenHist.texto]).toEqual([a, b])
    expect(en.hist.estado().versiones.map((v) => v.id.split('#')[1])).toEqual(['v1', 'v1', 'v1'])
  })

  it('N04 / Caso B · cálculo actual bloqueado (sin TIIE para la nueva fecha): no se considera vigente', () => {
    const en = tresMeses()
    nuevaVersion(en, (c) => void (c.disposiciones[0].periodos![1].fechaReferenciaTasa = '2026-02-26'))
    const m = reporte(en)
    expect(estados(m)).toEqual(['D1·2026-02:vigente-elegible', 'D1·2026-03:calculo-actual-bloqueado', 'D1·2026-04:vigente-elegible'])
    expect(m.filas[1].elegibilidad.motivos.join(' ')).toMatch(/falta la TIIE simulada/)
    expect(m.total.interesesEstado).toBe(sumaImportes(['80083.33', '63291.67']))
    expect(m.estado).toBe('con-desactualizadas')
    expect(m.exportabilidad.nivel).toBe('parcial')
  })

  it('N05/N06 · TIIE corregida: solo pierde elegibilidad el periodo que usa esa fecha', () => {
    const en = tresMeses()
    expect(en.repo.registrarTasa('2026-02-25', '6.90', 'Corrección DEMO de la TIIE').ok).toBe(true)
    let m = reporte(en)
    expect(estados(m)).toEqual(['D1·2026-02:vigente-elegible', 'D1·2026-03:desactualizada', 'D1·2026-04:vigente-elegible'])
    expect(m.filas[1].elegibilidad.motivos[0]).toMatch(/versión de la TIIE simulada/)
    expect(m.total.interesesBanco).toBe(sumaImportes(['80083.33', '63292.00']))
    // Caso C · la tasa vuelve a 6.80 (v3): la procedencia cambió (otra versión de tasa) → sigue desactualizada hasta recalcular.
    expect(en.repo.registrarTasa('2026-02-25', '6.80', 'Se revierte la corrección').ok).toBe(true)
    m = reporte(en)
    expect(m.filas[1].elegibilidad.estado).toBe('desactualizada')
    // Recalcular y guardar recupera la elegibilidad con el mismo importe (64,594.44) y la tasa v3.
    revisar(en, '2026-03', { aplicar: false, motivo: 'Recalculado con la TIIE v3' })
    m = reporte(en)
    expect(m.estado).toBe('vigente-completo')
    expect(m.total.interesesEstado).toBe('207969.44')
  })

  it('N07 · sobretasa futura (0.90 desde mayo): febrero–abril siguen vigentes', () => {
    const en = tresMeses()
    nuevaVersion(en, (c) => c.condiciones.sobretasas.push({ id: 'sobretasa-2', valor: '0.90', vigenteDesde: '2026-05-01', motivo: 'Convenio DEMO', registradoEnVersion: 0 }))
    const m = reporte(en)
    expect(m.estado).toBe('vigente-completo')
    expect(m.cobertura.vigentes).toBe(3)
  })

  it('N08 · sobretasa retroactiva desde el inicio de marzo: marzo y abril desactualizados, febrero vigente', () => {
    const en = tresMeses()
    nuevaVersion(en, (c) => c.condiciones.sobretasas.push({ id: 'sobretasa-2', valor: '0.80', vigenteDesde: '2026-02-26', motivo: 'Convenio retroactivo DEMO', registradoEnVersion: 0 }))
    expect(estados(reporte(en))).toEqual(['D1·2026-02:vigente-elegible', 'D1·2026-03:desactualizada', 'D1·2026-04:desactualizada'])
  })

  it('N09 · cambio de esquema (lineal → bullet): revisiones y cadena pendientes de reconstrucción', () => {
    const en = tresMeses()
    nuevaVersion(en, (c) => void (c.condiciones.esquema = 'bullet'))
    const m = reporte(en)
    expect(estados(m)).toEqual(['D1·2026-02:desactualizada', 'D1·2026-03:calculo-actual-bloqueado', 'D1·2026-04:calculo-actual-bloqueado'])
    expect(m.excepciones.map((x) => x.tipo)).toContain('proyeccion-desactualizada')
    expect(m.total.capitalAplicado).toBeNull()
  })

  it('N10 · calendario modificado (día de corte 24): los periodos afectados dejan de ser elegibles', () => {
    const en = tresMeses()
    nuevaVersion(en, (c) => {
      const d = c.disposiciones[0]
      d.diaCorte = 24
      d.periodos = generarPeriodos(d.inicioCalendario, 24, d.numeroPeriodos).map((p) => (p.numero === 1 ? { ...p, fechaReferenciaTasa: '2026-01-23' } : p))
    })
    const m = reporte(en)
    expect(m.filas[0].elegibilidad.estado).toBe('desactualizada')
    expect(m.cobertura.vigentes).toBe(0)
  })

  it('N11 · aplicación revertida: el saldo final no usa el saldo posterior histórico del escenario', () => {
    const en = tresMeses()
    const abr = en.repo.estado().aplicaciones.find((a) => a.periodo === '2026-04')!
    en.repo.registrarEvento({ ...abr, tipo: 'reversion', capitalAplicado: null, origenCapital: null, saldoAnterior: null, saldoPosterior: null, versionTecnicaId: null, huellaCalculo: null, versionContrato: null, aplicacionRevertidaId: abr.id, motivo: 'Reversión DEMO' })
    const m = reporte(en)
    expect(m.total.capitalAplicado).toBe('2000000.00')
    expect(m.total.saldoFinal[0]).toMatchObject({ valor: '9000000.00', origen: 'proyectado' })
    expect(en.repo.estado().aplicaciones).toHaveLength(4)
  })

  it('N12 · aplicación duplicada: rechazada en la interfaz y en el almacén; no se suma doble capital', () => {
    const en = tresMeses()
    const p = evaluarPeriodo(en.repo.estado(), ID, 'D1', '2026-04')!
    expect(motivoNoAplicable(p, { origen: 'previsto', resultadoVigente: true, versionGuardadaId: 'x' })).toMatch(/no se aplica dos veces/)
    const dup = en.repo.registrarEvento({ ...eventoAplicacion({ ...p, aplicacion: null }, 'previsto', 'x', 'h'), saldoAnterior: '10000000.00', saldoPosterior: '9000000.00' })
    expect(dup).toMatchObject({ ok: false, motivo: expect.stringMatching(/ya tiene una aplicación vigente/) })
    expect(reporte(en).total.capitalAplicado).toBe('3000000.00')
  })

  it('N13 · historial dañado de un caso: no participa en los consolidados', () => {
    const en = tresMeses()
    const d = JSON.parse(en.almacenHist.texto!)
    d.versiones[1].snapshot.comparacion.diferencia = '9.99'
    en.almacenHist.texto = JSON.stringify(d)
    const m = reporte(en)
    expect(m.filas[1].elegibilidad.estado).toBe('historial-incompleto')
    expect(m.total.interesesEstado).toBe(sumaImportes(['80083.33', '63291.67']))
    expect(m.estado).not.toBe('vigente-completo')
  })

  it('N14 · v1 y v2: tras cambiar la solicitud, v1 queda desactualizada; al guardar v2, solo v2 suma', () => {
    const en = tresMeses()
    solicitud(en, '2026-03', '64594.44', '1000000.00', { motivo: 'Aclaración DEMO del banco' })
    expect(reporte(en).filas[1].elegibilidad).toMatchObject({ estado: 'desactualizada', motivos: [expect.stringMatching(/otra versión de la solicitud/)] })
    revisar(en, '2026-03', { aplicar: false, motivo: 'Solicitud corregida' })
    const m = reporte(en)
    expect(m.filas[1].versionId).toMatch(/#v2$/)
    expect(m.total).toMatchObject({ interesesEstado: '207969.44', interesesBanco: '207969.77', diferenciaIntereses: '-0.33' })
  })

  it('N15/N16 · comparativos parciales: sin intereses o capital del banco no hay diferencia ficticia', () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    solicitud(en, '2026-02', null, '1000000.00')
    revisar(en, '2026-02')
    solicitud(en, '2026-03', '64594.00', null)
    revisar(en, '2026-03', { aplicar: false })
    const m = reporte(en, ID, '2026-02', '2026-03')
    expect(m.estado).toBe('vigente-completo')
    expect(m.total).toMatchObject({
      interesesEstado: '144677.77',
      interesesEstadoComparables: '64594.44',
      interesesBanco: '64594.00',
      diferenciaIntereses: '0.44',
      comparablesIntereses: 1,
      capitalPrevisto: '2000000.00',
      capitalBanco: '1000000.00',
      diferenciaCapital: '0.00',
      comparablesCapital: 1,
    })
    expect(m.filas[0]).toMatchObject({ interesesBanco: null, diferenciaIntereses: null })
    expect(m.filas[1]).toMatchObject({ capitalBanco: null, diferenciaCapital: null })
  })

  it('N18 · dos disposiciones, una desactualizada: consolidado parcial con exclusiones visibles', () => {
    const en = entorno()
    cargarEscenario(en.repo, '002')
    solicitud(en, '2026-02', '53388.89', '666666.66', { credito: ID2 })
    revisar(en, '2026-02', { credito: ID2 })
    solicitud(en, '2026-03', '30333.33', '416666.66', { credito: ID2, disp: 'D2' })
    revisar(en, '2026-03', { credito: ID2, disp: 'D2' })
    nuevaVersion(en, (c) => void (c.disposiciones[1].monto = '4000000.00'), 'Corrección DEMO de D2', ID2)
    const m = reporte(en, ID2, '2026-02', '2026-02')
    expect(m.estado).toBe('vigente-completo')
    const m2 = reporte(en, ID2, '2026-02', '2026-03')
    expect(estados(m2)).toEqual(['D1·2026-02:vigente-elegible', 'D1·2026-03:sin-revision', 'D2·2026-03:desactualizada'])
    expect(m2.estado).toBe('con-desactualizadas')
    expect(m2.exportabilidad.nivel).toBe('parcial')
    expect(m2.total.interesesEstado).toBe('53388.89')
    expect(m2.excluidas.map((x) => `${x.disposicion}·${x.mes}`)).toEqual(['D1·2026-03', 'D2·2026-03'])
    expect(m2.advertencias.join(' ')).toMatch(/Consolidado parcial: se excluyeron revisiones desactualizadas/)
    expect(m2.periodos.find((p) => p.mes === '2026-03')).toMatchObject({ vigentes: 0, historicas: 1, interesesEstado: null })
  })

  it('N20 · exportación: diagnóstico no genera Excel; el parcial se identifica y excluye las filas no elegibles', async () => {
    const en = tresMeses()
    expect(en.repo.registrarTasa('2026-02-25', '6.90', 'Corrección DEMO').ok).toBe(true)
    const parcial = reporte(en)
    const wb = await construirLibroSimulacion(parcial, 'hoy')
    const resumen = JSON.stringify(wb.getWorksheet('Resumen')!.getSheetValues())
    expect(resumen).toContain('CONSOLIDADO PARCIAL')
    expect(resumen).toContain('143375') // 80,083.33 + 63,291.67 = 143,375.00: marzo excluido
    expect(resumen).not.toContain('207969.44')
    expect(JSON.stringify(wb.getWorksheet('Exclusiones')!.getSheetValues())).toContain('Revisión desactualizada')
    nuevaVersion(en, (c) => void (c.disposiciones[0].monto = '11000000.00'))
    await expect(construirLibroSimulacion(reporte(en), 'hoy')).rejects.toThrow(/No hay revisiones vigentes/)
  })
})

describe('IT07-C · reconstrucción controlada', () => {
  it('completo → invalidado → reversiones → recálculo → nuevamente completo, con la historia íntegra', () => {
    const en = tresMeses()
    expect(reporte(en).estado).toBe('vigente-completo')
    nuevaVersion(en, (c) => void (c.disposiciones[0].monto = '11000000.00'), 'Corrección retroactiva DEMO del monto')
    expect(reporte(en).estado).toBe('solo-diagnostico')
    // Reversión en orden (la más reciente primero), con motivo.
    for (const a of [...en.repo.estado().aplicaciones].reverse())
      expect(en.repo.registrarEvento({ ...a, tipo: 'reversion', capitalAplicado: null, origenCapital: null, saldoAnterior: null, saldoPosterior: null, versionTecnicaId: null, huellaCalculo: null, versionContrato: null, aplicacionRevertidaId: a.id, motivo: 'Reconstrucción' }).ok).toBe(true)
    // Recalcular, guardar v2 y aplicar de nuevo, mes por mes (el motor produce las cifras nuevas).
    const nuevas = ['2026-02', '2026-03', '2026-04'].map((mes) => revisar(en, mes, { motivo: 'Recalculado tras corrección del monto' }))
    const m = reporte(en)
    expect(m.estado).toBe('vigente-completo')
    expect(m.total.interesesEstado).toBe(sumaImportes(nuevas.map((s) => s.resultadoEstado.valor!)))
    expect(m.total.interesesEstado).not.toBe('207969.44')
    expect(m.total.capitalAplicado).toBe(sumaImportes(nuevas.map((s) => s.simulacion!.capitalPrevisto!)))
    expect(m.filas.every((f) => f.versionId?.endsWith('#v2'))).toBe(true)
    // Trazabilidad: contrato v1 y v2, revisiones v1 y v2, 3 aplicaciones originales, 3 reversiones y 3 nuevas.
    const e = en.repo.estado()
    expect(e.contratos.map((v) => v.version)).toEqual([1, 2])
    expect(en.hist.estado().versiones).toHaveLength(6)
    expect(e.aplicaciones.map((a) => a.tipo)).toEqual(['aplicacion', 'aplicacion', 'aplicacion', 'reversion', 'reversion', 'reversion', 'aplicacion', 'aplicacion', 'aplicacion'])
    expect(new Set(e.aplicaciones.map((a) => a.id)).size).toBe(9)
  })
})
