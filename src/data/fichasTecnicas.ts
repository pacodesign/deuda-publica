/**
 * Fichas técnicas de los indicadores que muestra el prototipo. Son una propuesta
 * basada en las reglas de cálculo del handover (07_reglas_de_calculo.md) y en la
 * validación del 13 oct; ninguna está validada por SAFIN.
 */

export type TipoIndicador = 'Existencia' | 'Flujo' | 'Tasa' | 'Proporción' | 'Variación' | 'Conteo'

export interface FichaTecnica {
  id: string
  nombre: string
  tipo: TipoIndicador
  definicion: string
  formula: string
  unidad: string
  fuente: string
  periodicidad: string
  /** Cómo se comporta al elegir un periodo (mes, trimestre, año, rango). */
  reglaPeriodo: string
  notas: string[]
  referencia: string
  estado: string
}

const ESTADO = 'Propuesta · pendiente de validación SAFIN'
const ESTADO_SDA = 'Definición normativa; valores publicados por SHCP · umbrales por confirmar (P-01) · interpretación pendiente de validación SAFIN'
const UMBRALES =
  'Umbrales de referencia según el Reglamento (vía notas del CEFP): ind1 ≤ 100 % bajo, ≤ 200 % medio; ind2 ≤ 7.5 % bajo, ≤ 15 % medio; ind3 ≤ 7.5 % bajo, ≤ 12.5 % medio. Pendientes de confirmar con la metodología vigente; el prototipo no calcula semáforo propio.'
const FUENTE_PROTOTIPO = 'Archivos Excel por acreedor (F1): pagos por disposición. En el prototipo, datos simulados.'

