import { describe, expect, it } from 'vitest'
import ExcelJS from 'exceljs'
import type { Workbook } from 'exceljs'
import { construirLibroEjecutivo, construirLibroFormato01, construirLibroFormato02, filaExcelF02, type MetadatosReporte } from './excel'
import { BLOQUES_DISPONIBLES, construirBloque } from '@/data/reportes/bloques'
import { generarFormato02Institucional } from '@/data/reportes/formato02'
import { generarFormato01Institucional } from '@/data/reportes/formato01'
import { periodoMes, periodoTrimestre } from './periodos'

const META: MetadatosReporte = {
  titulo: 'Prueba',
  periodo: 'Segundo trimestre 2026',
  corte: 'junio de 2026',
  generado: '21 de octubre de 2026',
  fuente: 'Prototipo',
  estado: 'BORRADOR · No validado por SAFIN',
  advertencias: ['Datos de demostración'],
}

/** Escribe y vuelve a leer el libro, como lo haría quien abre el archivo descargado. */
async function releer(wb: Workbook): Promise<Workbook> {
  const otro = new ExcelJS.Workbook()
  await otro.xlsx.load(await wb.xlsx.writeBuffer())
  return otro
}

/** Valor visible de una celda: el resultado si es fórmula (exceljs no guarda resultados en 0: se recalculan al abrir). */
function valor(v: unknown): unknown {
  if (v === null || typeof v !== 'object' || !('formula' in (v as object))) return v
  return (v as { result?: unknown }).result ?? 0
}

function formulaDe(v: unknown): string | null {
  return v !== null && typeof v === 'object' && 'formula' in (v as object) ? (v as { formula: string }).formula : null
}

function valoresFila(ws: ExcelJS.Worksheet, n: number) {
  return (ws.getRow(n).values as unknown[]).slice(1).map(valor)
}

function buscarFila(ws: ExcelJS.Worksheet, col: number, texto: string): number {
  let encontrada = -1
  ws.eachRow((r, n) => {
    if (encontrada < 0 && r.getCell(col).value === texto) encontrada = n
  })
  return encontrada
}

