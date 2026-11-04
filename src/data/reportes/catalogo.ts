/**
 * Catálogo y matriz de cobertura de reportes. Datos declarativos (sin cálculos): qué reporte existe,
 * contra qué documento de SAFIN se contrasta, qué tan fiel es su estructura, qué datos tiene el
 * prototipo y qué falta. Las hojas citadas son del libro "05 Reporte 2T2026 General_Resolución
 * trimestral y anual.xlsm" (Archivos deuda pública, fuera del repositorio); solo se leyeron
 * encabezados y etiquetas, nunca cifras.
 */

export type TipoReporte = 'institucional' | 'ejecutivo' | 'tecnico'

/**
 * fiel-a-fuente: replica la estructura de una hoja de SAFIN (encabezados y desglose).
 * preliminar: existe en el prototipo pero NO corresponde al documento de SAFIN del mismo nombre.
 * propio: reporte del prototipo sin documento oficial equivalente (ejecutivo/analítico).
 * no-implementado: documento identificado en archivos de SAFIN, sin generador en el prototipo.
 */
export type EstructuraReporte = 'fiel-a-fuente' | 'preliminar' | 'propio' | 'no-implementado'

export interface EntradaCatalogo {
  id: string
  nombre: string
  /** Etiqueta corta del formato (p. ej. "Formato 02"). */
  formato: string
  tipo: TipoReporte
  periodicidad: string
  descripcion: string
  /** Ruta de previsualización si está implementado. */
  ruta?: string
  /** Documento o hoja de SAFIN contra el que se contrasta; null si no existe. */
  documentoFuente: string | null
  estructura: EstructuraReporte
  /** Evidencia de que los usuarios lo pidieron (sesión, fecha) o "Sin mención registrada". */
  mencionado: string
  unidades: string
  exportaciones: ('PDF' | 'Excel')[]
  datosDisponibles: string[]
  faltantes: string[]
}

/** Estado de validación común: ningún documento del prototipo está validado ni autorizado por SAFIN. */
export const ESTADO_VALIDACION = 'Borrador · no validado por SAFIN · cifras de demostración'

const LIBRO_SAFIN = '05 Reporte 2T2026 General (libro trimestral de SAFIN)'

