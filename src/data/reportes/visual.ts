/**
 * Catálogo visual de reportes (iteración visual · mock UI). Universo de reportes identificados en el libro
 * "05 Reporte 2T2026 General_Resolución trimestral y anual" y en la auditoría, con una previsualización
 * DEMO por reporte.
 *
 * IMPORTANTE: los datos de este archivo son DEMO, centralizados y coherentes entre sí (saldos, movimientos,
 * intereses y totales cuadran), pero NO son cifras de SAFIN ni de ninguna fuente oficial, no se conectan
 * al motor de deuda ni al circuito mensual, y ningún reporte aquí es una generación institucional.
 * Los generadores funcionales existentes (Formato 01, Formato 02, ejecutivo, técnico) no se modifican:
 * sus tarjetas enlazan a su vista real.
 */

export type TipoReporteVisual = 'institucional' | 'tecnico' | 'ejecutivo'
export type EstadoReporteVisual = 'demo-visual' | 'preliminar' | 'borrador' | 'disponible-prototipo'

export const ETIQUETA_TIPO: Record<TipoReporteVisual, string> = { institucional: 'Institucional', tecnico: 'Técnico', ejecutivo: 'Ejecutivo' }
export const ETIQUETA_ESTADO_VISUAL: Record<EstadoReporteVisual, string> = {
  'demo-visual': 'Demo visual',
  preliminar: 'Preliminar',
  borrador: 'Borrador institucional',
  'disponible-prototipo': 'Disponible en el prototipo',
}

export interface ReporteVisual {
  id: string
  codigo: string
  nombre: string
  descripcion: string
  tipo: TipoReporteVisual
  familia: 'Formatos SAFIN' | 'LDF' | 'CACECAM' | 'Transparencia' | 'Banobras' | 'Ejecutivo' | 'Técnico'
  periodicidad: string
  estado: EstadoReporteVisual
  icono: string
  /** Vista funcional existente (generador real del prototipo). Sin ella, la previsualización es mock. */
  rutaFuncional?: string
}

const inst = (id: string, codigo: string, nombre: string, descripcion: string, familia: ReporteVisual['familia'], periodicidad: string, icono: string, extra: Partial<ReporteVisual> = {}): ReporteVisual => ({
  id,
  codigo,
  nombre,
  descripcion,
  tipo: 'institucional',
  familia,
  periodicidad,
  estado: 'demo-visual',
  icono,
  ...extra,
})

