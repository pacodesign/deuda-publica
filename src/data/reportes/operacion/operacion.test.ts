/** IT05 · reporte técnico de operación mensual: modelo, elegibilidad, consolidación, cobertura y exportación. */
import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import { CASOS_DOCUMENTALES } from '@/data/operacion/calculo/documental'
import { contextoDocumental, evaluarOperacion } from '@/data/operacion/calculo/contexto'
import { calcularIntereses } from '@/data/operacion/calculo/motor'
import { construirSnapshot } from '@/data/operacion/calculo/snapshot'
import { ID_BX120_DOCUMENTAL } from '@/data/operacion/calculo/identidades'
import { insumosDisposicion } from '@/data/operacion/insumos'
import { creditoPorId } from '@/data'
import { disposicionesOperativas } from '@/navegacion/operacionMensual'
import type { InsumoBancario } from '@/data/operacion/calculo/tipos'
import { crearRepositorioHistorial, type Almacen } from '@/data/operacion/historial/repositorio'
import { CATALOGO_REPORTES } from '../catalogo'
import { construirLibroOperacionMensual, textoSeguro } from '@/utils/excel'
import { MATRIZ_CONCILIACION } from './conciliacion'
import { construirReporteOperacion, metadatosReporte, type FuenteHistorial } from './modelo'

const primera = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Primera')!
const segunda = CASOS_DOCUMENTALES.find((c) => c.hoja === '120_Segunda')!
let t = 0
const reloj = () => new Date(Date.UTC(2026, 10, 3, 9, 0, t++))
const AHORA = new Date(Date.UTC(2026, 10, 3, 18, 0, 0))

function almacen() {
  let dato: string | null = null
  return { leer: () => dato, escribir: (s: string) => (dato = s), datos: () => JSON.parse(dato!), poner: (o: unknown) => (dato = JSON.stringify(o)) }
}
const snap = (caso = primera, banco: string | null = caso.banco.intereses.valor, capital: string | null = caso.banco.amortizacion.valor) => {
  const ctx = contextoDocumental(caso, 'bx-120')
  const b = (base: InsumoBancario, v: string | null): InsumoBancario | null => (v === null ? null : { ...base, valor: v, contexto: { ...caso.contexto } })
  return construirSnapshot({ contexto: ctx, resultado: calcularIntereses(ctx), bancoIntereses: b(caso.banco.intereses, banco), bancoCapital: b(caso.banco.amortizacion, capital), resultadoArchivo: caso.esperado.interesesEstado })
}
const guardar = (r: ReturnType<typeof crearRepositorioHistorial>, s: ReturnType<typeof snap>, motivo?: string) => {
  const x = r.guardarVersion(s, { motivo })
  if (x.estado !== 'creada') throw new Error(JSON.stringify(x))
  return x.version
}
const DOC = { naturaleza: 'documental' as const, sujetoId: ID_BX120_DOCUMENTAL, periodo: '2026-06' }
const reporte = (f: FuenteHistorial, sel: Partial<typeof DOC> & { disposiciones?: string[]; versionesElegidas?: Record<string, string> } = {}) =>
  construirReporteOperacion(f, { ...DOC, ...sel }, AHORA)!

function historialCompleto(a: Almacen | null = null) {
  const r = crearRepositorioHistorial(a, reloj)
  const p = guardar(r, snap(primera))
  const s = guardar(r, snap(segunda))
  return { r, p, s }
}

