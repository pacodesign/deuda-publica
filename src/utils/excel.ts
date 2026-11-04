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
import { ETIQUETA_ELEGIBILIDAD, type ModeloReporteOperacion } from '@/data/reportes/operacion/modelo'
import { ETIQUETA_CORRESPONDENCIA, ETIQUETA_NIVEL, type FilaConciliacion } from '@/data/reportes/operacion/conciliacion'
import { ETIQUETA_ELEGIBILIDAD as ELEGIBILIDAD_DEMO, ETIQUETA_ESTADO_REPORTE, ETIQUETA_EXCEPCION, type ModeloReporteDemo } from '@/data/simulacion/reporte'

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

/**
 * Texto no confiable (capturas, observaciones, nombres de archivo) escrito de forma segura: exceljs guarda
 * las cadenas como texto, pero si empiezan con = + - @ o tabulador se antepone un apóstrofo para que ningún
 * programa que las reexporte (p. ej. a CSV) las interprete como fórmula.
 */
export function textoSeguro(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
}

/**
 * Importe en texto decimal (a centavos) como celda: número de Excel solo si su representación es exacta a
 * centavos (|v| < 10^13 y el redondeo de vuelta coincide); si no, texto exacto. null → "No disponible", nunca 0.
 */
export function celdaImporte(v: string | null): { valor: number | string; exacto: boolean } {
  if (v === null) return { valor: 'No disponible', exacto: true }
  const n = Number(v)
  const exacto = /^-?\d+\.\d{2}$/.test(v) && Math.abs(n) < 1e13 && n.toFixed(2) === v
  return exacto ? { valor: n, exacto } : { valor: v, exacto: false }
}

function filaSegura(ws: Worksheet, valores: (string | number | null | { importe: string | null })[], negrita = false) {
  const r = ws.addRow(
    valores.map((v) => (v !== null && typeof v === 'object' ? celdaImporte(v.importe).valor : typeof v === 'string' ? textoSeguro(v) : v === null ? 'No disponible' : v)),
  )
  valores.forEach((v, i) => {
    if (v !== null && typeof v === 'object' && typeof r.getCell(i + 1).value === 'number') r.getCell(i + 1).numFmt = FORMATO_MONEDA
  })
  if (negrita) r.font = { bold: true }
  return r
}

/**
 * Libro del reporte técnico de operación mensual (IT05). Se construye solo desde el modelo del reporte (el
 * mismo que pinta la pantalla y el PDF): no recalcula ni usa fórmulas financieras. Sin firmantes.
 */
