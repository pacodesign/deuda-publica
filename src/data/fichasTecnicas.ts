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
]

export function fichaPorId(id: string): FichaTecnica | undefined {
  return FICHAS_TECNICAS.find((f) => f.id === id)
}
