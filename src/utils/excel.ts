/**
 * Libros de Excel de los reportes. Las celdas de importes son números reales con
 * formato de miles; se construyen desde el mismo modelo que la vista previa.
 * exceljs se carga bajo demanda para no inflar el paquete inicial.
 */
import type { Workbook, Worksheet } from 'exceljs'
import type { BloqueReporte, Celda, TipoCelda } from '@/data/reportes/bloques'
import type { Formato02, FilaCreditoF02, TotalesF02 } from '@/data/reportes/formato02'
import type { Formato01 } from '@/data/reportes/formato01'

/** Imagen de una gráfica (PNG en data URL) para insertarla bajo su tabla. */
export interface ImagenGrafica {
  dataUrl: string
  ancho: number
  alto: number
}

const ANCHO_MAX_IMAGEN = 900

export interface MetadatosReporte {
  titulo: string
  periodo: string
  corte: string
  generado: string
  fuente: string
  estado: string
  advertencias: string[]
}

const FORMATO_MONEDA = '#,##0.00'
const FORMATO_PORCENTAJE = '0.0" %"'
const GRIS = 'FFEFEEEB'

async function nuevoLibro(meta: MetadatosReporte): Promise<Workbook> {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Prototipo Deuda Pública (demostración)'
  wb.title = meta.titulo
  agregarPortada(wb, meta)
  return wb
}

function nombreHoja(wb: Workbook, base: string): string {
  const limpio = base.replace(/[[\]:*?/\\]/g, ' ').slice(0, 28).trim()
  let nombre = limpio
  let i = 2
  while (wb.getWorksheet(nombre)) nombre = `${limpio.slice(0, 26)} ${i++}`
  return nombre
}

function agregarPortada(wb: Workbook, meta: MetadatosReporte) {
  const ws = wb.addWorksheet('Portada')
  ws.columns = [{ width: 26 }, { width: 90 }]
  ws.addRow(['BORRADOR · NO OFICIAL']).font = { bold: true, size: 14, color: { argb: 'FF9F2241' } }
  ws.addRow([meta.titulo]).font = { bold: true, size: 12 }
  ws.addRow([])
  const filas: [string, string][] = [
    ['Periodo', meta.periodo],
    ['Corte de saldos', meta.corte],
    ['Fecha de generación', meta.generado],
    ['Fuente', meta.fuente],
    ['Estado de validación', meta.estado],
  ]
  filas.forEach(([k, v]) => {
    const r = ws.addRow([k, v])
    r.getCell(1).font = { bold: true }
  })
  ws.addRow([])
  ws.addRow(['Advertencias']).font = { bold: true }
  meta.advertencias.forEach((a) => ws.addRow(['', a]))
}

function formatoCelda(tipo: TipoCelda): string | undefined {
  return tipo === 'moneda' ? FORMATO_MONEDA : tipo === 'porcentaje' ? FORMATO_PORCENTAJE : tipo === 'decimal' ? '0.00' : tipo === 'tasa' ? '0.00" %"' : undefined
}

function escribirFila(ws: Worksheet, valores: Celda[], tipos: TipoCelda[], negrita = false) {
  const r = ws.addRow(valores.map((v) => (v === null ? 'Sin dato' : v)))
  tipos.forEach((t, i) => {
    const c = r.getCell(i + 1)
    const fmt = formatoCelda(t)
    if (fmt && typeof c.value === 'number') c.numFmt = fmt
  })
  if (negrita) r.font = { bold: true }
  return r
}

