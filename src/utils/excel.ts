/**
 * Libros de Excel de los reportes. Las celdas de importes son números reales con
 * formato de miles; se construyen desde el mismo modelo que la vista previa.
 * Los totales son fórmulas (SUM, conciliación) con el resultado del modelo guardado,
 * para que se puedan verificar y editar en Excel.
 * exceljs se carga bajo demanda para no inflar el paquete inicial.
 */
import type { Cell, Workbook, Worksheet } from 'exceljs'
import { ENCABEZADO_GOBIERNO, ENCABEZADO_SAFIN, ESPACIOS_LOGOTIPO, FIRMA_PENDIENTE, LEYENDA_BORRADOR } from '@/data/reportes/plantilla'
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
  /** Notas metodológicas del documento (PDF y Excel). */
  notasMetodologicas?: string[]
  /** Firmantes configurados; el nombre vacío ya viene como "pendiente de autorización". */
  firmantes?: { cargo: string; nombre: string }[]
}

const FORMATO_MONEDA = '#,##0.00'
const FORMATO_PORCENTAJE = '0.0" %"'
const GRIS = 'FFEFEEEB'

async function nuevoLibro(meta: MetadatosReporte): Promise<Workbook> {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Prototipo Deuda Pública (demostración)'
  wb.title = meta.titulo
  // Excel y LibreOffice recalculan las fórmulas al abrir (exceljs no guarda resultados en 0).
  wb.calcProperties.fullCalcOnLoad = true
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

/** Encabezado institucional de cada hoja (texto; sin logotipos). */
function encabezadoHoja(ws: Worksheet, titulo: string) {
  ws.addRow([ENCABEZADO_GOBIERNO]).font = { bold: true }
  ws.addRow([ENCABEZADO_SAFIN]).font = { bold: true }
  ws.addRow([titulo]).font = { bold: true, size: 12 }
  ws.addRow([LEYENDA_BORRADOR]).font = { bold: true, color: { argb: 'FF9F2241' } }
}

function agregarPortada(wb: Workbook, meta: MetadatosReporte) {
  const ws = wb.addWorksheet('Portada')
  ws.columns = [{ width: 30 }, { width: 90 }]
  encabezadoHoja(ws, meta.titulo)
  ws.addRow([])
  ws.addRow(['Espacios para logotipos', ESPACIOS_LOGOTIPO.map((l) => `${l}: pendiente de autorización`).join(' · ')])
  const filas: [string, string][] = [
    ['Periodo', meta.periodo],
    ['Fecha de corte', meta.corte],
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
  if (meta.notasMetodologicas?.length) {
    ws.addRow([])
    ws.addRow(['Notas metodológicas']).font = { bold: true }
    meta.notasMetodologicas.forEach((n, k) => ws.addRow([`${k + 1}.`, n]))
  }
  if (meta.firmantes?.length) {
    ws.addRow([])
    ws.addRow(['Firmantes (sujetos a autorización)']).font = { bold: true }
    meta.firmantes.forEach((f) => ws.addRow([f.cargo, `${f.nombre} · ${FIRMA_PENDIENTE}`]))
  }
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

/** Escribe una fórmula con su resultado del modelo (verificable al abrir el archivo). */
function formula(c: Cell, expresion: string, resultado: number, fmt?: string) {
  c.value = { formula: expresion, result: resultado }
  if (fmt) c.numFmt = fmt
}

/** SUM de una lista de filas en una columna; usa rango si son contiguas. */
function sumaFilas(letra: string, filas: number[]): string {
  if (filas.length === 0) return '0'
  const contiguas = filas.every((r, i) => i === 0 || r === filas[i - 1] + 1)
  return contiguas ? `SUM(${letra}${filas[0]}:${letra}${filas[filas.length - 1]})` : `SUM(${filas.map((r) => `${letra}${r}`).join(',')})`
}

export function agregarHojaBloque(wb: Workbook, bloque: BloqueReporte, imagen?: ImagenGrafica | null) {
  const ws = wb.addWorksheet(nombreHoja(wb, bloque.titulo))
  const tipos = bloque.tabla.columnas.map((c) => c.tipo)
  ws.columns = bloque.tabla.columnas.map((c) => ({ width: c.tipo === 'texto' ? 34 : 20 }))
  encabezadoHoja(ws, bloque.titulo)
  ws.addRow([bloque.subtitulo])
  ws.addRow([`Periodo: ${bloque.etiquetaPeriodo}`])
  ws.addRow([])
  const h = ws.addRow(bloque.tabla.columnas.map((c) => c.header))
  h.font = { bold: true }
  h.eachCell((c) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } }))
  const filasNivel0: number[] = []
  bloque.tabla.filas.forEach((f) => {
    const r = escribirFila(ws, f.celdas, tipos)
    if (f.nivel === 1) r.getCell(1).alignment = { indent: 2 }
    else filasNivel0.push(r.number)
  })
  if (bloque.tabla.total) {
    const r = escribirFila(ws, bloque.tabla.total, tipos, true)
    // El total es fórmula cuando coincide con la suma de las filas principales (los subtotales nivel 1 no se suman).
    bloque.tabla.total.forEach((v, j) => {
      if (typeof v !== 'number' || tipos[j] === 'texto') return
      const valores = bloque.tabla.filas.filter((f) => f.nivel !== 1).map((f) => f.celdas[j])
      if (!valores.every((x) => typeof x === 'number')) return
      const suma = (valores as number[]).reduce((a, b) => a + b, 0)
      if (Math.abs(suma - v) > 0.005) return
      formula(r.getCell(j + 1), sumaFilas(ws.getColumn(j + 1).letter, filasNivel0), v, formatoCelda(tipos[j]))
    })
  }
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
  encabezadoHoja(ws, 'ESTADO DE LA DEUDA PÚBLICA A CARGO DEL PODER EJECUTIVO DEL ESTADO DE CAMPECHE')
  ws.addRow(['EN PERIODO DE AMORTIZACIÓN · (EN PESOS)']).font = { bold: true }
  ws.addRow([`${meta.periodo} · corte ${meta.corte}`])
  ws.addRow([])
  const h = ws.addRow(COLUMNAS_F02)
  h.font = { bold: true }
  h.eachCell((c) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } }))
  // Columnas: E monto anterior, F endeudamiento, G desendeudamiento, J intereses, K saldo, M dif. conciliación.
  const SUMABLES: { col: number; clave: keyof TotalesF02 }[] = [
    { col: 5, clave: 'montoAnterior' },
    { col: 6, clave: 'endeudamiento' },
    { col: 7, clave: 'desendeudamiento' },
    { col: 10, clave: 'interesesPagados' },
    { col: 11, clave: 'saldoAlCorte' },
  ]
  const letra = (col: number) => ws.getColumn(col).letter
  const filaConsolidado = escribirFila(ws, totalExcelF02('CONSOLIDADO', f.consolidado), TIPOS_F02, true)
  const totalesSecciones: { fila: number; suma: boolean }[] = []

  for (const s of f.secciones) {
    ws.addRow([])
    ws.addRow([s.titulo.toUpperCase()]).font = { bold: true }
    const filasCredito: number[] = []
    for (const sub of s.subsecciones) {
      ws.addRow(['', sub.titulo.toUpperCase()]).font = { italic: true }
      if (sub.filas.length === 0 && sub.sinFilas) ws.addRow(['', '', sub.sinFilas])
      for (const fila of sub.filas) {
        const r = escribirFila(ws, filaExcelF02(fila), TIPOS_F02)
        filasCredito.push(r.number)
        if (fila.diferenciaConciliacion !== null) {
          const n = r.number
          formula(r.getCell(13), `${letra(11)}${n}-(${letra(5)}${n}+${letra(6)}${n}-${letra(7)}${n})`, fila.diferenciaConciliacion, FORMATO_MONEDA)
        }
      }
    }
    const rt = escribirFila(ws, totalExcelF02(`TOTAL ${s.titulo.toUpperCase()}`, s.total), TIPOS_F02, true)
    for (const { col, clave } of SUMABLES) {
      const v = s.total[clave]
      if (typeof v === 'number') formula(rt.getCell(col), sumaFilas(letra(col), filasCredito), v, FORMATO_MONEDA)
    }
    totalesSecciones.push({ fila: rt.number, suma: s.sumaEnConsolidado })
    if (s.nota) ws.addRow([s.nota])
  }
  // Consolidado = suma de los totales de las secciones que se suman (los bonos cupón cero no).
  const filasConsolidables = totalesSecciones.filter((t) => t.suma).map((t) => t.fila)
  for (const { col, clave } of SUMABLES) {
    const v = f.consolidado[clave]
    if (typeof v === 'number') formula(filaConsolidado.getCell(col), sumaFilas(letra(col), filasConsolidables), v, FORMATO_MONEDA)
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
  const rPlat = escribirFila(ws, ['Saldo total en la plataforma', f.conciliacion.saldoPlataforma], ['texto', 'moneda'])
  const rForm = escribirFila(ws, ['Saldo consolidado del formato', f.conciliacion.saldoFormato], ['texto', 'moneda'])
  formula(rForm.getCell(2), `${letra(11)}${filaConsolidado.number}`, f.conciliacion.saldoFormato, FORMATO_MONEDA)
  const rDif = escribirFila(ws, ['Diferencia', f.conciliacion.diferencia], ['texto', 'moneda'])
  formula(rDif.getCell(2), `B${rPlat.number}-B${rForm.number}`, f.conciliacion.diferencia, FORMATO_MONEDA)
  ws.addRow([f.conciliacion.explicacion])
  ws.addRow([])
  f.notas.forEach((n) => ws.addRow([n]))
  ws.addRow(['Totales, consolidado, diferencia y "Dif. conciliación" son fórmulas: se recalculan si se editan las cifras.']).font = { italic: true }
  return wb
}