/** Universo completo. Los 17 institucionales primero, en el orden del libro trimestral. */
export const CATALOGO_VISUAL: ReporteVisual[] = [
  inst('formato-01', 'Formato 01', 'Registro de deuda', 'Inventario de créditos con saldo al corte, monto contratado y capital pagado del periodo.', 'Formatos SAFIN', 'Trimestral', 'list_alt', { estado: 'preliminar', rutaFuncional: '/reportes/formato-01' }),
  inst('formato-02', 'Formato 02', 'Estado de la deuda pública', 'Saldo anterior, endeudamiento, desendeudamiento, intereses y saldo al corte, con apartado municipal.', 'Formatos SAFIN', 'Trimestral', 'account_balance', { estado: 'borrador', rutaFuncional: '/reportes/formato-02' }),
  inst('ldf-f2', 'LDF Formato 2', 'Informe analítico de la deuda pública y otros pasivos', 'Saldos iniciales, disposiciones, amortizaciones, ajustes, saldo final e intereses por tipo de deuda.', 'LDF', 'Trimestral', 'gavel'),
  inst('ldf-f2-cp', 'LDF Formato 2 CP', 'Informe analítico de la deuda pública · Cuenta pública', 'Versión de cuenta pública del informe analítico de deuda pública y otros pasivos.', 'LDF', 'Anual / Cuenta pública', 'gavel'),
  inst('ldf-f3', 'LDF Formato 3', 'Obligaciones diferentes de financiamientos', 'Asociaciones público-privadas y otras obligaciones distintas de los financiamientos tradicionales.', 'LDF', 'Trimestral', 'handshake'),
  inst('ldf-f3-cp', 'LDF Formato 3 CP', 'Obligaciones diferentes de financiamientos · Cuenta pública', 'Versión de cuenta pública para obligaciones diferentes de financiamientos.', 'LDF', 'Anual / Cuenta pública', 'handshake'),
  inst('cacecam-01', 'CACECAM 01', 'Obligaciones pagadas o garantizadas con fondos federales', 'Obligaciones cuyo pago o garantía involucra fondos federales y su porcentaje afectado.', 'CACECAM', 'Trimestral', 'account_tree'),
  inst('cacecam-02', 'CACECAM 02', 'Reducción del saldo de deuda bruta', 'Seguimiento a la reducción del saldo respecto del cierre del ejercicio anterior.', 'CACECAM', 'Trimestral', 'trending_down'),
  inst('cacecam-03', 'CACECAM 03', 'Relación deuda pública / PIB estatal', 'Indicador de deuda pública respecto del producto interno bruto estatal.', 'CACECAM', 'Trimestral', 'percent'),
  inst('cacecam-04', 'CACECAM 04', 'Relación deuda pública / ingresos propios', 'Indicador de deuda pública respecto de los ingresos propios del Estado.', 'CACECAM', 'Trimestral', 'percent'),
  inst('transparencia-01', 'Transparencia 01', 'Endeudamiento neto', 'Contratación, amortización y endeudamiento neto acumulado del periodo.', 'Transparencia', 'Trimestral', 'swap_vert'),
  inst('transparencia-02', 'Transparencia 02', 'Intereses de la deuda', 'Intereses devengados y pagados por la deuda pública.', 'Transparencia', 'Trimestral', 'payments'),
  inst('transparencia-03', 'Transparencia 03', 'Coberturas financieras y esquemas bursátiles', 'Instrumentos de cobertura, esquemas bursátiles y sus condiciones.', 'Transparencia', 'Trimestral', 'shield'),
  inst('transparencia-04', 'Transparencia 04', 'Informe de deuda pública', 'Reporte general de la deuda pública con información al corte del periodo.', 'Transparencia', 'Trimestral', 'summarize'),
  inst('banobras-01', 'Banobras 01', 'Saldo de deuda pública con el sistema bancario nacional', 'Por crédito: saldo, plazo, tasa, garantías, fuente de pago y cobertura.', 'Banobras', 'Por corte / trimestral', 'account_balance_wallet'),
  inst('banobras-02', 'Banobras 02', 'Evolución de las finanzas públicas', 'Evolución de ingresos, gasto y servicio de la deuda en el periodo.', 'Banobras', 'Por corte / trimestral', 'monitoring'),
  inst('banobras-03', 'Banobras 03', 'Pasivo circulante', 'Pasivo circulante asociado al contexto financiero del periodo.', 'Banobras', 'Por corte / trimestral', 'receipt_long'),
  {
    id: 'ejecutivo',
    codigo: 'Ejecutivo',
    nombre: 'Reporte ejecutivo',
    descripcion: 'Arma un reporte con las gráficas y tablas que elijas de la plataforma y descárgalo en PDF o Excel.',
    tipo: 'ejecutivo',
    familia: 'Ejecutivo',
    periodicidad: 'A demanda',
    estado: 'disponible-prototipo',
    icono: 'playlist_add_check',
    rutaFuncional: '/reportes/ejecutivo',
  },
  {
    id: 'operacion-mensual',
    codigo: 'Técnico',
    nombre: 'Reporte de operación mensual',
    descripcion: 'Versiones técnicas del circuito mensual: intereses Estado vs. banco, diferencias, cobertura y pendientes.',
    tipo: 'tecnico',
    familia: 'Técnico',
    periodicidad: 'Por mes operativo',
    estado: 'disponible-prototipo',
    icono: 'fact_check',
    rutaFuncional: '/reportes/operacion-mensual',
  },
]

export const reporteVisual = (id: string | undefined) => CATALOGO_VISUAL.find((r) => r.id === id)

// ---------------------------------------------------------------------------------------------------------
// Datos DEMO centralizados (pesos MXN enteros). Saldo final = saldo inicial + disposiciones − amortizaciones.
// ---------------------------------------------------------------------------------------------------------

export const ENTE_DEMO = 'Poder Ejecutivo del Estado (demo)'
export const CORTE_DEMO = 'Segundo trimestre 2026 · al 30 de junio de 2026'

