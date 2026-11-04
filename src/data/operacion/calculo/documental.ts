/**
 * Casos documentales de referencia: filas concretas del Excel del área, leídas el 29 oct 2026 de
 * `Crédito BX.xlsm`, con sus insumos, el resultado del archivo y lo comunicado por el banco. Sirven
 * para reproducir el cálculo y probar el motor. No son la operación del crédito de demostración ni
 * implican validación institucional.
 *
 * Conversión: fechas de Excel (número de serie) → ISO. Los saldos se toman a centavos porque provienen de
 * ROUND(…, 2) en la fila anterior (N = ROUND(M − F, 2)); el binario guardado (p. ej. 77262681.620000005)
 * es la representación de ese valor.
 */
import { congelar } from './canonico'
import { ID_BX120_DOCUMENTAL } from './identidades'
import { REGLA_INTERESES_BX120 } from './reglas'
import { TIIE_DOCUMENTAL, SOBRETASAS_DOCUMENTALES } from './tasas'
import type { ContextoFinanciero, InsumoBancario, InsumoFinanciero, ReglaDocumental, Unidad } from './tipos'

export interface CasoDocumental {
  id: string
  identidadDocumentalId: string
  archivo: string
  hoja: string
  fila: number
  /** Número de disposición como aparece en el registro de hojas del prototipo (expediente.ts). */
  disposicion: string
  periodoOperativo: string
  regla: ReglaDocumental
  estado: {
    inicio: InsumoFinanciero
    fin: InsumoFinanciero
    dias: InsumoFinanciero
    fechaTiie: InsumoFinanciero
    tiie: InsumoFinanciero
    sobretasa: InsumoFinanciero
    saldoInicial: InsumoFinanciero
  }
  /** Contexto financiero del caso: el mismo para el resultado propio y para los importes del banco. */
  contexto: ContextoFinanciero
  banco: {
    amortizacion: InsumoBancario
    intereses: InsumoBancario
    inicio: InsumoFinanciero
    fin: InsumoFinanciero
    fechaTiie: InsumoFinanciero
    saldoInicial: InsumoFinanciero
    saldoFinal: InsumoFinanciero
  }
  /** Lo que el archivo calcula (resultado esperado para las pruebas). */
  esperado: { interesesEstado: InsumoFinanciero; diferenciaIntereses: InsumoFinanciero }
  /** En el archivo, la amortización del Estado (F) toma la del banco (Q): no hay capital independiente. */
  capitalEstadoFormula: string
}

function doc(archivo: string, hoja: string) {
  return (id: string, etiqueta: string, valor: string, unidad: Unidad, celda: string, fuente = archivo): InsumoFinanciero => ({
    id,
    etiqueta,
    valor,
    unidad,
    fuente,
    referencia: `${archivo} / ${hoja} / ${celda}`,
    estadoFuente: 'documental',
  })
}

function tiieDe(fecha: string) {
  const t = TIIE_DOCUMENTAL.find((x) => x.fecha === fecha)!
  return { id: 'tiie', etiqueta: 'TIIE 28 (Estado)', valor: t.valor, unidad: 'porcentaje-anual', fuente: t.fuente, referencia: t.referencia, estadoFuente: 'documental', fechaReferencia: t.fecha } satisfies InsumoFinanciero
}

function sobretasaDe(hoja: string, fila: number) {
  const s = SOBRETASAS_DOCUMENTALES.find((x) => x.hoja === hoja && x.filas.includes(fila))!
  return { id: 'sobretasa', etiqueta: 'Sobretasa', valor: s.valor, unidad: 'puntos-porcentuales', fuente: 'Crédito BX.xlsm', referencia: `Crédito BX.xlsm / ${hoja} / ${s.referencia}`, estadoFuente: 'documental' } satisfies InsumoFinanciero
}