export const CATALOGO_REPORTES: EntradaCatalogo[] = [
  {
    id: 'formato-02',
    nombre: 'Estado de la deuda pública',
    formato: 'Formato 02',
    tipo: 'institucional',
    periodicidad: 'Trimestral (movimientos acumulados de enero al corte)',
    descripcion:
      'Por crédito y clasificación: saldo al 31 de diciembre anterior, endeudamiento, desendeudamiento e intereses acumulados, y saldo al corte. Incluye apartado municipal.',
    ruta: '/reportes/formato-02',
    documentoFuente: `Hoja "Formato 02" · ${LIBRO_SAFIN}`,
    estructura: 'fiel-a-fuente',
    mencionado: 'Sí · Geovanni, validación del 13 oct ("formato 02 de disciplina financiera")',
    unidades: 'Pesos (MXN)',
    exportaciones: ['PDF', 'Excel'],
    datosDisponibles: [
      'Saldo al 31 de diciembre anterior y al corte por crédito',
      'Endeudamiento (disposiciones) y desendeudamiento (amortizaciones) acumulados',
      'Intereses pagados acumulados',
      'Clasificación banca comercial / desarrollo; bonos cupón cero aparte',
      'Apartado municipal con capturas validadas del navegador (simulado)',
    ],
    faltantes: [
      'Confirmar si el "formato 02 de disciplina financiera" es esta hoja interna o el LDF Formato 2',
      'Descuentos y revaluaciones: sin fuente (se muestran "—")',
      'Cotejo de cifras con SAFIN (los datos son de demostración)',
      'Imagen institucional, firmantes y autorización',
    ],
  },
  {
    id: 'formato-01',
    nombre: 'Registro de deuda',
    formato: 'Formato 01',
    tipo: 'institucional',
    periodicidad: 'Mensual en el prototipo · trimestral en SAFIN',
    descripcion:
      'Inventario de créditos con monto contratado, saldo al corte y capital pagado del periodo, por acreedor. Estructura preliminar del prototipo.',
    ruta: '/reportes/formato-01',
    documentoFuente: `Hoja "Formato 01" · ${LIBRO_SAFIN}: "Saldos de deuda inscrita en el Registro de Obligaciones y Empréstitos… al cierre del trimestre"`,
    estructura: 'preliminar',
    mencionado: 'Por confirmar (A04 dejó abierta su periodicidad y columnas)',
    unidades: 'Pesos (MXN)',
    exportaciones: ['PDF', 'Excel'],
    datosDisponibles: [
      'Acreedor, importe original (monto contratado) y saldo insoluto al corte',
      'Capital pagado del periodo',
      'En el modelo, aún no en el formato: tasa de referencia y sobretasa, fecha de suscripción y vencimiento, intereses pagados',
    ],
    faltantes: [
      'Estructura de SAFIN: deudor, número de crédito, tasa, sobretasa, tasa fija, fecha de suscripción, plazo, vencimiento, amortizaciones reales del periodo (capital e intereses), afectación, registro SHCP y porcentaje de afectación',
      'Afectación / fuente de pago y su porcentaje: pendiente en el expediente',
      'Número de crédito y registro SHCP reales (el SRPU del prototipo es simulado)',
      'Periodicidad: el formato de SAFIN es trimestral',
    ],
  },
  {
    id: 'ldf-f2',
    nombre: 'Informe analítico de la deuda pública y otros pasivos',
    formato: 'LDF Formato 2',
    tipo: 'institucional',
    periodicidad: 'Trimestral y Cuenta Pública',
    descripcion: 'Formato de la Ley de Disciplina Financiera: saldo inicial, disposiciones, amortizaciones, ajustes, saldo final, intereses y comisiones por tipo de deuda.',
    documentoFuente: `Hojas "LDF.- F2" y "LDF.- F2 CP" · ${LIBRO_SAFIN}`,
    estructura: 'no-implementado',
    mencionado: 'Posible: "disciplina financiera" puede referirse a este formato (por confirmar)',
    unidades: 'Pesos (MXN)',
    exportaciones: [],
    datosDisponibles: ['Saldo al 31 de diciembre anterior, disposiciones, amortizaciones, saldo final e intereses (mismo modelo que el Formato 02)'],
    faltantes: [
      'Clasificación corto / largo plazo, títulos y valores, arrendamientos y otros pasivos',
      'Comisiones y demás costos (sin dato en el prototipo)',
      'Revaluaciones, reclasificaciones y otros ajustes',
    ],
  },
  {
    id: 'ldf-f3',
    nombre: 'Informe analítico de obligaciones diferentes de financiamientos',
    formato: 'LDF Formato 3',
    tipo: 'institucional',
    periodicidad: 'Trimestral y Cuenta Pública',
    descripcion: 'Asociaciones público-privadas y otras obligaciones distintas de financiamiento.',
    documentoFuente: `Hojas "LDF.- F3" y "LDF.- F3 CP" · ${LIBRO_SAFIN}`,
    estructura: 'no-implementado',
    mencionado: 'Sin mención registrada',
    unidades: 'Pesos (MXN)',
    exportaciones: [],
    datosDisponibles: [],
    faltantes: ['El prototipo no tiene APP ni obligaciones diferentes de financiamiento'],
  },
  {
    id: 'cacecam',
    nombre: 'Obligaciones pagadas o garantizadas con fondos federales',
    formato: 'CACECAM 01–04',
    tipo: 'institucional',
    periodicidad: 'Trimestral',
    descripcion: 'Formatos de transparencia (LGCG): fondo federal, reducción del saldo, relación deuda / PIB estatal y deuda / ingresos propios.',
    documentoFuente: `Hojas "CACECAM 01" a "CACECAM 04" · ${LIBRO_SAFIN}`,
    estructura: 'no-implementado',
    mencionado: 'Sin mención registrada',
    unidades: 'Pesos (MXN) y %',
    exportaciones: [],
    datosDisponibles: ['Saldo al 31 de diciembre anterior y amortizaciones del periodo'],
    faltantes: ['Fondo federal que paga o garantiza y su porcentaje', 'PIB estatal', 'Ingresos propios (devengados)'],
  },
  {
    id: 'transparencia',
    nombre: 'Informe trimestral de transparencia',
    formato: 'Transparencia 01–04',
    tipo: 'institucional',
    periodicidad: 'Trimestral',
    descripcion: 'Endeudamiento neto, intereses de la deuda (devengado y pagado), coberturas financieras e informe de deuda pública.',
    documentoFuente: `Hojas "Transp 01" a "Transp 04" · ${LIBRO_SAFIN}`,
    estructura: 'no-implementado',
    mencionado: 'Sin mención registrada',
    unidades: 'Pesos (MXN)',
    exportaciones: [],
    datosDisponibles: ['Contratación (disposiciones), amortización e intereses pagados por crédito'],
    faltantes: ['Intereses devengados', 'Coberturas financieras (strike, vigencia, calificación)', 'Identificación por número de contrato y registro real'],
  },
  {
    id: 'banobras-01',
    nombre: 'Saldo de deuda pública con el sistema bancario nacional',
    formato: 'Banobras 01',
    tipo: 'institucional',
    periodicidad: 'Por corte',
    descripcion: 'Saldo, monto pendiente de desembolso, plazo, tasa, fuente de pago, garantía, calificación y cobertura por crédito.',
    documentoFuente: `Hoja "Banobras 01" · ${LIBRO_SAFIN}`,
    estructura: 'no-implementado',
    mencionado: 'Sin mención registrada',
    unidades: 'Pesos (MXN)',
    exportaciones: [],
    datosDisponibles: ['Saldo actual, fecha de contratación, plazo restante y tasa'],
    faltantes: ['Monto pendiente de desembolso', 'Fuente de pago y garantía / fideicomiso', 'Calificación del crédito y cobertura de tasa'],
  },
  {
    id: 'ejecutivo',
    nombre: 'Reporte ejecutivo',
    formato: 'Ejecutivo',
    tipo: 'ejecutivo',
    periodicidad: 'A demanda',
    descripcion:
      'Arma un reporte con las gráficas y tablas que elijas (composición, comparativos, resumen del periodo) y descárgalo en PDF o Excel.',
    ruta: '/reportes/ejecutivo',
    documentoFuente: null,
    estructura: 'propio',
    mencionado: 'Sí · Geovanni, 13 oct (reportes ejecutivos sin rehacerlos en Excel)',
    unidades: 'Según cada sección (pesos MXN, %)',
    exportaciones: ['PDF', 'Excel'],
    datosDisponibles: ['Todas las secciones reportables de la plataforma, cada una con su periodo'],
    faltantes: ['Plantilla final, imagen institucional y firmantes autorizados'],
  },
  {
    id: 'operacion-mensual',
    nombre: 'Reporte de operación mensual',
    formato: 'Técnico',
    tipo: 'tecnico',
    periodicidad: 'Por mes operativo',
    descripcion:
      'Resultados del circuito mensual guardados como versiones técnicas: intereses del Estado, intereses y capital solicitados por el banco, diferencias, cobertura, fuentes y pendientes. Información técnica local del prototipo, no validada institucionalmente.',
    ruta: '/reportes/operacion-mensual',
    documentoFuente: null,
    estructura: 'propio',
    mencionado: 'Necesidad de reportabilidad del circuito mensual (IT05); los cuatro reportes institucionales prioritarios siguen sin confirmar con Geovanni y Julia',
    unidades: 'Pesos (MXN)',
    exportaciones: ['PDF', 'Excel'],
    datosDisponibles: ['Versiones técnicas verificadas del historial local (IT04)', 'Caso documental Banamex 120 · junio 2026'],
    faltantes: [
      'Correspondencia con el maestro mensual y la contabilidad (ver matriz de conciliación)',
      'Persistencia institucional, identidad de usuarios y validación de SAFIN',
    ],
  },
]

export const ETIQUETA_ESTRUCTURA: Record<EstructuraReporte, { texto: string; tono: 'success' | 'warning' | 'info' | 'neutral'; icono: string }> = {
  'fiel-a-fuente': { texto: 'Estructura del documento de SAFIN', tono: 'info', icono: 'description' },
  preliminar: { texto: 'Estructura preliminar · no corresponde al formato de SAFIN', tono: 'warning', icono: 'construction' },
  propio: { texto: 'Reporte del prototipo · sin formato oficial', tono: 'neutral', icono: 'dashboard_customize' },
  'no-implementado': { texto: 'Pendiente de definición · no implementado', tono: 'neutral', icono: 'pending' },
}

export const entradaCatalogo = (id: string) => CATALOGO_REPORTES.find((r) => r.id === id)