export interface CreditoMock {
  numero: string
  acreedor: string
  tipo: 'Banca de desarrollo' | 'Banca comercial'
  contratado: number
  saldoInicial: number
  disposiciones: number
  amortizacion: number
  interesesPagados: number
  interesesDevengados: number
  tasa: string
  plazoMeses: number
  vencimiento: string
  fuentePago: string
  afectacion: number
  garantia: string
  calificacion: string
  cobertura: string
}

export const CREDITOS_MOCK: CreditoMock[] = [
  { numero: 'BNB-DEMO-01', acreedor: 'Banobras', tipo: 'Banca de desarrollo', contratado: 1_500_000_000, saldoInicial: 1_200_000_000, disposiciones: 0, amortizacion: 30_000_000, interesesPagados: 52_000_000, interesesDevengados: 52_400_000, tasa: 'TIIE 28 + 0.55 pp', plazoMeses: 240, vencimiento: '2038-12-31', fuentePago: 'Fondo General de Participaciones', afectacion: 25, garantia: 'Fideicomiso de administración y pago', calificacion: 'AAA (demo)', cobertura: 'CAP de tasa · strike 11.00 %' },
  { numero: 'BBVA-DEMO-02', acreedor: 'BBVA', tipo: 'Banca comercial', contratado: 900_000_000, saldoInicial: 760_000_000, disposiciones: 0, amortizacion: 20_000_000, interesesPagados: 33_500_000, interesesDevengados: 33_800_000, tasa: 'TIIE 28 + 0.65 pp', plazoMeses: 180, vencimiento: '2035-06-30', fuentePago: 'Fondo General de Participaciones', afectacion: 15, garantia: 'Fideicomiso de administración y pago', calificacion: 'AA+ (demo)', cobertura: 'Sin cobertura' },
  { numero: 'SAN-DEMO-03', acreedor: 'Santander', tipo: 'Banca comercial', contratado: 600_000_000, saldoInicial: 450_000_000, disposiciones: 50_000_000, amortizacion: 15_000_000, interesesPagados: 21_200_000, interesesDevengados: 21_500_000, tasa: 'TIIE 28 + 0.70 pp', plazoMeses: 180, vencimiento: '2036-03-31', fuentePago: 'Fondo General de Participaciones', afectacion: 10, garantia: 'Fideicomiso de administración y pago', calificacion: 'AA (demo)', cobertura: 'SWAP de tasa · 9.25 % fija' },
  { numero: 'BMX-DEMO-04', acreedor: 'Banamex', tipo: 'Banca comercial', contratado: 400_000_000, saldoInicial: 280_000_000, disposiciones: 0, amortizacion: 10_000_000, interesesPagados: 12_800_000, interesesDevengados: 12_900_000, tasa: 'TIIE 28 + 0.45 pp', plazoMeses: 120, vencimiento: '2031-09-30', fuentePago: 'Ingresos propios', afectacion: 0, garantia: 'Sin garantía específica', calificacion: 'AA (demo)', cobertura: 'Sin cobertura' },
]

export const saldoFinal = (c: CreditoMock) => c.saldoInicial + c.disposiciones - c.amortizacion
const total = (f: (c: CreditoMock) => number, cs: CreditoMock[] = CREDITOS_MOCK) => cs.reduce((a, c) => a + f(c), 0)

/** Supuestos macro DEMO para los indicadores (no son cifras de INEGI ni de la cuenta pública). */
export const SUPUESTOS_DEMO = { pibEstatal: 750_000_000_000, ingresosPropios: 5_200_000_000 }

// ---------- Estructura de la previsualización ----------

export type Celda = string | number | null
export interface TablaMock {
  titulo: string
  columnas: string[]
  /** Índices de columnas monetarias (se formatean como $). */
  monetarias?: number[]
  filas: Celda[][]
  total?: Celda[]
  nota?: string
}
export interface IndicadorMock {
  etiqueta: string
  valor: string
  detalle?: string
}
export interface SeccionMock {
  titulo: string
  indicadores?: IndicadorMock[]
  tabla?: TablaMock
  texto?: string
}
export interface PreviaMock {
  secciones: SeccionMock[]
  notas: string[]
  firmantes: boolean
}

const pct = (n: number, d = 2) => `${n.toFixed(d)} %`
const mxn = (n: number) => `$${n.toLocaleString('es-MX')}`
const NA = 'No aplica'
const SIN = 'Sin información'