describe('T15–T17 · consolidado Banamex 120 junio 2026 (desde versiones guardadas)', () => {
  it('Estado 489,811.71 · Banco 489,809.93 · Diferencia +1.78 · capital 434,750.78; cobertura completa en universo conocido', () => {
    const { r } = historialCompleto()
    const m = reporte(r)
    expect(m.filas.map((f) => [f.etiquetaDisposicion, f.importeEstado, f.importeBanco, f.diferencia])).toEqual([
      ['120_Primera', '482095.74', '482093.96', '1.78'],
      ['120_Segunda', '7715.97', '7715.97', '0.00'],
    ])
    expect(m.consolidado).toMatchObject({
      interesesEstado: { suma: '489811.71', filas: 2, de: 2 },
      interesesBanco: { suma: '489809.93', filas: 2 },
      diferencia: { suma: '1.78', filas: 2 },
      capitalBanco: { suma: '434750.78', filas: 2 },
      alcance: 'completo',
    })
    expect(m.cobertura).toMatchObject({ casosIdentificados: 2, casosComparables: 2, coberturaDeterminable: true, porcentajeCobertura: '2 de 2 (100 %)' })
    expect(m.exportabilidad.nivel).toBe('completa')
    expect(m.estadoValidacion).toMatch(/BORRADOR \/ NO OFICIAL/)
  })

  it('T11–T13 · signos: positiva, cero y negativa', () => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera, '482096.00'))
    guardar(r, snap(segunda))
    const m = reporte(r)
    expect(m.filas.map((f) => [f.diferencia, f.signo])).toEqual([
      ['-0.26', 'negativa'],
      ['0.00', 'cero'],
    ])
  })

  it('T14 · capital del banco separado; capital Estado independiente siempre null', () => {
    const { r } = historialCompleto()
    expect(reporte(r).filas.every((f) => f.capitalEstadoIndependiente === null && f.capitalBanco !== null)).toBe(true)
  })
})

describe('T01–T09 · universo, periodo, versiones e identidad', () => {
  it('T01/T08 · documental no incorpora la operación de bx-120 ni datos demo', () => {
    const { r } = historialCompleto()
    const m = reporte(r)
    expect(m.filas.every((f) => f.naturaleza === 'documental' && f.creditoId === null)).toBe(true)
    const op = construirReporteOperacion(r, { naturaleza: 'operacion', sujetoId: 'bx-120', periodo: '2026-06' }, AHORA)!
    expect(op.filas.every((f) => f.versionId === null && f.importeEstado === null)).toBe(true)
    expect(op.filas.map((f) => f.disposicionId)).toEqual(disposicionesOperativas(creditoPorId('bx-120')!).filas.map((f) => f.clave))
  })

  it('T02/T20 · otro periodo: sin registros del mes; no suma meses distintos', () => {
    const { r } = historialCompleto()
    const julio = reporte(r, { periodo: '2026-07' })
    expect(julio.filas.every((f) => f.estadoElegibilidad === 'no-disponible')).toBe(true)
    expect(julio.consolidado).toBeNull()
    expect(julio.exportabilidad.nivel).toBe('restringida')
  })

  it('T03/T04 · v1 y v2: usa v2 (última verificable) y no suma ambas', () => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera, '482093.96'))
    const v2 = guardar(r, snap(primera, '482094.00'), 'Aviso corregido.')
    guardar(r, snap(segunda))
    const m = reporte(r)
    const f = m.filas[0]
    expect([f.versionId, f.numeroVersion, f.esUltimaVerificable, f.importeEstado, f.importeBanco, f.diferencia]).toEqual([v2.id, 2, true, '482095.74', '482094.00', '1.74'])
    expect(m.consolidado!.interesesEstado.suma).toBe('489811.71')
    expect(m.consolidado!.diferencia.suma).toBe('1.74')
  })

  it('versión anterior elegida expresamente: marcada, sin sustituir la política y advertida', () => {
    const r = crearRepositorioHistorial(null, reloj)
    const v1 = guardar(r, snap(primera, '482093.96'))
    guardar(r, snap(primera, '482094.00'), 'Aviso corregido.')
    guardar(r, snap(segunda))
    const m = reporte(r, { versionesElegidas: { [v1.casoId]: v1.id } })
    expect(m.filas[0]).toMatchObject({ versionId: v1.id, seleccionManual: true, esUltimaVerificable: false, diferencia: '1.78' })
    expect(m.advertencias.join(' ')).toMatch(/elegidas expresamente/)
    expect(m.exportabilidad.nivel).toBe('parcial')
  })

  it('T05/T06/T07 · v2 dañada y evento inválido: caso bloqueado, sin cifras, sin declarar última versión', () => {
    const a = almacen()
    const r = crearRepositorioHistorial(a, reloj)
    guardar(r, snap(primera, '482093.96'))
    guardar(r, snap(primera, '482094.00'), 'Aviso corregido.')
    guardar(r, snap(segunda))
    const d = a.datos()
    d.versiones[1].snapshot.comparacion.diferencia = '9.99'
    d.eventos[1].tipoObservacion = 'observacion-general'
    a.poner(d)
    const m = reporte(crearRepositorioHistorial(a, reloj))
    const f = m.filas[0]
    expect(f).toMatchObject({ estadoElegibilidad: 'bloqueado-integridad', versionId: null, importeEstado: null, esUltimaVerificable: null })
    expect(f.bloqueos[0]).toBe('Historial incompleto: no es posible determinar con certeza la versión final de este caso.')
    expect(f.versionesVerificables.map((v) => v.numero)).toEqual([1])
    expect(m.consolidado).toMatchObject({ alcance: 'parcial', interesesEstado: { suma: '7715.97', filas: 1, de: 2 } })
    expect(m.historial.problemas).toBeGreaterThan(0)
    expect(m.exportabilidad.nivel).toBe('parcial')
  })

  it('T09/T10 · operación bloqueada: sin valores demo como sustituto; banco inválido nunca entra (no se guarda)', () => {
    const credito = creditoPorId('bx-120')!
    const f = disposicionesOperativas(credito).filas[0]
    const ev = evaluarOperacion(insumosDisposicion(credito, '2026-06', f), { interesesBanco: '100.005' })
    const s = construirSnapshot({ contexto: ev.contexto, resultado: ev.resultado, bancoIntereses: ev.interesesBanco, bancoCapital: null })
    const r = crearRepositorioHistorial(null, reloj)
    expect(r.guardarVersion(s).estado).toBe('rechazada')
    const m = construirReporteOperacion(r, { naturaleza: 'operacion', sujetoId: 'bx-120', periodo: '2026-06' }, AHORA)!
    expect(m.filas.every((x) => x.importeEstado === null && x.importeBanco === null)).toBe(true)
    expect(m.cobertura).toMatchObject({ coberturaDeterminable: false, porcentajeCobertura: null })
    expect(m.advertencias.join(' ')).toMatch(/demostración/)
  })
})

