/**
 * Extrae los archivos oficiales del Sistema de Alertas (SHCP) guardados en
 * docs/fuentes/shcp/ y genera src/data/sda/datos-shcp.json.
 * Solo transcribe: no calcula ni corrige valores.
 * Uso: npm run datos:sda
 */
import ExcelJS from 'exceljs'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const DIR = 'docs/fuentes/shcp'
const BASE_URL = 'https://www.disciplinafinanciera.hacienda.gob.mx/work/models/DISCIPLINA_FINANCIERA/Documentos/SistemaAlertas'
const FECHA_DESCARGA = '2026-10-21'
const PERIODOS = ['1T', '2T']

function valor(cell) {
  const v = cell.value
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'object') {
    if ('result' in v) return v.result ?? null
    if ('richText' in v) return v.richText.map((t) => t.text).join('')
    if ('text' in v) return v.text
  }
  return typeof v === 'string' ? v.trim() || null : v
}

const sha256 = (ruta) => createHash('sha256').update(readFileSync(ruta)).digest('hex')
// Los porcentajes vienen como fracción (0.2 = 20 %); se redondean para quitar ruido de coma flotante.
const pct = (x) => (typeof x === 'number' ? Math.round(x * 100 * 10000) / 10000 : null)

async function leerResultado(trimestre) {
  const archivo = `SdA_2026_${trimestre}_resultado_entidades.xlsx`
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(`${DIR}/${archivo}`)
  const ws = wb.worksheets[0]
  const entidades = []
  const notas = []
  ws.eachRow((row) => {
    const a = valor(row.getCell(1))
    const b = valor(row.getCell(2))
    if (typeof a === 'string' && typeof b === 'number') {
      entidades.push({
        entidad: a,
        resultadoCodigo: b,
        ind1: pct(valor(row.getCell(3))),
        rango1: valor(row.getCell(4)),
        ind2: pct(valor(row.getCell(5))),
        rango2: valor(row.getCell(6)),
        ind3: pct(valor(row.getCell(7))),
        rango3: valor(row.getCell(8)),
      })
    } else if (typeof a === 'string' && /^\d+\.|^de cada|^conforme/.test(a)) {
      notas.push(a)
    }
  })
  return {
    periodo: `2026-${trimestre}`,
    titulo: valor(ws.getCell('A1')),
    archivo,
    url: `${BASE_URL}/2026/${trimestre}/Resultado%20SdA%20Entidades%20Federativas.xlsx`,
    sha256: sha256(`${DIR}/${archivo}`),
    entidades,
    notas: notas.join(' ').replace(/\s+/g, ' '),
  }
}

async function leerVariables(trimestre) {
  const archivo = `SdA_2026_${trimestre}_variables_campeche.xlsx`
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.readFile(`${DIR}/${archivo}`)
  const ws = wb.worksheets[0]
  // Filas 7-9: medida, año y trimestre de cada columna de valores.
  const columnas = []
  ws.getRow(7).eachCell((cell, col) => {
    const medida = valor(cell)
    const anio = valor(ws.getRow(8).getCell(col))
    const t = valor(ws.getRow(9).getCell(col))
    if (anio && t) columnas.push({ col, medida, trimestre: `${anio}-${t}` })
  })
  const trimestres = Array.from(new Set(columnas.map((c) => c.trimestre)))
  const clave = (medida) =>
    /Saldo/.test(medida) ? 'saldo' : /Amortiza/.test(medida) ? 'amortizacion' : /Inter/.test(medida) ? 'intereses' : /Comisi/.test(medida) ? 'comisiones' : 'otrosGastos'

  const creditos = []
  const partidas = []
  const notas = []
  let tema = null
  let informacion = null
  let concepto = null
  ws.eachRow((row, n) => {
    if (n < 10) return
    const a = valor(row.getCell(1))
    tema = a ?? tema
    informacion = valor(row.getCell(2)) ?? informacion
    concepto = valor(row.getCell(3)) ?? concepto
    const sub = valor(row.getCell(4))
    const valores = {}
    for (const c of columnas) {
      const v = valor(row.getCell(c.col))
      if (typeof v === 'number') (valores[clave(c.medida)] ??= {})[c.trimestre] = v
    }
    if (typeof a === 'string' && a.length > 120 && !sub) {
      notas.push(a)
      return
    }
    if (!sub || Object.keys(valores).length === 0) return
    if (tema === 'Deuda') {
      creditos.push({
        plazo: /Corto Plazo/i.test(informacion ?? '') ? 'corto' : 'largo',
        instrumento: concepto,
        acreedor: sub,
        claveRegistro: valor(row.getCell(5)),
        fuentePago: valor(row.getCell(6)),
        deudor: valor(row.getCell(8)),
        montoContratado: valor(row.getCell(9)),
        observaciones: valor(row.getCell(31)),
        ...valores,
      })
    } else {
      partidas.push({ tema, informacion, concepto, subconcepto: sub, valores: valores.saldo ?? {} })
    }
  })
  return {
    periodo: `2026-${trimestre}`,
    entidad: valor(ws.getCell('B2')),
    archivo,
    url: `${BASE_URL}/2026/${trimestre}/CAMPECHE_2026_${trimestre}.xlsx`,
    sha256: sha256(`${DIR}/${archivo}`),
    trimestres,
    creditos,
    partidas,
    notas,
  }
}

const salida = {
  fuente: 'SHCP · Disciplina Financiera · Sistema de Alertas, Entidades Federativas 2026',
  paginaFuente: 'https://www.disciplinafinanciera.hacienda.gob.mx/es/DISCIPLINA_FINANCIERA/Entidades_Federativas_2026',
  fechaDescarga: FECHA_DESCARGA,
  resultados: await Promise.all(PERIODOS.map(leerResultado)),
  variablesCampeche: await Promise.all(PERIODOS.map(leerVariables)),
}
writeFileSync('src/data/sda/datos-shcp.json', JSON.stringify(salida, null, 2) + '\n')
console.log(
  salida.resultados.map((r) => `${r.periodo}: ${r.entidades.length} entidades`).join(' · '),
  '|',
  salida.variablesCampeche.map((v) => `${v.periodo}: ${v.creditos.length} créditos, ${v.partidas.length} partidas`).join(' · '),
)