export const FICHAS_TECNICAS: FichaTecnica[] = [
  {
    id: 'saldo-insoluto',
    nombre: 'Saldo insoluto al cierre',
    tipo: 'Existencia',
    definicion: 'Capital pendiente de pago de la deuda pública al cierre del corte.',
    formula: 'saldo(t) = Σ saldo posterior al último pago ≤ t de cada disposición\n(bono cupón cero: valor dispuesto hasta su vencimiento)',
    unidad: 'Pesos (MXN)',
    fuente: FUENTE_PROTOTIPO,
    periodicidad: 'Mensual (corte al último día del mes)',
    reglaPeriodo: 'Se toma del último mes cerrado del periodo. Nunca se suma entre meses.',
    notas: ['Si el periodo está incompleto, se usa el último cierre disponible y se indica.'],
    referencia: '07_reglas_de_calculo.md §7 · validación 13 oct',
    estado: ESTADO,
  },
  {
    id: 'amortizaciones-periodo',
    nombre: 'Amortizaciones de capital del periodo',
    tipo: 'Flujo',
    definicion: 'Capital pagado en los meses del periodo seleccionado.',
    formula: 'amortización(periodo) = Σ capital pagado en cada mes del periodo con corte disponible',
    unidad: 'Pesos (MXN)',
    fuente: FUENTE_PROTOTIPO,
    periodicidad: 'Mensual; acumulable por trimestre, año o rango',
    reglaPeriodo: 'Suma de los meses del periodo. Un trimestre = suma de sus tres meses.',
    notas: ['Se reporta por separado de intereses; no se presenta como "servicio de la deuda" sumado.'],
    referencia: '07_reglas_de_calculo.md §7 · validación 13 oct',
    estado: ESTADO,
  },
  {
    id: 'intereses-periodo',
    nombre: 'Intereses pagados del periodo',
    tipo: 'Flujo',
    definicion: 'Intereses pagados en los meses del periodo seleccionado.',
    formula: 'intereses(periodo) = Σ intereses pagados en cada mes del periodo\ninterés del mes = saldo inicial × (TIIE + sobretasa vigente) × días / 360',
    unidad: 'Pesos (MXN)',
    fuente: FUENTE_PROTOTIPO,
    periodicidad: 'Mensual; acumulable por trimestre, año o rango',
    reglaPeriodo: 'Suma de los meses del periodo.',
    notas: [
      'El prototipo aproxima con tasa anual / 12 en lugar de días / 360.',
      'Usa la sobretasa vigente en cada mes según el historial del crédito.',
    ],
    referencia: '07_reglas_de_calculo.md §2',
    estado: ESTADO,
  },
  {
    id: 'creditos-activos',
    nombre: 'Créditos activos',
    tipo: 'Conteo',
    definicion: 'Número de créditos con estatus vigente o próximo a vencer al corte.',
    formula: 'activos(t) = # créditos con saldo > 0 o sin llegar a su vencimiento en t',
    unidad: 'Créditos',
    fuente: FUENTE_PROTOTIPO,
    periodicidad: 'Mensual',
    reglaPeriodo: 'Al mismo corte que el saldo.',
    notas: ['"Próximo a vencer" = 6 meses o menos para el vencimiento (supuesto del prototipo).'],
    referencia: 'Prototipo',
    estado: ESTADO,
  },
  {
    id: 'tasa-integrada',
    nombre: 'Tasa integrada vigente',
    tipo: 'Tasa',
    definicion: 'Tasa anual que aplica a un crédito a tasa variable en un corte: referencia más sobretasa vigente en esa fecha.',
    formula: 'tasa_vigente(t) = TIIE 28 del mes t + sobretasa vigente en t',
    unidad: '% anual',
    fuente: 'TIIE: Banxico (en el prototipo, tabla simulada). Sobretasa: contrato y convenios (F9).',
    periodicidad: 'Mensual',
    reglaPeriodo: 'Valor del último mes del periodo. Al consultar un corte histórico se usa la sobretasa vigente entonces.',
    notas: ['Los bonos cupón cero no tienen tasa variable periódica.', 'Los cambios de sobretasa del prototipo son ilustrativos.'],
    referencia: '07_reglas_de_calculo.md §8 · diccionario valido_desde / valido_hasta',
    estado: ESTADO,
  },
  {
    id: 'participacion',
    nombre: 'Participación en el saldo total',
    tipo: 'Proporción',
    definicion: 'Peso de un acreedor, tipo de banca, tipo de financiamiento o crédito dentro del saldo insoluto total.',
    formula: 'participación(x, t) = saldo(x, t) / saldo total(t) × 100',
    unidad: '% del saldo total',
    fuente: FUENTE_PROTOTIPO,
    periodicidad: 'Mensual',
    reglaPeriodo: 'Al corte de saldo del periodo.',
    notas: ['La suma de participaciones es 100 % (puede variar por redondeo).'],
    referencia: 'Validación 13 oct (gráficas de composición)',
    estado: ESTADO,
  },
  {
    id: 'variacion-saldo-dic',
    nombre: 'Variación del saldo vs diciembre anterior',
    tipo: 'Variación',
    definicion: 'Cambio del saldo insoluto entre el cierre de diciembre del año anterior y el corte actual.',
    formula: 'variación = saldo(t) − saldo(diciembre del año anterior)\nvariación % = variación / saldo(diciembre anterior) × 100',
    unidad: 'Pesos (MXN) y %',
    fuente: FUENTE_PROTOTIPO,
    periodicidad: 'Mensual',
    reglaPeriodo: 'Usa el corte de saldo del periodo y diciembre del año anterior a ese corte.',
    notas: ['Variación nominal; la variación real con INPC queda para la iteración B.'],
    referencia: '07_reglas_de_calculo.md §7',
    estado: ESTADO,
  },
  {
    id: 'tasa-promedio-ponderada',
    nombre: 'Tasa promedio ponderada de la cartera',
    tipo: 'Tasa',
    definicion: 'Tasa vigente de los créditos a tasa variable, ponderada por su saldo insoluto al cierre del periodo.',
    formula: 'tasa_promedio(t) = Σ (saldo_insoluto × tasa_vigente) / Σ saldo_insoluto\n(solo créditos a tasa variable con saldo > 0)',
    unidad: '% anual',
    fuente: FUENTE_PROTOTIPO,
    periodicidad: 'Mensual; se reporta al cierre de cada trimestre o año',
    reglaPeriodo: 'Se calcula con los saldos y tasas del último cierre del periodo; no se promedia entre meses.',
    notas: ['Si falta la TIIE del mes de cierre, no se calcula (no se repite el último valor).'],
    referencia: '07_reglas_de_calculo.md §8',
    estado: ESTADO,
  },
  {
    id: 'sobretasa-promedio',
    nombre: 'Sobretasa promedio ponderada',
    tipo: 'Tasa',
    definicion: 'Sobretasa vigente de los créditos a tasa variable, ponderada por saldo al cierre.',
    formula: 'sobretasa_promedio(t) = Σ (saldo_insoluto × sobretasa_vigente) / Σ saldo_insoluto',
    unidad: 'Puntos porcentuales',
    fuente: 'Contratos y convenios (F9); en el prototipo, historial ilustrativo.',
    periodicidad: 'Mensual; al cierre de cada periodo',
    reglaPeriodo: 'Usa la sobretasa vigente al cierre, según su historial con fechas de vigencia.',
    notas: ['Los cambios de sobretasa dentro del periodo se listan en la tabla por crédito.'],
    referencia: '07_reglas_de_calculo.md §8',
    estado: ESTADO,
  },
  {
    id: 'tasa-implicita',
    nombre: 'Tasa implícita anualizada (estimación)',
    tipo: 'Tasa',
    definicion: 'Costo observado de los intereses pagados frente al saldo promedio del periodo, expresado como tasa anual. Es una estimación para contrastar con la tasa contractual.',
    formula: 'tasa_implícita = intereses_pagados / saldo_promedio × (12 / meses_del_periodo) × 100\nsaldo_promedio = promedio del saldo al inicio de cada mes (cierre del mes + capital pagado en el mes)',
    unidad: '% anual (estimación)',
    fuente: FUENTE_PROTOTIPO,
    periodicidad: 'Por trimestre o año',
    reglaPeriodo: 'Se anualiza con los meses que tiene el periodo; en periodos parciales usa solo los meses con corte.',
    notas: [
      'Es una extrapolación a base anual: no es una tasa pactada ni un dato oficial.',
      'Refleja la tasa promedio del periodo: si la TIIE bajó durante el periodo, queda por encima de la tasa vigente al cierre (y al revés si subió).',
      'Solo créditos a tasa variable; sin pagos en el periodo no se calcula.',
      'No incluye comisiones (sin dato en el prototipo).',
    ],
    referencia: 'Propuesta del prototipo (B03)',
    estado: ESTADO,
  },
  {
    id: 'sda-ind1',
    nombre: 'Sistema de Alertas · Indicador 1 (DyO / ILD)',
    tipo: 'Proporción',
    definicion: 'Deuda pública y obligaciones sobre ingresos de libre disposición (LDF art. 44; Reglamento del Sistema de Alertas).',
    formula: 'ind1 = deuda y obligaciones al cierre del trimestre / ILD de los últimos doce meses × 100',
    unidad: '% de los ILD',
    fuente: 'SHCP · Sistema de Alertas (F4): archivo de resultados y archivo de variables de la entidad.',
    periodicidad: 'Trimestral (seguimiento) y Cuenta Pública (vinculante)',
    reglaPeriodo: 'Se muestra la medición publicada del trimestre; no se calcula para meses sueltos.',
    notas: [
      UMBRALES,
      'Entes distintos de la administración centralizada se computan con factor 0.5 (nota del archivo de variables de SHCP).',
      'Bono cupón cero: SHCP reporta el saldo neto e informa el valor nominal en observaciones (relevante para el pendiente P-02).',
    ],
    referencia: '07_reglas_de_calculo.md §5–6 · 10_supuestos_y_pendientes.md P-01, P-02, P-04',
    estado: ESTADO_SDA,
  },
  {
    id: 'sda-ind2',
    nombre: 'Sistema de Alertas · Indicador 2 (SDyPI / ILD)',
    tipo: 'Proporción',
    definicion: 'Servicio de la deuda y de obligaciones sobre ingresos de libre disposición.',
    formula: 'ind2 = (amortizaciones + intereses + comisiones + otros gastos, doce meses) / ILD de doce meses × 100',
    unidad: '% de los ILD',
    fuente: 'SHCP · Sistema de Alertas (F4).',
    periodicidad: 'Trimestral y Cuenta Pública',
    reglaPeriodo: 'Medición publicada del trimestre; flujos de los cuatro trimestres que terminan en él.',
    notas: [UMBRALES, 'Las amortizaciones anticipadas se excluyen; el trato de los refinanciamientos está por confirmar (P-03).'],
    referencia: '07_reglas_de_calculo.md §5–6 · P-01, P-03, P-04',
    estado: ESTADO_SDA,
  },
  {
    id: 'sda-ind3',
    nombre: 'Sistema de Alertas · Indicador 3 (OCPyPC / IT)',
    tipo: 'Proporción',
    definicion: 'Obligaciones a corto plazo y proveedores y contratistas, menos efectivo, sobre ingresos totales.',
    formula: 'ind3 = (obligaciones de corto plazo + proveedores y contratistas − efectivo, bancos e inversiones temporales) / ingresos totales de doce meses × 100',
    unidad: '% de los ingresos totales',
    fuente: 'SHCP · Sistema de Alertas (F4).',
    periodicidad: 'Trimestral y Cuenta Pública',
    reglaPeriodo: 'Medición publicada del trimestre.',
    notas: [UMBRALES, 'Un valor negativo significa que el efectivo supera las obligaciones de corto plazo.'],
    referencia: '07_reglas_de_calculo.md §5–6 · P-01, P-04',
    estado: ESTADO_SDA,
  },
]

export function fichaPorId(id: string): FichaTecnica | undefined {
  return FICHAS_TECNICAS.find((f) => f.id === id)
}