describe('T18–T22 · cobertura y alcance', () => {
  it('T18 · cobertura parcial: Primera comparable, Segunda calculada sin banco', () => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera))
    guardar(r, snap(segunda, null))
    const m = reporte(r)
    expect(m.filas[1]).toMatchObject({ estadoElegibilidad: 'elegible-parcial', importeEstado: '7715.97', importeBanco: null, diferencia: null })
    expect(m.consolidado).toMatchObject({
      alcance: 'parcial',
      interesesEstado: { suma: '489811.71', filas: 2 },
      interesesBanco: { suma: '482093.96', filas: 1, de: 2 },
      diferencia: { suma: '1.78', filas: 1 },
    })
    expect(m.cobertura.porcentajeCobertura).toBe('1 de 2 (50 %)')
    expect(m.pendientes.join(' ')).toMatch(/120_Segunda: comparación con el banco no disponible/)
  })

  it('selección parcial de disposiciones: consolidado parcial, nunca "completo"', () => {
    const { r } = historialCompleto()
    const m = reporte(r, { disposiciones: ['120_Primera'] })
    expect(m.filas).toHaveLength(1)
    expect(m.consolidado!.alcance).toBe('parcial')
  })

  it('T19 · universo desconocido (operación): sin porcentaje ficticio', () => {
    const m = construirReporteOperacion(crearRepositorioHistorial(null, reloj), { naturaleza: 'operacion', sujetoId: 'bbva-806', periodo: '2026-06' }, AHORA)!
    expect(m.cobertura.universo.confirmado).toBe(false)
    expect(m.cobertura.porcentajeCobertura).toBeNull()
    expect(m.cobertura.observaciones[0]).toMatch(/Universo total pendiente de confirmar/)
  })

  it('T21 · el reporte no usa saldos (existencias): solo flujos de intereses y capital del banco', () => {
    const { r } = historialCompleto()
    expect(JSON.stringify(reporte(r).consolidado)).not.toMatch(/saldo/i)
  })

  it('T22 · advertencias explícitas por naturaleza', () => {
    const { r } = historialCompleto()
    expect(reporte(r).advertencias).toEqual(expect.arrayContaining(['BORRADOR / NO OFICIAL', 'No validado por SAFIN.', 'Sin integración contable institucional.']))
    expect(reporte(r).advertencias.join(' ')).toMatch(/referencia documental/)
  })

  it('historial con versiones no atribuibles: exportación restringida, sin consolidado', () => {
    const a = almacen()
    historialCompleto(a)
    const d = a.datos()
    d.versiones.push({ basura: true })
    a.poner(d)
    const m = reporte(crearRepositorioHistorial(a, reloj))
    expect(m.consolidado).toBeNull()
    expect(m.exportabilidad).toMatchObject({ nivel: 'restringida' })
  })

  it('construir el reporte no escribe en el historial', () => {
    const a = almacen()
    historialCompleto(a)
    const antes = JSON.stringify(a.datos())
    reporte(crearRepositorioHistorial(a, reloj))
    expect(JSON.stringify(a.datos())).toBe(antes)
  })
})