function caso(c: {
  hoja: string
  fila: number
  disposicion: string
  saldo: string
  diasExcel: string
  interesesEstado: string
  diferencia: string
  banco: { amortizacion: string; intereses: string; saldoFinal: string }
}): CasoDocumental {
  const d = doc('Crédito BX.xlsm', c.hoja)
  const f = c.fila
  const contexto: ContextoFinanciero = {
    naturaleza: 'documental',
    creditoId: null,
    identidadDocumentalId: ID_BX120_DOCUMENTAL,
    disposicion: c.hoja,
    periodoOperativo: '2026-06',
  }
  const banco = (concepto: InsumoBancario['concepto'], id: string, etiqueta: string, valor: string, celda: string): InsumoBancario => ({
    ...d(id, etiqueta, valor, 'MXN', celda),
    unidad: 'MXN',
    concepto,
    contexto: { ...contexto },
  })
  return {
    id: `bx120-${c.disposicion.toLowerCase()}-2026-06`,
    identidadDocumentalId: ID_BX120_DOCUMENTAL,
    archivo: 'Crédito BX.xlsm',
    hoja: c.hoja,
    fila: f,
    disposicion: c.disposicion,
    periodoOperativo: contexto.periodoOperativo,
    contexto,
    regla: REGLA_INTERESES_BX120,
    estado: {
      inicio: d('inicio', 'Inicio del periodo (Estado)', '2026-05-26', 'fecha', `G${f}`),
      fin: d('fin', 'Fin del periodo (Estado)', '2026-06-25', 'fecha', `H${f}`),
      dias: d('dias', 'Días del periodo (Estado)', c.diasExcel, 'dias', `I${f}`),
      fechaTiie: d('fechaTiie', 'Fecha de referencia TIIE (Estado)', '2026-05-25', 'fecha', `J${f}`),
      tiie: tiieDe('2026-05-25'),
      sobretasa: sobretasaDe(c.hoja, f),
      saldoInicial: d('saldoInicial', 'Saldo inicial (Estado)', c.saldo, 'MXN', `M${f}`),
    },
    banco: {
      amortizacion: banco('amortizacion', 'amortizacionBanco', 'Amortización solicitada por el banco', c.banco.amortizacion, `Q${f}`),
      intereses: banco('intereses-ordinarios', 'interesesBanco', 'Intereses solicitados por el banco', c.banco.intereses, `Z${f}`),
      inicio: d('inicioBanco', 'Inicio del periodo (banco)', '2026-05-25', 'fecha', `R${f}`),
      fin: d('finBanco', 'Fin del periodo (banco)', '2026-06-25', 'fecha', `S${f}`),
      fechaTiie: d('fechaTiieBanco', 'Fecha de referencia TIIE (banco)', '2026-05-25', 'fecha', `U${f}`),
      saldoInicial: d('saldoInicialBanco', 'Saldo inicial (banco)', c.saldo, 'MXN', `X${f}`),
      saldoFinal: d('saldoFinalBanco', 'Saldo final (banco)', c.banco.saldoFinal, 'MXN', `Y${f}`),
    },
    esperado: {
      interesesEstado: d('interesesEstadoExcel', 'Intereses del Estado en el archivo', c.interesesEstado, 'MXN', `O${f}`),
      diferenciaIntereses: d('diferenciaExcel', 'Diferencia de intereses en el archivo', c.diferencia, 'MXN', `AC${f}`),
    },
    capitalEstadoFormula: `${c.hoja}!F${f} = [Amortización (Banco)] → toma Q${f}`,
  }
}

/** Congelados: ningún consumidor puede alterar la evidencia (lo detectó la prueba N14 del correctivo). */
export const CASOS_DOCUMENTALES: readonly CasoDocumental[] = congelar([
  caso({
    hoja: '120_Primera',
    fila: 158,
    disposicion: 'Primera',
    saldo: '77262681.62',
    diasExcel: '31',
    interesesEstado: '482095.74',
    diferencia: '1.78',
    banco: { amortizacion: '427902.18', intereses: '482093.96', saldoFinal: '76834779.44' },
  }),
  caso({
    hoja: '120_Segunda',
    fila: 155,
    disposicion: 'Segunda',
    saldo: '1236594.37',
    diasExcel: '31',
    interesesEstado: '7715.97',
    diferencia: '0.00',
    banco: { amortizacion: '6848.60', intereses: '7715.97', saldoFinal: '1229745.77' },
  }),
])

/** Casos documentales del periodo para la identidad documental relacionada con un crédito. */
export function casosDocumentalesDe(identidadDocumentalId: string, periodo: string): CasoDocumental[] {
  return CASOS_DOCUMENTALES.filter((c) => c.identidadDocumentalId === identidadDocumentalId && c.periodoOperativo === periodo)
}
