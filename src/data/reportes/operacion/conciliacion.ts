/**
 * Matriz de correspondencia entre el circuito mensual y las fuentes institucionales (IT05). Declarativa: no
 * mapea datos ni completa formatos. Las ubicaciones citadas son encabezados leídos el 3 nov 2026 (solo texto,
 * sin cifras) de los archivos del área:
 * - Maestro: «02 Pagos Maestro Mes a Mes_validacioncaptura 01_repotes mensuales.xlsm», hojas «Consulta periodos
 *   de pago» (fila 1) y «Actualizar mes a mes» (tabla dinámica por banco e «Identificador», p. ej. «1ra 107.7MDP»).
 * - Contabilidad: «04 Listado de deuda para autorizar y sea ingresado a la Contabilidad Gubern.xlsx», hoja
 *   «DEUDA COMERCIAL» (autorización PRE06 · Secuencia, Folio, Beneficiario, Concepto, Importe; concepto
 *   «AMORTIZACIÓN DE CAPITAL E INTERESES ORDINARIO»; vínculos externos a archivos «CR Banobras»).
 * - Documental: «Crédito BX.xlsm», hojas 120_Primera / 120_Segunda (verificadas en IT02–IT03).
 * Ninguna correspondencia está validada con Geovanni o Julia.
 */

export type EstadoCorrespondencia = 'confirmada-en-fuente' | 'provisional' | 'pendiente-de-mapear' | 'no-aplicable' | 'requiere-validacion-institucional'

/** Nivel de evidencia (no equivalentes entre sí). */
export type NivelEvidencia = 'mapeado-en-codigo' | 'confirmado-en-archivo' | 'validado-con-usuario' | 'pendiente'

export const ETIQUETA_CORRESPONDENCIA: Record<EstadoCorrespondencia, string> = {
  'confirmada-en-fuente': 'Correspondencia confirmada en fuente',
  provisional: 'Correspondencia provisional',
  'pendiente-de-mapear': 'Pendiente de mapear',
  'no-aplicable': 'No aplicable',
  'requiere-validacion-institucional': 'Requiere validación institucional',
}

export const ETIQUETA_NIVEL: Record<NivelEvidencia, string> = {
  'mapeado-en-codigo': 'Mapeado en código',
  'confirmado-en-archivo': 'Confirmado en archivo',
  'validado-con-usuario': 'Validado con usuario',
  pendiente: 'Pendiente',
}

export interface FilaConciliacion {
  concepto: string
  fuenteOperativa: string
  fuenteDocumental: string
  maestro: string
  contable: string
  formato01: string
  formato02: string
  estado: EstadoCorrespondencia
  nivel: NivelEvidencia
  limitacion: string
  validacionRequerida: string
}

const SIN = '—'
const MAESTRO = '«Consulta periodos de pago»'