export function agregarHojaBloque(wb: Workbook, bloque: BloqueReporte, imagen?: ImagenGrafica | null) {
  const ws = wb.addWorksheet(nombreHoja(wb, bloque.titulo))
  const tipos = bloque.tabla.columnas.map((c) => c.tipo)
  ws.columns = bloque.tabla.columnas.map((c) => ({ width: c.tipo === 'texto' ? 34 : 20 }))
  ws.addRow([bloque.titulo]).font = { bold: true, size: 12 }
  ws.addRow([bloque.subtitulo])
  ws.addRow([`Periodo: ${bloque.etiquetaPeriodo}`])
  ws.addRow(['BORRADOR · Datos de demostración, no oficiales'])
  ws.addRow([])
  const h = ws.addRow(bloque.tabla.columnas.map((c) => c.header))
  h.font = { bold: true }
  h.eachCell((c) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } }))
  bloque.tabla.filas.forEach((f) => {
    const r = escribirFila(ws, f.celdas, tipos)
    if (f.nivel === 1) r.getCell(1).alignment = { indent: 2 }
  })
  if (bloque.tabla.total) escribirFila(ws, bloque.tabla.total, tipos, true)
  if (bloque.notas.length) {
    ws.addRow([])
    bloque.notas.forEach((n) => ws.addRow([n]))
  }
  if (imagen) {
    ws.addRow([])
    ws.addRow(['Gráfica (imagen de la vista previa; las cifras están en la tabla)']).font = { italic: true }
    const escala = Math.min(1, ANCHO_MAX_IMAGEN / imagen.ancho)
    const id = wb.addImage({ base64: imagen.dataUrl, extension: 'png' })
    ws.addImage(id, { tl: { col: 0, row: ws.rowCount }, ext: { width: imagen.ancho * escala, height: imagen.alto * escala } })
  }
}

export async function construirLibroEjecutivo(
  meta: MetadatosReporte,
  bloques: BloqueReporte[],
  /** Imágenes de las gráficas, alineadas con `bloques` (null si el bloque va sin gráfica). */
  imagenes: (ImagenGrafica | null)[] = [],
): Promise<Workbook> {
  const wb = await nuevoLibro(meta)
  bloques.forEach((b, i) => agregarHojaBloque(wb, b, imagenes[i]))
  return wb
}

export const COLUMNAS_F02 = [
  'Deudor',
  'Acreedor',
  'No. de crédito',
  'Clave RPU',
  'Monto al 31 dic anterior',
  'Endeudamiento',
  'Desendeudamiento',
  'Descuentos',
  'Revaluaciones',
  'Intereses pagados',
  'Saldo al corte',
  'Fecha de vencimiento',
  'Dif. conciliación',
]
const TIPOS_F02: TipoCelda[] = ['texto', 'texto', 'texto', 'texto', 'moneda', 'moneda', 'moneda', 'moneda', 'moneda', 'moneda', 'moneda', 'texto', 'moneda']

export function filaExcelF02(f: FilaCreditoF02): Celda[] {
  return [
    f.deudor,
    f.acreedor,
    f.credito,
    f.claveRpu,
    f.montoAnterior,
    f.endeudamiento,
    f.desendeudamiento,
    f.descuentos,
    f.revaluaciones,
    f.interesesPagados,
    f.saldoAlCorte,
    f.vencimiento,
    f.diferenciaConciliacion,
  ]
}

function totalExcelF02(etiqueta: string, t: TotalesF02): Celda[] {
  return [etiqueta, '', '', '', t.montoAnterior, t.endeudamiento, t.desendeudamiento, null, null, t.interesesPagados, t.saldoAlCorte, '', '']
}