export async function construirLibroFormato01(meta: MetadatosReporte, f: Formato01): Promise<Workbook> {
  const wb = await nuevoLibro(meta)
  const ws = wb.addWorksheet('Formato 01')
  const tipos: TipoCelda[] = ['texto', 'texto', 'texto', 'moneda', 'moneda', 'moneda']
  ws.columns = tipos.map((t) => ({ width: t === 'texto' ? 28 : 20 }))
  encabezadoHoja(ws, 'REGISTRO DE DEUDA · FORMATO 01')
  ws.addRow([`${meta.periodo} · corte ${meta.corte}`])
  ws.addRow([])
  ws.addRow(['Crédito', 'Acreedor', 'Tipo de banca', 'Monto contratado', 'Saldo al corte', 'Capital pagado en el periodo']).font = { bold: true }
  const filas = f.filas.map((r) => escribirFila(ws, [r.nombre, r.acreedor, r.categoria, r.montoContratado, r.saldoAlCorte, r.capitalPagadoPeriodo], tipos).number)
  const totales = [f.filas.reduce((t, r) => t + r.montoContratado, 0), f.saldoTotal, f.capitalTotal]
  const rt = escribirFila(ws, ['Total', '', '', ...totales], tipos, true)
  totales.forEach((v, k) => formula(rt.getCell(4 + k), sumaFilas(ws.getColumn(4 + k).letter, filas), v, FORMATO_MONEDA))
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