const NOTAS_BASE = [
  'Fuente: datos DEMO centralizados del prototipo; no provienen de SAFIN ni de registros oficiales.',
  'Estructura aproximada del formato identificado en el libro trimestral; columnas y leyendas sujetas a validación con el área.',
  'Previsualización no oficial: la generación institucional real está pendiente de implementación.',
]

function tablaCreditos(titulo: string, columnas: string[], fila: (c: CreditoMock) => Celda[], monetarias: number[], totalFila?: Celda[], nota?: string): TablaMock {
  return { titulo, columnas, monetarias, filas: CREDITOS_MOCK.map(fila), total: totalFila, nota }
}

/** Formato LDF 2 (trimestral o cuenta pública): mismas columnas, distinta ventana. */
function ldf2(cp: boolean): PreviaMock {
  // Cuenta pública 2025 (demo): saldo al 31-dic-2024 = saldo al 31-dic-2025 + amortización anual − disposiciones anuales.
  const amort = (c: CreditoMock) => (cp ? c.amortizacion * 2 : c.amortizacion)
  const disp = (c: CreditoMock) => (cp ? 0 : c.disposiciones)
  const ini = (c: CreditoMock) => (cp ? c.saldoInicial + amort(c) : c.saldoInicial)
  const fin = (c: CreditoMock) => ini(c) + disp(c) - amort(c)
  const int = (c: CreditoMock) => (cp ? c.interesesPagados * 2 : c.interesesPagados)
  const fila = (etq: string, cs: CreditoMock[]): Celda[] => [etq, total(ini, cs), total(disp, cs), total(amort, cs), 0, total(fin, cs), total(int, cs), '—']
  const des = CREDITOS_MOCK.filter((c) => c.tipo === 'Banca de desarrollo')
  const com = CREDITOS_MOCK.filter((c) => c.tipo === 'Banca comercial')
  const cols = [cp ? 'Denominación' : 'Denominación de la deuda', cp ? 'Saldo al 31-dic-2024' : 'Saldo al 31-dic-2025', 'Disposiciones', 'Amortizaciones', 'Revaluaciones, reclasificaciones y otros ajustes', cp ? 'Saldo al 31-dic-2025' : 'Saldo al 30-jun-2026', 'Pago de intereses', 'Pago de comisiones y demás costos']
  return {
    secciones: [
      {
        titulo: 'Resumen',
        indicadores: [
          { etiqueta: 'Saldo inicial', valor: mxn(total(ini)) },
          { etiqueta: 'Saldo final', valor: mxn(total(fin)) },
          { etiqueta: 'Pago de intereses', valor: mxn(total(int)) },
        ],
      },
      {
        titulo: 'A. Deuda pública',
        tabla: {
          titulo: cp ? 'Informe analítico de la deuda pública · ejercicio 2025 (demo)' : 'Informe analítico de la deuda pública · enero–junio 2026 (demo)',
          columnas: cols,
          monetarias: [1, 2, 3, 4, 5, 6],
          filas: [
            ['1. Deuda pública a corto plazo', 0, 0, 0, 0, 0, 0, '—'],
            ['2. Deuda pública a largo plazo', total(ini), total(disp), total(amort), 0, total(fin), total(int), '—'],
            fila('   a) Instituciones de crédito · banca de desarrollo', des),
            fila('   b) Instituciones de crédito · banca comercial', com),
            ['   c) Títulos y valores', NA, NA, NA, NA, NA, NA, NA],
            ['   d) Arrendamientos financieros', NA, NA, NA, NA, NA, NA, NA],
          ],
          total: ['Total deuda pública', total(ini), total(disp), total(amort), 0, total(fin), total(int), '—'],
          nota: 'Comisiones y demás costos: sin dato en el set demo (se muestra «—»).',
        },
      },
      { titulo: 'B. Otros pasivos', tabla: { titulo: 'Otros pasivos', columnas: ['Concepto', 'Saldo'], filas: [['Otros pasivos', SIN]] } },
    ],
    notas: [...NOTAS_BASE, 'Los saldos cuadran: saldo final = saldo inicial + disposiciones − amortizaciones ± ajustes.'],
    firmantes: true,
  }
}