export const MATRIZ_CONCILIACION: readonly FilaConciliacion[] = [
  {
    concepto: 'Crédito / financiamiento',
    fuenteOperativa: 'Identidad documental del caso (banamex-120-p04-0814128)',
    fuenteDocumental: 'Crédito BX.xlsm / G3 «No. De Registro SHCP»',
    maestro: `${MAESTRO} col. A «Institución Bancaria» (banco, no crédito)`,
    contable: '«DEUDA COMERCIAL» col. D «Beneficiario» (banco)',
    formato01: 'Pendiente: el F01 de SAFIN tiene «Registro SHCP»; el F01 del prototipo es preliminar y no lo incluye',
    formato02: '«Clave RPU» en la estructura; sin mapeo al registro documental',
    estado: 'provisional',
    nivel: 'confirmado-en-archivo',
    limitacion: 'El maestro y la contabilidad identifican al banco, no al crédito; el crédito de demostración bx-120 no está confirmado como el documental.',
    validacionRequerida: 'Confirmar con Geovanni la clave única del financiamiento en maestro y contabilidad.',
  },
  {
    concepto: 'Disposición',
    fuenteOperativa: 'Disposición del caso (hoja 120_Primera / 120_Segunda)',
    fuenteDocumental: 'Crédito BX.xlsm / D8 «Disposición»',
    maestro: `${MAESTRO} col. C «Disposición» y col. K «Identificador» (p. ej. «1ra 107.7MDP»)`,
    contable: SIN,
    formato01: SIN,
    formato02: SIN,
    estado: 'pendiente-de-mapear',
    nivel: 'confirmado-en-archivo',
    limitacion: 'El «Identificador» del maestro es una etiqueta (orden + monto); no se relaciona por similitud de texto.',
    validacionRequerida: 'Tabla de equivalencias validada hoja ↔ identificador del maestro.',
  },
  {
    concepto: 'Periodo operativo',
    fuenteOperativa: 'Mes operativo de la versión técnica',
    fuenteDocumental: SIN,
    maestro: `${MAESTRO} «Fecha de Pago (año / trimestre / mes)»`,
    contable: SIN,
    formato01: 'Corte mensual (prototipo) · trimestral (SAFIN)',
    formato02: 'Trimestral, flujos acumulados de enero al corte',
    estado: 'requiere-validacion-institucional',
    nivel: 'pendiente',
    limitacion: 'El mes operativo no es la fecha de pago ni el corte trimestral; no se suman meses para construir un trimestre.',
    validacionRequerida: 'Definir el criterio de asignación de una revisión mensual al corte de cada formato.',
  },
  {
    concepto: 'Periodo contractual de intereses',
    fuenteOperativa: 'Fechas de inicio y fin del Estado en el snapshot',
    fuenteDocumental: 'Crédito BX.xlsm / G y H (Estado); R y S (Banco)',
    maestro: SIN,
    contable: SIN,
    formato01: SIN,
    formato02: SIN,
    estado: 'no-aplicable',
    nivel: 'confirmado-en-archivo',
    limitacion: 'Dato de cálculo; los formatos no lo reportan.',
    validacionRequerida: SIN,
  },
  {
    concepto: 'Intereses calculados por el Estado',
    fuenteOperativa: 'resultadoEstado del snapshot (motor IT03)',
    fuenteDocumental: 'Crédito BX.xlsm / O «Intereses Ordinarios (Estado)»',
    maestro: 'No identificado: el maestro usa «Intereses Ordinarios (Banco)»',
    contable: 'No identificado',
    formato01: 'Pendiente: el F01 de SAFIN tiene «Intereses»; no se sabe si son calculados o pagados',
    formato02: '«Intereses pagados»: NO equivalente (calculado ≠ pagado)',
    estado: 'pendiente-de-mapear',
    nivel: 'mapeado-en-codigo',
    limitacion: 'Intereses calculados no son intereses pagados.',
    validacionRequerida: 'Definir si algún formato requiere el cálculo del Estado o solo lo pagado.',
  },
  {
    concepto: 'Intereses solicitados por el banco',
    fuenteOperativa: 'insumosBanco.intereses del snapshot',
    fuenteDocumental: 'Crédito BX.xlsm / Z «Intereses Ordinarios (Banco)»',
    maestro: `${MAESTRO} col. G «Intereses Ordinarios (Banco)»`,
    contable: 'Incluido en «Importe» con concepto «AMORTIZACIÓN DE CAPITAL E INTERESES ORDINARIO» (no separable)',
    formato01: SIN,
    formato02: '«Intereses pagados»: requiere confirmar que lo solicitado se pagó',
    estado: 'provisional',
    nivel: 'confirmado-en-archivo',
    limitacion: 'Mismo nombre de columna en libro y maestro; no se verificó que los valores fluyan de uno a otro.',
    validacionRequerida: 'Confirmar el origen del dato del maestro (captura, copia o vínculo).',
  },
  {
    concepto: 'Capital solicitado por el banco',
    fuenteOperativa: 'insumosBanco.capital del snapshot',
    fuenteDocumental: 'Crédito BX.xlsm / Q «Amortización (Banco)»',
    maestro: `${MAESTRO} col. F «Amortización (Banco)»`,
    contable: 'Incluido en «Importe» combinado (capital + intereses)',
    formato01: 'Pendiente: el F01 de SAFIN tiene «Amortizaciones»',
    formato02: '«Desendeudamiento»: requiere validar equivalencia',
    estado: 'provisional',
    nivel: 'confirmado-en-archivo',
    limitacion: 'Capital del banco, sin validación independiente del Estado; «solicitado» no es «contabilizado».',
    validacionRequerida: 'Regla contractual de capital y confirmación del flujo al maestro.',
  },
  {
    concepto: 'Diferencia Estado − Banco',
    fuenteOperativa: 'comparacion.diferencia del snapshot',
    fuenteDocumental: 'Crédito BX.xlsm / AC «Interés (Estado-Banco)»',
    maestro: SIN,
    contable: SIN,
    formato01: SIN,
    formato02: '«Diferencia de conciliación» del F02 es otra cosa (saldo), no esta diferencia',
    estado: 'no-aplicable',
    nivel: 'confirmado-en-archivo',
    limitacion: 'Control interno de revisión; no es un dato de los formatos.',
    validacionRequerida: SIN,
  },
  {
    concepto: 'Saldo',
    fuenteOperativa: 'Saldo inicial (Estado) del snapshot',
    fuenteDocumental: 'Crédito BX.xlsm / M «Saldo Inicial (Estado)»',
    maestro: `${MAESTRO} col. I «Saldo Final (Estado)» (otro momento)`,
    contable: SIN,
    formato01: 'Saldo al corte (prototipo, demostración)',
    formato02: '«Saldo al corte» (existencia en una fecha)',
    estado: 'pendiente-de-mapear',
    nivel: 'confirmado-en-archivo',
    limitacion: 'Saldo inicial del periodo ≠ saldo final ≠ saldo al corte; no se suman existencias de distintos cortes.',
    validacionRequerida: 'Definir qué saldo y a qué fecha alimenta cada formato.',
  },
  {
    concepto: 'Fecha de pago',
    fuenteOperativa: 'No disponible en el snapshot',
    fuenteDocumental: 'Crédito BX.xlsm / C «Fecha de Pago», E «Fecha de Pago Hábil»',
    maestro: `${MAESTRO} col. J «Fecha de Pago»`,
    contable: SIN,
    formato01: SIN,
    formato02: SIN,
    estado: 'pendiente-de-mapear',
    nivel: 'confirmado-en-archivo',
    limitacion: 'No se infiere del mes operativo.',
    validacionRequerida: 'Incorporar el calendario contractual (P1-03).',
  },
  {
    concepto: 'Tasa y sobretasa',
    fuenteOperativa: 'TIIE (con fecha) y sobretasa del snapshot',
    fuenteDocumental: 'Crédito BX.xlsm / K, L; D15, D16; tabla TIIE_28_Banxico',
    maestro: SIN,
    contable: SIN,
    formato01: 'Pendiente: el F01 de SAFIN tiene «Tasa», «Sobretasa», «Tasa fija»; el del prototipo no',
    formato02: SIN,
    estado: 'pendiente-de-mapear',
    nivel: 'confirmado-en-archivo',
    limitacion: 'La vigencia de la nueva sobretasa no está confirmada (P1-06).',
    validacionRequerida: 'Contrato o convenio con vigencias.',
  },
  {
    concepto: 'Versión técnica guardada',
    fuenteOperativa: 'Historial técnico local (IT04)',
    fuenteDocumental: SIN,
    maestro: 'No equivale a una fila del maestro',
    contable: 'No equivale a un registro contable ni a una autorización PRE06',
    formato01: SIN,
    formato02: SIN,
    estado: 'requiere-validacion-institucional',
    nivel: 'pendiente',
    limitacion: 'Registro del prototipo en el navegador; no institucional.',
    validacionRequerida: 'Persistencia institucional, identidad, permisos y procedimiento de revisión (IT04-P1-01..03).',
  },
]