export async function construirLibroOperacionMensual(meta: MetadatosReporte, m: ModeloReporteOperacion, matriz: readonly FilaConciliacion[]): Promise<Workbook> {
  const wb = await nuevoLibro(meta)
  const importe = (v: string | null) => ({ importe: v })

  const resumen = wb.addWorksheet('Resumen')
  resumen.columns = [{ width: 46 }, { width: 22 }, { width: 60 }]
  encabezadoHoja(resumen, 'RESUMEN OPERATIVO · TÉCNICO')
  filaSegura(resumen, ['Sujeto', `${m.sujeto.nombre}${m.sujeto.registro ? ` · ${m.sujeto.registro}` : ''}`])
  filaSegura(resumen, ['Naturaleza', m.naturaleza === 'documental' ? 'Referencia documental' : 'Operación del prototipo (demostración)'])
  filaSegura(resumen, ['Periodo operativo', m.periodo.operativo, m.periodo.criterio])
  filaSegura(resumen, ['Exportación', m.exportabilidad.nivel, m.exportabilidad.motivos.join(' ')])
  resumen.addRow([])
  if (m.consolidado) {
    filaSegura(resumen, ['Concepto (MXN)', 'Importe', 'Incluye'], true)
    const c = m.consolidado
    filaSegura(resumen, ['Intereses Estado · todas las calculadas', importe(c.interesesEstado.suma), `${c.interesesEstado.filas} de ${c.interesesEstado.de} disposiciones`])
    filaSegura(resumen, ['Intereses Estado · disposiciones comparables', importe(c.interesesEstadoComparables.suma), `${c.interesesEstadoComparables.filas} de ${c.interesesEstadoComparables.de} disposiciones`])
    filaSegura(resumen, ['Intereses Banco · disposiciones comparables', importe(c.interesesBanco.suma), `${c.interesesBanco.filas} de ${c.interesesBanco.de} disposiciones`])
    filaSegura(resumen, ['Diferencia Estado − Banco · disposiciones comparables', importe(c.diferencia.suma), `${c.diferencia.filas} de ${c.diferencia.de} disposiciones`])
    filaSegura(resumen, ['Capital solicitado por el banco (sin validación independiente)', importe(c.capitalBanco.suma), `${c.capitalBanco.filas} de ${c.capitalBanco.de} disposiciones`])
    filaSegura(resumen, ['Alcance del consolidado', c.alcance])
    c.criterio.forEach((t) => filaSegura(resumen, ['', '', t]))
  } else filaSegura(resumen, ['Consolidado', 'No disponible', 'Exportación restringida: solo diagnóstico.'])

  const detalle = wb.addWorksheet('Detalle por disposición')
  const cab = ['Disposición', 'Versión', 'VersionId', 'Guardada (hora local)', 'Elegibilidad', 'Estado del cálculo', 'Estado de la comparación', 'Intereses Estado (MXN)', 'Intereses banco (MXN)', 'Diferencia Estado − Banco (MXN)', 'Capital banco (MXN)', 'Capital Estado independiente', 'Advertencias y bloqueos']
  detalle.columns = cab.map((_, i) => ({ width: [16, 9, 60, 22, 30, 16, 20, 18, 18, 20, 18, 18, 70][i] }))
  encabezadoHoja(detalle, 'DETALLE POR DISPOSICIÓN')
  filaSegura(detalle, cab, true)
  for (const f of m.filas)
    filaSegura(detalle, [
      f.etiquetaDisposicion,
      f.numeroVersion === null ? null : `v${f.numeroVersion}${f.seleccionManual ? ' (elegida)' : ''}`,
      f.versionId,
      f.fechaGuardadoLocal,
      ETIQUETA_ELEGIBILIDAD[f.estadoElegibilidad],
      f.estadoCalculo,
      f.estadoComparacion,
      importe(f.importeEstado),
      importe(f.importeBanco),
      importe(f.diferencia),
      importe(f.capitalBanco),
      'Sin regla contractual (no disponible)',
      [...f.advertencias, ...f.bloqueos].join(' · ') || '—',
    ])

  const cob = wb.addWorksheet('Cobertura y pendientes')
  cob.columns = [{ width: 40 }, { width: 90 }]
  encabezadoHoja(cob, 'COBERTURA Y PENDIENTES')
  const k = m.cobertura
  ;[
    ['Universo', `${k.universo.disposiciones.join(', ')} · ${k.universo.fuente}`],
    ['Universo confirmado', k.universo.confirmado ? 'Sí' : 'No · universo total pendiente de confirmar'],
    ['Casos identificados', String(k.casosIdentificados)],
    ['Calculados', String(k.casosCalculados)],
    ['Comparables', String(k.casosComparables)],
    ['Pendientes (sin versión)', String(k.casosPendientes)],
    ['Bloqueados por historial incompleto', String(k.casosBloqueados)],
    ['Cobertura', k.porcentajeCobertura ?? 'Indeterminada'],
  ].forEach((r) => filaSegura(cob, r))
  k.observaciones.forEach((o) => filaSegura(cob, ['Observación', o]))
  cob.addRow([])
  filaSegura(cob, ['Pendientes'], true)
  m.pendientes.forEach((p) => filaSegura(cob, ['', p]))

  const traza = wb.addWorksheet('Fuentes y trazabilidad')
  traza.columns = [{ width: 16 }, { width: 60 }, { width: 30 }, { width: 44 }, { width: 44 }, { width: 90 }]
  encabezadoHoja(traza, 'FUENTES Y TRAZABILIDAD')
  filaSegura(traza, ['Disposición', 'VersionId', 'Regla', 'Huella del cálculo', 'Huella del comparativo', 'Evidencia (referencias; archivos no almacenados)'], true)
  for (const f of m.filas)
    filaSegura(traza, [f.etiquetaDisposicion, f.versionId, f.regla ? `${f.regla.id} v${f.regla.version}` : null, f.huellaCalculo, f.huellaComparativo, f.evidencia.join(' · ') || '—'])
  traza.addRow([])
  filaSegura(traza, ['', 'Las huellas son funcionales (FNV-1a), no firmas ni evidencia criptográfica.'])

  const conc = wb.addWorksheet('Matriz de conciliación')
  const cc = ['Concepto', 'Fuente operativa', 'Fuente documental', 'Maestro mensual', 'Contabilidad', 'Formato 01', 'Formato 02', 'Estado', 'Nivel de evidencia', 'Limitación', 'Validación requerida']
  conc.columns = cc.map(() => ({ width: 34 }))
  encabezadoHoja(conc, 'MATRIZ DE CONCILIACIÓN DISPONIBLE (no es una conciliación)')
  filaSegura(conc, cc, true)
  for (const x of matriz) filaSegura(conc, [x.concepto, x.fuenteOperativa, x.fuenteDocumental, x.maestro, x.contable, x.formato01, x.formato02, ETIQUETA_CORRESPONDENCIA[x.estado], ETIQUETA_NIVEL[x.nivel], x.limitacion, x.validacionRequerida])
  return wb
}