describe('T29–T32 · conciliación institucional y catálogo', () => {
  it('T29 · la matriz no declara conciliación con maestro, contabilidad ni SIACAM', () => {
    expect(MATRIZ_CONCILIACION.some((x) => x.estado === 'confirmada-en-fuente')).toBe(false)
    expect(MATRIZ_CONCILIACION.some((x) => x.nivel === 'validado-con-usuario')).toBe(false)
    const intereses = MATRIZ_CONCILIACION.find((x) => x.concepto === 'Intereses calculados por el Estado')!
    expect(intereses.formato02).toMatch(/NO equivalente/)
    expect(JSON.stringify(MATRIZ_CONCILIACION)).not.toMatch(/SIACAM.*(conciliad|integrad)/i)
    const { r } = historialCompleto()
    expect(reporte(r).conciliacionInstitucional.contabilidad).toMatch(/pendiente de integración y validación/)
  })

  it('T30/T31/T32 · F01 sigue preliminar; LDF F2 no implementado y distinto del F02; el técnico no es formato oficial', () => {
    const c = (id: string) => CATALOGO_REPORTES.find((x) => x.id === id)!
    expect(c('formato-01').estructura).toBe('preliminar')
    expect(c('ldf-f2').estructura).toBe('no-implementado')
    expect(c('formato-02').estructura).toBe('fiel-a-fuente')
    expect(c('operacion-mensual')).toMatchObject({ tipo: 'tecnico', estructura: 'propio', documentoFuente: null })
  })
})