function ldf3(cp: boolean): PreviaMock {
  return {
    secciones: [
      {
        titulo: 'A. Asociaciones público-privadas',
        tabla: {
          titulo: cp ? 'Obligaciones diferentes de financiamientos · ejercicio 2025 (demo)' : 'Obligaciones diferentes de financiamientos · al 30 de junio de 2026 (demo)',
          columnas: ['Obligación', 'Objeto', 'Monto de inversión', 'Plazo (años)', 'Saldo pendiente', 'Observaciones'],
          monetarias: [2, 4],
          filas: [
            ['APP-DEMO-01', 'Hospital general de especialidades (demo)', 1_250_000_000, 20, cp ? 980_000_000 : 952_000_000, 'Pago por servicios mensual'],
            ['APP-DEMO-02', 'Libramiento carretero (demo)', 2_100_000_000, 25, cp ? 1_860_000_000 : 1_825_000_000, 'Contraprestación ligada a disponibilidad'],
          ],
          total: ['Total', '', 3_350_000_000, '', cp ? 2_840_000_000 : 2_777_000_000, ''],
        },
      },
      { titulo: 'B. Otras obligaciones diferentes de financiamientos', tabla: { titulo: 'Otras obligaciones', columnas: ['Concepto', 'Saldo'], filas: [['Otras obligaciones', SIN]] } },
    ],
    notas: [...NOTAS_BASE, 'Proyectos APP ficticios para ilustrar la estructura del formato.'],
    firmantes: true,
  }
}