describe('Excel = modelo', () => {
  it('reporte ejecutivo: portada BORRADOR y una hoja por bloque con números iguales al modelo', async () => {
    const periodo = periodoTrimestre(2026, 2)
    const bloques = BLOQUES_DISPONIBLES.map((b) => construirBloque(b.id, periodo)!).filter(Boolean)
    const wb = await releer(await construirLibroEjecutivo(META, bloques))
    const portada = wb.getWorksheet('Portada')!
    expect(portada.getCell('A1').value).toBe('GOBIERNO DEL ESTADO DE CAMPECHE')
    expect(portada.getCell('A4').value).toBe('BORRADOR / NO OFICIAL')
    expect(wb.worksheets).toHaveLength(bloques.length + 1)
    bloques.forEach((b, i) => {
      const ws = wb.worksheets[i + 1]
      const inicio = buscarFila(ws, 1, b.tabla.columnas[0].header) + 1
      b.tabla.filas.forEach((f, j) => {
        expect(valoresFila(ws, inicio + j)).toEqual(f.celdas.map((c) => (c === null ? 'Sin dato' : c)))
      })
      // las cifras son números, no texto
      const col = b.tabla.columnas.findIndex((c) => c.tipo !== 'texto') + 1
      expect(typeof ws.getRow(inicio).getCell(col).value).toBe('number')
      // el total: mismo resultado que el modelo
      if (b.tabla.total) expect(valoresFila(ws, inicio + b.tabla.filas.length)).toEqual(b.tabla.total.map((c) => (c === null ? 'Sin dato' : c)))
    })
  })

  it('Formato 02: cada crédito y el consolidado coinciden con el modelo', async () => {
    const f = generarFormato02Institucional(periodoTrimestre(2026, 2))!
    const ws = (await releer(await construirLibroFormato02(META, f))).getWorksheet('Formato 02')!
    for (const s of f.secciones)
      for (const sub of s.subsecciones)
        for (const fila of sub.filas) {
          const n = buscarFila(ws, 3, fila.credito)
          expect(n).toBeGreaterThan(0)
          expect(valoresFila(ws, n)).toEqual(filaExcelF02(fila).map((c) => (c === null ? 'Sin dato' : c)))
        }
    const c = buscarFila(ws, 1, 'CONSOLIDADO')
    expect(valor(ws.getRow(c).getCell(11).value)).toBe(f.consolidado.saldoAlCorte)
    expect(valor(ws.getRow(c).getCell(7).value)).toBe(f.consolidado.desendeudamiento)
    // sin columna de servicio de la deuda
    let encabezados = ''
    ws.eachRow((r) => (encabezados += JSON.stringify(r.values)))
    expect(encabezados).not.toMatch(/[Ss]ervicio de la deuda"/)
  })

  it('Formato 01: totales iguales al modelo', async () => {
    const f = generarFormato01Institucional(periodoMes('2026-08'))!
    const ws = (await releer(await construirLibroFormato01(META, f))).getWorksheet('Formato 01')!
    const n = buscarFila(ws, 1, 'Total')
    expect(valor(ws.getRow(n).getCell(5).value)).toBe(f.saldoTotal)
    expect(valor(ws.getRow(n).getCell(6).value)).toBe(f.capitalTotal)
    expect(formulaDe(ws.getRow(n).getCell(5).value)).toMatch(/^SUM\(E\d+:E\d+\)$/)
  })
})

describe('Excel con imagen de gráfica', () => {
  it('inserta la imagen bajo la tabla del bloque y conserva las cifras', async () => {
    const png1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const bloque = construirBloque('composicion-acreedor|dona', periodoMes('2026-08'))!
    const wb = await construirLibroEjecutivo(META, [bloque], [{ dataUrl: png1x1, ancho: 600, alto: 300 }])
    const ws = wb.worksheets[1]
    expect(ws.getImages()).toHaveLength(1)
    const releido = (await releer(wb)).worksheets[1]
    const fila = buscarFila(releido, 1, 'Banobras')
    expect(typeof releido.getRow(fila).getCell(3).value).toBe('number')
  })
})

describe('Excel verificable: fórmulas', () => {
  it('bloque: el total es SUM de las filas principales (sin sumar créditos nivel 1)', async () => {
    const b = construirBloque('composicion-acreedor', periodoMes('2026-08'))!
    const ws = (await releer(await construirLibroEjecutivo(META, [b]))).worksheets[1]
    const n = buscarFila(ws, 1, 'Total')
    const f = formulaDe(ws.getRow(n).getCell(3).value)!
    expect(f).toMatch(/^SUM\(/)
    // 6 acreedores referenciados, ningún crédito
    expect(f.split(',').length).toBe(6)
    expect(valor(ws.getRow(n).getCell(3).value)).toBe(b.tabla.total![2])
  })

  it('Formato 02: conciliación por crédito, totales de sección, consolidado y diferencia son fórmulas', async () => {
    const f = generarFormato02Institucional(periodoTrimestre(2026, 2))!
    const ws = (await releer(await construirLibroFormato02(META, f))).getWorksheet('Formato 02')!
    const bbva = buscarFila(ws, 3, 'BBVA 806')
    expect(formulaDe(ws.getRow(bbva).getCell(13).value)).toBe(`K${bbva}-(E${bbva}+F${bbva}-G${bbva})`)
    const total = buscarFila(ws, 1, 'TOTAL DEUDA DIRECTA · BANCA COMERCIAL')
    expect(formulaDe(ws.getRow(total).getCell(11).value)).toMatch(/^SUM\(K\d+:K\d+\)$/)
    const c = buscarFila(ws, 1, 'CONSOLIDADO')
    // consolidado = banca comercial + banca de desarrollo (sin bonos cupón cero)
    expect(formulaDe(ws.getRow(c).getCell(11).value)!.split(',')).toHaveLength(2)
    const dif = buscarFila(ws, 1, 'Diferencia')
    expect(formulaDe(ws.getRow(dif).getCell(2).value)).toMatch(/^B\d+-B\d+$/)
    expect(valor(ws.getRow(dif).getCell(2).value)).toBe(f.conciliacion.diferencia)
  })

  it('portada: espacios de logotipo pendientes, notas metodológicas y firmantes sin firma', async () => {
    const wb = await releer(
      await construirLibroEjecutivo({ ...META, notasMetodologicas: ['Saldos al cierre.'], firmantes: [{ cargo: 'Tesorero(a)', nombre: 'Nombre pendiente de autorización' }] }, []),
    )
    let texto = ''
    wb.getWorksheet('Portada')!.eachRow((r) => (texto += JSON.stringify(r.values)))
    expect(texto).toMatch(/Logotipo del Gobierno del Estado: pendiente de autorización/)
    expect(texto).toMatch(/Notas metodológicas/)
    expect(texto).toMatch(/Tesorero\(a\).*Firma pendiente de autorización/)
  })
})