describe('T23/T25–T27 · Excel desde el mismo modelo', () => {
  async function libro(m: ReturnType<typeof reporte>) {
    const wb = await construirLibroOperacionMensual(metadatosReporte(m), m, MATRIZ_CONCILIACION)
    const otro = new ExcelJS.Workbook()
    await otro.xlsx.load(await wb.xlsx.writeBuffer())
    return otro
  }
  const filaCon = (ws: ExcelJS.Worksheet, texto: string) => {
    let n = 0
    ws.eachRow((r, i) => {
      if (!n && r.getCell(1).value === texto) n = i
    })
    return ws.getRow(n)
  }

  it('T23/T27 · resumen y detalle iguales al modelo, al centavo y con signo', async () => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera, '482096.00'))
    guardar(r, snap(segunda))
    const m = reporte(r)
    const wb = await libro(m)
    const res = wb.getWorksheet('Resumen')!
    expect(filaCon(res, 'Intereses Estado · todas las calculadas').getCell(2).value).toBe(Number(m.consolidado!.interesesEstado.suma))
    expect(filaCon(res, 'Diferencia Estado − Banco · disposiciones comparables').getCell(2).value).toBe(-0.26)
    expect(filaCon(res, 'Intereses Estado · todas las calculadas').getCell(2).numFmt).toBe('#,##0.00')
    const det = wb.getWorksheet('Detalle por disposición')!
    const p = filaCon(det, '120_Primera')
    expect([p.getCell(8).value, p.getCell(9).value, p.getCell(10).value]).toEqual([482095.74, 482096, -0.26])
    expect(p.getCell(3).value).toBe(m.filas[0].versionId)
    expect(wb.getWorksheet('Portada')!.getRow(4).getCell(1).value).toBe('BORRADOR / NO OFICIAL')
  })

  it('T25 · faltantes como "No disponible", nunca cero', async () => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera))
    guardar(r, snap(segunda, null))
    const det = (await libro(reporte(r))).getWorksheet('Detalle por disposición')!
    const s = filaCon(det, '120_Segunda')
    expect([s.getCell(9).value, s.getCell(10).value, s.getCell(12).value]).toEqual(['No disponible', 'No disponible', 'Sin regla contractual (no disponible)'])
  })

  it('T26 · texto que parece fórmula se escribe como texto escapado, sin fórmula', async () => {
    expect(textoSeguro('=HYPERLINK("x")')).toBe(`'=HYPERLINK("x")`)
    expect(textoSeguro('+1')).toBe("'+1")
    expect(textoSeguro('Normal')).toBe('Normal')
    const r = crearRepositorioHistorial(null, reloj)
    const v = guardar(r, snap(primera))
    r.registrarEvidencia({ casoId: v.casoId, versionId: v.id, evidencia: { tipo: 'referencia-documental', descripcion: '=CMD|calc', nombre: null, tipoArchivo: null, tamanoKb: null, estado: 'referencia' } })
    const wb = await libro(reporte(r))
    const tr = wb.getWorksheet('Fuentes y trazabilidad')!
    let encontrada = false
    tr.eachRow((row) =>
      row.eachCell((c) => {
        if (typeof c.value === 'object' && c.value && 'formula' in c.value) throw new Error('fórmula inesperada')
        if (typeof c.value === 'string' && c.value.includes('=CMD|calc')) encontrada = !c.value.startsWith('=')
      }),
    )
    expect(encontrada).toBe(true)
  })

  it('T28 · fallo de exportación: el constructor rechaza y no se afirma éxito', async () => {
    const m = reporte(historialCompleto().r)
    await expect(construirLibroOperacionMensual(metadatosReporte(m), { ...m, filas: null as never }, MATRIZ_CONCILIACION)).rejects.toThrow()
  })
})