/** Contenido de la previsualización DEMO de un reporte (sin la vista funcional). */
export function previaMock(id: string): PreviaMock | null {
  const saldoIni = total((c) => c.saldoInicial)
  const saldoFin = total(saldoFinal)
  const disp = total((c) => c.disposiciones)
  const amort = total((c) => c.amortizacion)
  switch (id) {
    case 'formato-01':
      return {
        secciones: [
          {
            titulo: 'Registro de deuda',
            tabla: tablaCreditos('Créditos inscritos (demo)', ['Acreedor', 'Número de crédito', 'Monto contratado', 'Saldo al corte', 'Capital pagado del periodo'], (c) => [c.acreedor, c.numero, c.contratado, saldoFinal(c), c.amortizacion], [2, 3, 4], ['Total', '', total((c) => c.contratado), saldoFin, amort]),
          },
        ],
        notas: NOTAS_BASE,
        firmantes: true,
      }
    case 'formato-02':
      return {
        secciones: [
          {
            titulo: 'Estado de la deuda pública',
            tabla: tablaCreditos('Deuda del Poder Ejecutivo (demo)', ['Acreedor', 'Saldo al 31-dic-2025', 'Endeudamiento', 'Desendeudamiento', 'Intereses', 'Saldo al corte'], (c) => [c.acreedor, c.saldoInicial, c.disposiciones, c.amortizacion, c.interesesPagados, saldoFinal(c)], [1, 2, 3, 4, 5], ['Total', saldoIni, disp, amort, total((c) => c.interesesPagados), saldoFin]),
          },
          { titulo: 'Apartado municipal (no se suma al consolidado)', tabla: { titulo: 'Municipios (demo visual)', columnas: ['Municipio', 'Saldo al corte'], monetarias: [1], filas: [['Municipio A (demo)', 45_000_000], ['Municipio B (demo)', 18_500_000]] } },
        ],
        notas: NOTAS_BASE,
        firmantes: true,
      }
    case 'ldf-f2':
      return ldf2(false)
    case 'ldf-f2-cp':
      return ldf2(true)
    case 'ldf-f3':
      return ldf3(false)
    case 'ldf-f3-cp':
      return ldf3(true)
    case 'cacecam-01': {
      const fed = CREDITOS_MOCK.filter((c) => c.afectacion > 0)
      return {
        secciones: [
          {
            titulo: 'Obligaciones pagadas o garantizadas con fondos federales',
            tabla: { titulo: 'Al 30 de junio de 2026 (demo)', columnas: ['Acreedor', 'Número de crédito', 'Fondo federal', '% afectado', 'Saldo al corte'], monetarias: [4], filas: fed.map((c) => [c.acreedor, c.numero, c.fuentePago, pct(c.afectacion, 0), saldoFinal(c)]), total: ['Total', '', '', '', total(saldoFinal, fed)] },
          },
        ],
        notas: [...NOTAS_BASE, 'El crédito con fuente de pago «Ingresos propios» no se incluye.'],
        firmantes: true,
      }
    }
    case 'cacecam-02': {
      const red = saldoIni - saldoFin
      return {
        secciones: [
          {
            titulo: 'Reducción del saldo de deuda bruta',
            indicadores: [
              { etiqueta: 'Saldo al 31-dic-2025', valor: mxn(saldoIni) },
              { etiqueta: 'Saldo al 30-jun-2026', valor: mxn(saldoFin) },
              { etiqueta: 'Reducción del saldo', valor: mxn(red), detalle: `${pct((red / saldoIni) * 100)} respecto del cierre anterior` },
            ],
            tabla: tablaCreditos('Por crédito (demo)', ['Acreedor', 'Saldo al 31-dic-2025', 'Saldo al corte', 'Variación'], (c) => [c.acreedor, c.saldoInicial, saldoFinal(c), saldoFinal(c) - c.saldoInicial], [1, 2, 3], ['Total', saldoIni, saldoFin, saldoFin - saldoIni]),
          },
        ],
        notas: NOTAS_BASE,
        firmantes: true,
      }
    }
    case 'cacecam-03':
      return {
        secciones: [
          {
            titulo: 'Relación deuda pública / PIB estatal',
            indicadores: [
              { etiqueta: 'Deuda pública al corte', valor: mxn(saldoFin) },
              { etiqueta: 'PIB estatal (supuesto demo)', valor: mxn(SUPUESTOS_DEMO.pibEstatal) },
              { etiqueta: 'Deuda / PIB estatal', valor: pct((saldoFin / SUPUESTOS_DEMO.pibEstatal) * 100) },
            ],
          },
        ],
        notas: [...NOTAS_BASE, 'El PIB estatal es un supuesto ilustrativo, no una cifra de INEGI.'],
        firmantes: true,
      }
    case 'cacecam-04':
      return {
        secciones: [
          {
            titulo: 'Relación deuda pública / ingresos propios',
            indicadores: [
              { etiqueta: 'Deuda pública al corte', valor: mxn(saldoFin) },
              { etiqueta: 'Ingresos propios (supuesto demo)', valor: mxn(SUPUESTOS_DEMO.ingresosPropios) },
              { etiqueta: 'Deuda / ingresos propios', valor: pct((saldoFin / SUPUESTOS_DEMO.ingresosPropios) * 100) },
            ],
          },
        ],
        notas: [...NOTAS_BASE, 'Los ingresos propios son un supuesto ilustrativo, no cifras de la cuenta pública.'],
        firmantes: true,
      }
    case 'transparencia-01':
      return {
        secciones: [
          {
            titulo: 'Endeudamiento neto',
            indicadores: [
              { etiqueta: 'Contratación (disposiciones)', valor: mxn(disp) },
              { etiqueta: 'Amortización', valor: mxn(amort) },
              { etiqueta: 'Endeudamiento neto', valor: `−${mxn(amort - disp)}`, detalle: 'Desendeudamiento neto en el periodo' },
            ],
            tabla: tablaCreditos('Por crédito · enero–junio 2026 (demo)', ['Acreedor', 'Contratación', 'Amortización', 'Endeudamiento neto'], (c) => [c.acreedor, c.disposiciones, c.amortizacion, c.disposiciones - c.amortizacion], [1, 2, 3], ['Total', disp, amort, disp - amort]),
          },
        ],
        notas: NOTAS_BASE,
        firmantes: true,
      }
    case 'transparencia-02':
      return {
        secciones: [
          {
            titulo: 'Intereses de la deuda',
            tabla: tablaCreditos('Intereses devengados y pagados · enero–junio 2026 (demo)', ['Acreedor', 'Tasa', 'Intereses devengados', 'Intereses pagados', 'Pendiente de pago'], (c) => [c.acreedor, c.tasa, c.interesesDevengados, c.interesesPagados, c.interesesDevengados - c.interesesPagados], [2, 3, 4], ['Total', '', total((c) => c.interesesDevengados), total((c) => c.interesesPagados), total((c) => c.interesesDevengados - c.interesesPagados)]),
          },
        ],
        notas: NOTAS_BASE,
        firmantes: true,
      }
    case 'transparencia-03':
      return {
        secciones: [
          {
            titulo: 'Coberturas financieras',
            tabla: { titulo: 'Instrumentos vigentes (demo)', columnas: ['Crédito', 'Instrumento', 'Contraparte', 'Monto cubierto', 'Vigencia'], monetarias: [3], filas: [['BNB-DEMO-01', 'CAP de tasa · strike 11.00 %', 'Banco Ejemplo (demo)', 600_000_000, '2026-01-01 a 2027-12-31'], ['SAN-DEMO-03', 'SWAP de tasa · 9.25 % fija', 'Banco Ejemplo (demo)', 250_000_000, '2025-07-01 a 2028-06-30']] },
          },
          { titulo: 'Esquemas bursátiles', tabla: { titulo: 'Emisiones', columnas: ['Emisión', 'Monto'], filas: [['Sin emisiones bursátiles en el periodo', NA]] } },
        ],
        notas: NOTAS_BASE,
        firmantes: true,
      }
    case 'transparencia-04':
      return {
        secciones: [
          {
            titulo: 'Informe de deuda pública',
            indicadores: [
              { etiqueta: 'Saldo total al corte', valor: mxn(saldoFin) },
              { etiqueta: 'Número de créditos', valor: String(CREDITOS_MOCK.length) },
              { etiqueta: 'Intereses pagados del periodo', valor: mxn(total((c) => c.interesesPagados)) },
            ],
            tabla: tablaCreditos('Créditos vigentes (demo)', ['Acreedor', 'Tipo', 'Saldo al corte', 'Tasa', 'Vencimiento'], (c) => [c.acreedor, c.tipo, saldoFinal(c), c.tasa, c.vencimiento], [2], ['Total', '', saldoFin, '', '']),
          },
        ],
        notas: NOTAS_BASE,
        firmantes: true,
      }
    case 'banobras-01':
      return {
        secciones: [
          {
            titulo: 'Saldo de deuda pública con el sistema bancario nacional',
            tabla: tablaCreditos(
              'Por crédito al 30 de junio de 2026 (demo)',
              ['Acreedor', 'Saldo', 'Pendiente de desembolso', 'Plazo (meses)', 'Tasa', 'Fuente de pago', 'Garantía', 'Calificación', 'Cobertura'],
              (c) => [c.acreedor, saldoFinal(c), 0, c.plazoMeses, c.tasa, c.fuentePago, c.garantia, c.calificacion, c.cobertura],
              [1, 2],
              ['Total', saldoFin, 0, '', '', '', '', '', ''],
            ),
          },
        ],
        notas: NOTAS_BASE,
        firmantes: false,
      }
    case 'banobras-02': {
      const r = (rubro: string, a: number, b: number): Celda[] => [rubro, a, b, pct(((b - a) / a) * 100, 1)]
      return {
        secciones: [
          {
            titulo: 'Evolución de las finanzas públicas',
            tabla: {
              titulo: 'Enero–junio · comparativo anual (demo)',
              columnas: ['Rubro', '2T 2025', '2T 2026', 'Variación'],
              monetarias: [1, 2],
              filas: [r('Ingresos totales', 21_400_000_000, 22_600_000_000), r('Ingresos propios', 2_450_000_000, 2_600_000_000), r('Participaciones federales', 9_800_000_000, 10_300_000_000), r('Gasto total', 20_900_000_000, 22_100_000_000), r('Servicio de la deuda', 196_000_000, 194_500_000)],
            },
          },
        ],
        notas: [...NOTAS_BASE, 'Rubros ilustrativos; el servicio de la deuda 2026 = amortización + intereses pagados del set demo.'],
        firmantes: false,
      }
    }
    case 'banobras-03':
      return {
        secciones: [
          {
            titulo: 'Pasivo circulante',
            tabla: {
              titulo: 'Al 30 de junio de 2026 (demo)',
              columnas: ['Concepto', 'Saldo'],
              monetarias: [1],
              filas: [['Proveedores', 420_000_000], ['Contratistas', 310_000_000], ['Retenciones y contribuciones por pagar', 185_000_000], ['Otros pasivos circulantes', 95_000_000]],
              total: ['Total pasivo circulante', 1_010_000_000],
            },
            indicadores: [{ etiqueta: 'Pasivo circulante / ingresos propios', valor: pct((1_010_000_000 / SUPUESTOS_DEMO.ingresosPropios) * 100) }],
          },
        ],
        notas: NOTAS_BASE,
        firmantes: false,
      }
    default:
      return null
  }
}