export async function construirLibroFormato02(meta: MetadatosReporte, f: Formato02): Promise<Workbook> {
  const wb = await nuevoLibro(meta)
  const ws = wb.addWorksheet('Formato 02')
  ws.columns = COLUMNAS_F02.map((_, i) => ({ width: i < 4 ? 26 : 18 }))
  ;[
    'PODER EJECUTIVO DEL ESTADO DE CAMPECHE',
    'SECRETARÍA DE ADMINISTRACIÓN Y FINANZAS',
    'TESORERÍA',
    'ESTADO DE LA DEUDA PÚBLICA A CARGO DEL PODER EJECUTIVO DEL ESTADO DE CAMPECHE',
    'EN PERIODO DE AMORTIZACIÓN · (EN PESOS)',
  ].forEach((t) => (ws.addRow([t]).font = { bold: true }))
  ws.addRow([`${meta.periodo} · corte ${meta.corte} · BORRADOR · NO OFICIAL · datos de demostración`]).font = {
    color: { argb: 'FF9F2241' },
  }
  ws.addRow([])
  const h = ws.addRow(COLUMNAS_F02)
  h.font = { bold: true }
  h.eachCell((c) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } }))
  escribirFila(ws, totalExcelF02('CONSOLIDADO', f.consolidado), TIPOS_F02, true)
  for (const s of f.secciones) {
    ws.addRow([])
    ws.addRow([s.titulo.toUpperCase()]).font = { bold: true }
    for (const sub of s.subsecciones) {
      ws.addRow(['', sub.titulo.toUpperCase()]).font = { italic: true }
      if (sub.filas.length === 0 && sub.sinFilas) ws.addRow(['', '', sub.sinFilas])
      sub.filas.forEach((fila) => escribirFila(ws, filaExcelF02(fila), TIPOS_F02))
    }
    escribirFila(ws, totalExcelF02(`TOTAL ${s.titulo.toUpperCase()}`, s.total), TIPOS_F02, true)
    if (s.nota) ws.addRow([s.nota])
  }
  for (const s of [...f.sinInformacion, f.municipal]) {
    ws.addRow([])
    ws.addRow([s.titulo.toUpperCase()]).font = { bold: true }
    ws.addRow(['', s.nota])
  }
  if (f.municipal.consolidado) {
    // Columnas del formato: desendeudamiento = amortizaciones del trimestre; saldo al corte = cierre del trimestre.
    for (const m of f.municipal.consolidado.filas) {
      escribirFila(
        ws,
        ['Municipio (captura simulada)', '', m.municipio, '', null, m.disposiciones, m.amortizaciones, null, null, m.intereses, m.saldoFinal, '', ''],
        TIPOS_F02,
      )
    }
  }
  ws.addRow([])
  ws.addRow(['CONCILIACIÓN']).font = { bold: true }
  escribirFila(ws, ['Saldo total en la plataforma', f.conciliacion.saldoPlataforma], ['texto', 'moneda'])
  escribirFila(ws, ['Saldo consolidado del formato', f.conciliacion.saldoFormato], ['texto', 'moneda'])
  escribirFila(ws, ['Diferencia', f.conciliacion.diferencia], ['texto', 'moneda'])
  ws.addRow([f.conciliacion.explicacion])
  ws.addRow([])
  f.notas.forEach((n) => ws.addRow([n]))
  return wb
}

export async function construirLibroFormato01(meta: MetadatosReporte, f: Formato01): Promise<Workbook> {
  const wb = await nuevoLibro(meta)
  const ws = wb.addWorksheet('Formato 01')
  const tipos: TipoCelda[] = ['texto', 'texto', 'texto', 'moneda', 'moneda', 'moneda']
  ws.columns = tipos.map((t) => ({ width: t === 'texto' ? 28 : 20 }))
  ws.addRow(['REGISTRO DE DEUDA · FORMATO 01']).font = { bold: true }
  ws.addRow([`${meta.periodo} · corte ${meta.corte} · BORRADOR · NO OFICIAL · datos de demostración`])
  ws.addRow([])
  ws.addRow(['Crédito', 'Acreedor', 'Tipo de banca', 'Monto contratado', 'Saldo al corte', 'Capital pagado en el periodo']).font = { bold: true }
  f.filas.forEach((r) => escribirFila(ws, [r.nombre, r.acreedor, r.categoria, r.montoContratado, r.saldoAlCorte, r.capitalPagadoPeriodo], tipos))
  escribirFila(ws, ['Total', '', '', f.filas.reduce((t, r) => t + r.montoContratado, 0), f.saldoTotal, f.capitalTotal], tipos, true)
  return wb
}

export async function descargarLibro(wb: Workbook, nombre: string): Promise<void> {
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${nombre}.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}