describe('IT06 · IT05-AUD-01 · base comparable homogénea', () => {
  const invariante = (m: ReturnType<typeof reporte>) => {
    const c = m.consolidado!
    // Estado comparable, Banco y Diferencia usan exactamente las mismas filas.
    expect(c.interesesEstadoComparables.filas).toBe(c.interesesBanco.filas)
    expect(c.diferencia.filas).toBe(c.interesesBanco.filas)
    const comparables = m.filas.filter((f) => f.estadoElegibilidad === 'elegible-tecnico')
    expect(comparables.length).toBe(c.interesesBanco.filas)
    if (c.interesesBanco.suma !== null) {
      const cent = (x: string) => BigInt(x.replace('.', ''))
      expect(cent(c.interesesEstadoComparables.suma!) - cent(c.interesesBanco.suma)).toBe(cent(c.diferencia.suma!))
    }
  }

  it('todas comparables (Banamex 120 completo): Estado total = Estado comparable = 489,811.71', () => {
    const m = reporte(historialCompleto().r)
    expect(m.consolidado).toMatchObject({ interesesEstado: { suma: '489811.71' }, interesesEstadoComparables: { suma: '489811.71', filas: 2 }, interesesBanco: { suma: '489809.93' }, diferencia: { suma: '1.78' } })
    invariante(m)
  })

  it('una calculada sin banco: Estado total 489,811.71 (2 de 2); comparables 482,095.74 / 482,093.96 / +1.78 (1 de 2)', () => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera))
    guardar(r, snap(segunda, null))
    const m = reporte(r)
    expect(m.consolidado).toMatchObject({
      interesesEstado: { suma: '489811.71', filas: 2, de: 2 },
      interesesEstadoComparables: { suma: '482095.74', filas: 1, de: 2 },
      interesesBanco: { suma: '482093.96', filas: 1, de: 2 },
      diferencia: { suma: '1.78', filas: 1, de: 2 },
      alcance: 'parcial',
    })
    invariante(m)
  })

  it.each([
    ['negativa', '482096.00', '-0.26'],
    ['cero', '482095.74', '0.00'],
  ])('diferencia %s con base homogénea', (_, banco, diferencia) => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera, banco))
    guardar(r, snap(segunda, null))
    const m = reporte(r)
    expect(m.consolidado!.diferencia.suma).toBe(diferencia)
    invariante(m)
  })

  it('ninguna comparable: Estado total sí, base comparable vacía (null, no cero)', () => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera, null))
    guardar(r, snap(segunda, null))
    const c = reporte(r).consolidado!
    expect(c.interesesEstado.suma).toBe('489811.71')
    expect([c.interesesEstadoComparables.suma, c.interesesBanco.suma, c.diferencia.suma]).toEqual([null, null, null])
  })

  it('banco inválido y cálculo bloqueado no entran a ninguna base (no se guardan)', () => {
    const r = crearRepositorioHistorial(null, reloj)
    expect(r.guardarVersion(snap(primera, '100.005')).estado).toBe('rechazada')
    guardar(r, snap(segunda))
    const m = reporte(r)
    expect(m.consolidado).toMatchObject({ interesesEstado: { filas: 1 }, interesesEstadoComparables: { suma: '7715.97', filas: 1 } })
    invariante(m)
  })

  it('selección parcial e historial inconsistente conservan la invariante', () => {
    const a = almacen()
    const { r } = historialCompleto(a)
    invariante(reporte(r, { disposiciones: ['120_Segunda'] }))
    const d = a.datos()
    d.versiones[0].snapshot.comparacion.diferencia = '9.99'
    a.poner(d)
    const m = reporte(crearRepositorioHistorial(a, reloj))
    expect(m.consolidado!.interesesEstadoComparables).toMatchObject({ suma: '7715.97', filas: 1 })
    invariante(m)
  })

  it('Excel: la base comparable aparece con su cobertura', async () => {
    const r = crearRepositorioHistorial(null, reloj)
    guardar(r, snap(primera))
    guardar(r, snap(segunda, null))
    const m = reporte(r)
    const wb = await construirLibroOperacionMensual(metadatosReporte(m), m, MATRIZ_CONCILIACION)
    const otro = new ExcelJS.Workbook()
    await otro.xlsx.load(await wb.xlsx.writeBuffer())
    const filas: unknown[][] = []
    otro.getWorksheet('Resumen')!.eachRow((row) => filas.push([row.getCell(1).value, row.getCell(2).value, row.getCell(3).value]))
    expect(filas).toEqual(expect.arrayContaining([
      ['Intereses Estado · todas las calculadas', 489811.71, '2 de 2 disposiciones'],
      ['Intereses Estado · disposiciones comparables', 482095.74, '1 de 2 disposiciones'],
      ['Intereses Banco · disposiciones comparables', 482093.96, '1 de 2 disposiciones'],
      ['Diferencia Estado − Banco · disposiciones comparables', 1.78, '1 de 2 disposiciones'],
    ]))
  })
})