/**
 * Libro del reporte de simulación DEMO (IT07). Sale solo del modelo del reporte (el mismo de pantalla y PDF):
 * no recalcula. Sin encabezados institucionales: cada hoja dice «SIMULACIÓN — DATOS HIPOTÉTICOS — NO OFICIAL».
 */
export async function construirLibroSimulacion(m: ModeloReporteDemo, generado: string): Promise<Workbook> {
  // IT07-C: sin revisiones vigentes no hay reporte financiero que exportar (solo diagnóstico en pantalla).
  if (m.exportabilidad.nivel === 'diagnostico') throw new Error(m.exportabilidad.motivo)
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Prototipo Deuda Pública · simulación DEMO'
  wb.title = `${m.leyenda} · ${m.credito.id}`
  const importe = (v: string | null) => ({ importe: v })
  const cabecera = (ws: Worksheet, titulo: string) => {
    ws.addRow(['PROTOTIPO DEUDA PÚBLICA · SIMULACIÓN OPERATIVA DEMO']).font = { bold: true }
    ws.addRow([m.leyenda]).font = { bold: true, color: { argb: 'FF9F2241' } }
    ws.addRow([titulo]).font = { bold: true, size: 12 }
    ws.addRow([`${ETIQUETA_ESTADO_REPORTE[m.estado]}${m.exportabilidad.nivel === 'parcial' ? ' · CONSOLIDADO PARCIAL: no es el importe definitivo del crédito' : ''}`]).font = { bold: true, color: { argb: 'FF9F2241' } }
    ws.addRow([])
  }
  const resumen = wb.addWorksheet('Resumen')
  resumen.columns = [{ width: 52 }, { width: 24 }, { width: 70 }]
  cabecera(resumen, 'RESUMEN DE LA SIMULACIÓN')
  ;[
    ['Crédito DEMO', `${m.credito.id} · ${m.credito.nombre}`],
    ['Acreedor (hipotético)', m.credito.acreedor],
    ['Periodos', `${m.desde} a ${m.hasta}`],
    ['Versión contractual DEMO vigente', m.versionContrato === null ? 'Sin contrato' : `v${m.versionContrato}`],
    ['Estado del reporte', `${ETIQUETA_ESTADO_REPORTE[m.estado]} · ${m.exportabilidad.motivo}`],
    ['Revisiones históricas', `${m.cobertura.historicas} de ${m.cobertura.total}`],
    ['Revisiones vigentes (elegibles)', `${m.cobertura.vigentes} de ${m.cobertura.total}`],
    ['Comparaciones disponibles (intereses · capital)', `${m.cobertura.comparablesIntereses} de ${m.cobertura.total} · ${m.cobertura.comparablesCapital} de ${m.cobertura.total}`],
    ['Excluidas de los totales vigentes', String(m.cobertura.excluidas)],
    ['Generado (hora local del navegador)', generado],
  ].forEach((r) => filaSegura(resumen, r))
  resumen.addRow([])
  filaSegura(resumen, ['Concepto (MXN) · solo revisiones vigentes', 'Importe', 'Base'], true)
  const t = m.total
  filaSegura(resumen, ['Intereses Estado · revisiones vigentes', importe(t.interesesEstado), `${m.cobertura.vigentes} periodo(s) elegible(s)`])
  filaSegura(resumen, ['Intereses Estado · periodos comparables', importe(t.interesesEstadoComparables), `${t.comparablesIntereses} periodo(s) con solicitud comparable`])
  filaSegura(resumen, ['Intereses Banco · periodos comparables', importe(t.interesesBanco), 'Solicitud bancaria simulada (no es pago)'])
  filaSegura(resumen, ['Diferencia Estado − Banco · intereses', importe(t.diferenciaIntereses), 'Misma población que Estado y Banco comparables'])
  filaSegura(resumen, ['Capital previsto (calendario DEMO)', importe(t.capitalPrevisto), 'Esquema de amortización configurado'])
  filaSegura(resumen, ['Capital solicitado (comparable)', importe(t.capitalBanco), `${t.comparablesCapital} periodo(s) con capital comparable`])
  filaSegura(resumen, ['Diferencia Estado − Banco · capital', importe(t.diferenciaCapital), ''])
  filaSegura(resumen, ['Capital aplicado en la simulación', importe(t.capitalAplicado), 'Solo aplicaciones simuladas explícitas y coherentes con la cadena vigente'])
  for (const s of t.saldoFinal)
    filaSegura(resumen, [
      `Saldo final · ${s.disposicion}`,
      importe(s.valor),
      s.origen === 'escenario' ? 'Escenario (amortizaciones aplicadas)' : s.origen === 'proyectado' ? 'Proyectado (supuesto: aplicar la amortización prevista)' : `No disponible${s.ultimoHistorico ? ` · último saldo histórico registrado: ${s.ultimoHistorico} — escenario desactualizado` : ''}`,
    ])
  filaSegura(resumen, ['Saldo final del crédito (no es suma entre meses)', importe(t.saldoFinalCredito), ''])
  resumen.addRow([])
  m.advertencias.forEach((a) => filaSegura(resumen, ['Advertencia', a]))

  const mensual = wb.addWorksheet('Mensual por disposición')
  const cab = ['Disposición', 'Mes', 'Periodo', 'Inicio', 'Fin', 'Elegibilidad', 'Versión técnica', 'Contrato DEMO', 'Regla', 'TIIE / tasa fija', 'Sobretasa', 'Tasa integrada', 'Saldo inicial', 'Intereses Estado', 'Intereses banco', 'Diferencia intereses', 'Capital previsto', 'Capital banco', 'Diferencia capital', 'Capital aplicado', 'Saldo posterior', 'Origen del saldo posterior', 'Intereses Estado (histórico, no suma)', 'Diferencia intereses (histórico, no suma)', 'Capital previsto (histórico, no suma)', 'Motivo de exclusión']
  mensual.columns = cab.map((_, i) => ({ width: i === 6 ? 56 : i === 21 ? 34 : i === 25 ? 90 : 16 }))
  cabecera(mensual, 'REPORTE MENSUAL POR DISPOSICIÓN')
  filaSegura(mensual, cab, true)
  for (const f of m.filas)
    filaSegura(mensual, [
      f.disposicion, f.mes, f.numero, f.inicio, f.fin, ELEGIBILIDAD_DEMO[f.elegibilidad.estado], f.versionId, f.versionContrato === null ? null : `v${f.versionContrato}`, f.regla, f.tiie, f.sobretasa, f.tasaIntegrada,
      importe(f.saldoInicial), importe(f.interesesEstado), importe(f.interesesBanco), importe(f.diferenciaIntereses), importe(f.capitalPrevisto), importe(f.capitalBanco), importe(f.diferenciaCapital), importe(f.capitalAplicado), importe(f.saldoPosterior),
      f.saldoPosteriorOrigen === 'escenario' ? 'Escenario' : f.saldoPosteriorOrigen === 'proyectado' ? 'Proyectado (supuesto)' : null,
      ...(f.elegibilidad.elegible ? ['—', '—', '—', '—'] : [importe(f.historico?.interesesEstado ?? null), importe(f.historico?.diferenciaIntereses ?? null), importe(f.historico?.capitalPrevisto ?? null), f.elegibilidad.motivos.join(' ') || '—']),
    ])

  const per = wb.addWorksheet('Consolidado de periodos')
  const cp = ['Mes', 'Revisiones vigentes', 'Saldo inicial', 'Capital previsto', 'Capital aplicado', 'Intereses Estado', 'Intereses banco', 'Diferencia intereses', 'Capital banco', 'Diferencia capital', 'Saldo posterior', 'Tasas']
  per.columns = cp.map((_, i) => ({ width: i === 11 ? 30 : 18 }))
  cabecera(per, 'CONSOLIDADO DE PERIODOS')
  filaSegura(per, cp, true)
  for (const p of m.periodos)
    filaSegura(per, [p.mes, `${p.vigentes} de ${p.filas} (históricas: ${p.historicas})`, importe(p.saldoInicial), importe(p.capitalPrevisto), importe(p.capitalAplicado), importe(p.interesesEstado), importe(p.interesesBanco), importe(p.diferenciaIntereses), importe(p.capitalBanco), importe(p.diferenciaCapital), importe(p.saldoPosterior), p.tasas])
  filaSegura(per, ['Total (flujos)', '', '', importe(t.capitalPrevisto), importe(t.capitalAplicado), importe(t.interesesEstado), importe(t.interesesBanco), importe(t.diferenciaIntereses), importe(t.capitalBanco), importe(t.diferenciaCapital), '', 'Los saldos no se suman entre meses'], true)

  const ex = wb.addWorksheet('Exclusiones')
  ex.columns = [{ width: 14 }, { width: 12 }, { width: 44 }, { width: 56 }, { width: 100 }]
  cabecera(ex, 'REVISIONES EXCLUIDAS DE LOS TOTALES VIGENTES')
  filaSegura(ex, ['Disposición', 'Mes', 'Estado', 'Versión técnica (histórica)', 'Motivos'], true)
  if (m.excluidas.length === 0) filaSegura(ex, ['Sin exclusiones', '', '', '', ''])
  for (const x of m.excluidas) filaSegura(ex, [x.disposicion, x.mes, ELEGIBILIDAD_DEMO[x.estado], x.versionId, x.motivos.join(' ')])

  const exc = wb.addWorksheet('Excepciones')
  exc.columns = [{ width: 30 }, { width: 14 }, { width: 12 }, { width: 100 }]
  cabecera(exc, 'RESUMEN DE EXCEPCIONES')
  filaSegura(exc, ['Tipo', 'Disposición', 'Mes', 'Detalle'], true)
  if (m.excepciones.length === 0) filaSegura(exc, ['Sin excepciones en el rango', '', '', ''])
  for (const x of m.excepciones) filaSegura(exc, [ETIQUETA_EXCEPCION[x.tipo], x.disposicion, x.mes, x.detalle])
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
