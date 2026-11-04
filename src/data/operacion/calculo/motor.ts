/**
 * Motor de cálculo (IT03): funciones puras, sin acceso a fuentes implícitas. Recibe un contexto ya
 * resuelto, verifica requisitos, ejecuta solo conceptos con regla verificada (hoy: intereses
 * ordinarios), compara con el banco y consolida. Ante cualquier falla crítica no calcula: devuelve los
 * motivos. No calcula capital (no hay regla contractual independiente).
 *
 * Todo importe del banco entra por importeMXN (las reglas de validarImporte de IT02): máximo dos
 * decimales, sin negativos, sin redondear para aceptarlo. Un importe inválido nunca se suma ni se compara.
 */
import { importeMXN, validarFecha } from '@/utils/insumos'
import { huella } from './canonico'
import { normalizarValor } from './normalizacion'
import { aTexto, aTextoExplicativo, comparar, decimal, dividir, entero, multiplicar, redondearExcel, restar, sumar, type Racional } from './decimal'
import { contarDias } from './dias'
import type {
  Comparacion,
  ContextoCalculo,
  ContextoFinanciero,
  InsumoBancario,
  InsumoFinanciero,
  MotivoNoComparable,
  ReglaFinanciera,
  Requisito,
  ResultadoCalculo,
} from './tipos'
import { esReglaSimulada } from './tipos'

const esTasa = (v: string | null) => v !== null && /^\d+(\.\d+)?$/.test(v)
const esFecha = (v: string | null) => v !== null && validarFecha(v).estado === 'valido'
const esImporte = (v: string | null) => importeMXN(v) !== null
/**
 * Un insumo alimenta el cálculo solo si su fuente corresponde a la naturaleza del contexto: documental o
 * captura local fuera de la simulación; configuración DEMO ('simulacion') solo dentro de ella. Nunca se cruzan.
 */
const usable = (i: InsumoFinanciero, c: Pick<ContextoCalculo, 'naturaleza'>) =>
  c.naturaleza === 'simulacion' ? i.estadoFuente === 'simulacion' : i.estadoFuente === 'documental' || i.estadoFuente === 'captura-local'

/** Contexto financiero de un cálculo (lo que debe compartir un importe bancario para compararse). */
export function contextoFinanciero(c: ContextoCalculo): ContextoFinanciero {
  return { naturaleza: c.naturaleza, creditoId: c.creditoId, identidadDocumentalId: c.identidadDocumentalId, disposicion: c.disposicion, periodoOperativo: c.periodoOperativo }
}

/** La regla solo se aplica dentro de su alcance documentado (identidad, hoja y fila), aunque el contexto se haya armado mal. */
export function reglaAplica(regla: ReglaFinanciera | null, c: ContextoCalculo): boolean {
  if (!regla) return false
  // Regla DEMO: solo en simulación y solo para el crédito DEMO que la configuró.
  if (esReglaSimulada(regla)) return c.naturaleza === 'simulacion' && regla.alcance.creditoDemoId === c.creditoId
  // Regla documental: nunca en simulación.
  if (regla.estadoVerificacion !== 'verificada-en-archivo' || c.naturaleza === 'simulacion') return false
  const u = c.ubicacionDocumental
  return (
    c.identidadDocumentalId !== null &&
    regla.alcance.identidadDocumentalId === c.identidadDocumentalId &&
    u !== null &&
    regla.alcance.ubicaciones.some((x) => x.hoja === u.hoja && x.filas.includes(u.fila))
  )
}

/**
 * Insumo en forma canónica: valor normalizado por unidad (si no es válido para su unidad se conserva el
 * texto tal cual, para que el cambio siga detectándose), fuente, referencia y fecha de referencia.
 */
export const insumoCanonico = (i: InsumoFinanciero) => ({
  id: String(i.id),
  valor: i.valor === null ? null : (normalizarValor(i.valor, i.unidad) ?? String(i.valor)),
  unidad: i.unidad,
  fuente: String(i.fuente),
  referencia: i.referencia === null ? null : String(i.referencia),
  estadoFuente: i.estadoFuente,
  fechaReferencia: i.fechaReferencia ? String(i.fechaReferencia) : null,
})

/** Insumos del cálculo de intereses en orden fijo (el mismo que guarda el snapshot). */
export function insumosDelCalculo(c: ContextoCalculo) {
  return [c.saldoInicial, c.inicio, c.fin, ...(c.diasFuente ? [c.diasFuente] : []), c.tiie, c.sobretasa].map(insumoCanonico)
}

export const ubicacionCanonica = (u: ContextoCalculo['ubicacionDocumental']) => (u ? { archivo: String(u.archivo), hoja: String(u.hoja), fila: u.fila } : null)

/** Forma canónica de una regla DEMO (IT07). La documental conserva exactamente su forma anterior (sus huellas no cambian). */
const reglaSimuladaCanonica = (r: Extract<ReglaFinanciera, { estadoVerificacion: 'simulada-para-demostracion' }>) => ({
  id: r.id,
  version: r.version,
  descripcion: r.descripcion,
  plantilla: r.plantilla,
  formula: r.formula,
  baseDias: r.baseDias,
  convencionDias: r.convencionDias,
  tipoTasa: r.tipoTasa,
  tasaIntegrada: r.tasaIntegrada,
  redondeo: { funcion: r.redondeo.funcion, decimales: r.redondeo.decimales, modo: r.redondeo.modo, momento: r.redondeo.momento },
  alcance: { creditoDemoId: r.alcance.creditoDemoId },
  fuenteConfiguracion: r.fuenteConfiguracion,
  fechaEfectiva: r.fechaEfectiva,
  evidencia: [...r.evidencia],
  estadoVerificacion: r.estadoVerificacion,
})

export const reglaCanonica = (r: ReglaFinanciera | null) =>
  r === null
    ? null
    : esReglaSimulada(r)
      ? reglaSimuladaCanonica(r)
      : {
        id: r.id,
        version: r.version,
        descripcion: r.descripcion,
        formulaExcel: r.formulaExcel,
        baseDias: r.baseDias,
        convencionDias: r.convencionDias,
        tasaIntegrada: r.tasaIntegrada,
        redondeo: { funcion: r.redondeo.funcion, decimales: r.redondeo.decimales, modo: r.redondeo.modo, momento: r.redondeo.momento },
        alcance: { identidadDocumentalId: r.alcance.identidadDocumentalId, ubicaciones: r.alcance.ubicaciones.map((u) => ({ hoja: u.hoja, filas: [...u.filas] })) },
        evidencia: [...r.evidencia],
        estadoVerificacion: r.estadoVerificacion,
      }

/**
 * Huella del cálculo propio: todos los insumos de los intereses (con fuente, referencia y fecha de la
 * TIIE), la ubicación documental y la regla completa. Si cambia, el resultado anterior queda desactualizado.
 * No incluye datos del banco: cambiar un importe bancario no obliga a recalcular los intereses propios.
 */
export function huellaContexto(c: ContextoCalculo): string {
  return huellaDeCalculo({ contexto: contextoFinanciero(c), ubicacionDocumental: ubicacionCanonica(c.ubicacionDocumental), insumos: insumosDelCalculo(c), regla: reglaCanonica(c.regla) })
}

/** Huella del cálculo a partir de sus partes canónicas (la usa también la verificación de snapshots guardados). */
export function huellaDeCalculo(partes: { contexto: ContextoFinanciero; ubicacionDocumental: unknown; insumos: unknown[]; regla: unknown }): string {
  const c = partes.contexto
  return huella('calculo', {
    contexto: { naturaleza: c.naturaleza, creditoId: c.creditoId ?? null, identidadDocumentalId: c.identidadDocumentalId ?? null, disposicion: c.disposicion, periodoOperativo: c.periodoOperativo },
    ubicacionDocumental: partes.ubicacionDocumental,
    insumos: partes.insumos,
    regla: partes.regla,
  })
}
export const huellaCalculo = huellaContexto

/** Requisitos para calcular intereses ordinarios. Cada uno dice qué falta, por qué y de dónde debe salir. */
export function requisitosIntereses(c: ContextoCalculo): Requisito[] {
  const r = (id: string, etiqueta: string, cumplido: boolean, motivo: string, fuenteEsperada: string): Requisito => ({
    id,
    etiqueta,
    cumplido,
    motivo: cumplido ? null : motivo,
    fuenteEsperada: cumplido ? null : fuenteEsperada,
    bloquea: !cumplido,
  })
  const insumo = (i: InsumoFinanciero, valido: (v: string | null) => boolean) => usable(i, c) && valido(i.valor)
  const fechasOk = insumo(c.inicio, esFecha) && insumo(c.fin, esFecha)
  const verificada = c.regla?.estadoVerificacion === 'verificada-en-archivo'
  if (c.naturaleza === 'simulacion') {
    // Simulación: cada insumo pendiente trae en `fuente` el motivo concreto y dónde se corrige.
    const motivo = (i: InsumoFinanciero, generico: string) => (i.estadoFuente === 'pendiente' ? i.fuente : generico)
    return [
      r('regla', 'Regla de intereses DEMO configurada', reglaAplica(c.regla, c), 'No hay una regla de intereses DEMO configurada para este crédito.', 'Expediente DEMO · Condiciones financieras'),
      r('saldo', 'Saldo inicial del periodo', insumo(c.saldoInicial, esImporte), motivo(c.saldoInicial, 'Sin saldo inicial del escenario para este periodo.'), 'Escenario DEMO · aplicación simulada del periodo anterior'),
      r('fechas', 'Fechas del periodo contractual', fechasOk, motivo(c.inicio, 'La disposición no tiene calendario DEMO generado.'), 'Expediente DEMO · Calendario'),
      r('dias', 'Días y convención de conteo', fechasOk && c.regla !== null, 'Los días dependen de las fechas del calendario y de la convención configurada.', 'Expediente DEMO · Condiciones financieras'),
      r('tiie', 'Tasa de referencia fechada', insumo(c.tiie, esTasa) && esFecha(c.tiie.fechaReferencia ?? null), motivo(c.tiie, 'Sin tasa de referencia simulada para la fecha del periodo.'), 'Catálogo de TIIE simuladas'),
      r('sobretasa', 'Sobretasa vigente en el periodo', insumo(c.sobretasa, esTasa), motivo(c.sobretasa, 'No hay una sobretasa vigente para el periodo.'), 'Expediente DEMO · Historial de sobretasas'),
    ]
  }
  return [
    r(
      'regla',
      'Regla de cálculo verificada',
      reglaAplica(c.regla, c),
      verificada ? 'La regla verificada no cubre esta identidad, hoja o fila: no se extrapola.' : 'No hay una fórmula verificada para este crédito, disposición y periodo.',
      'Fórmula del Excel del área o del contrato, con hoja y celda',
    ),
    r('saldo', 'Saldo inicial del periodo', insumo(c.saldoInicial, esImporte), c.saldoInicial.estadoFuente === 'demostracion' ? 'Solo hay un saldo de demostración; no se usa.' : 'Sin saldo inicial con fuente para este periodo y disposición.', 'Registro del periodo anterior o calendario del archivo (columna de saldo inicial)'),
    r('fechas', 'Fechas del periodo de intereses', fechasOk, 'Sin calendario contractual para el periodo: no se derivan del mes.', 'Calendario contractual o columnas de inicio y fin del periodo del Estado'),
    r(
      'dias',
      'Días y convención de conteo',
      fechasOk && c.regla !== null,
      'Los días dependen de las fechas y de la convención de la regla (en el mismo libro conviven H − G y H − (G − 1)).',
      'Fórmula de días de la hoja correspondiente',
    ),
    r('tiie', 'TIIE de referencia fechada', insumo(c.tiie, esTasa) && esFecha(c.tiie.fechaReferencia ?? null), c.tiie.estadoFuente === 'demostracion' ? 'La TIIE disponible es la serie ilustrativa del prototipo.' : 'Sin TIIE con fecha y fuente documental.', 'Tabla TIIE_28_Banxico con la fecha de referencia del periodo'),
    r('sobretasa', 'Sobretasa aplicable al periodo', insumo(c.sobretasa, esTasa), 'No se conoce qué sobretasa rige en el periodo.', 'Contrato o convenio modificatorio con su vigencia'),
  ]
}

/** Ejecuta la regla de intereses. No lanza errores a la interfaz: los devuelve estructurados. */
export function calcularIntereses(c: ContextoCalculo): ResultadoCalculo {
  const huella = huellaContexto(c)
  const requisitos = requisitosIntereses(c)
  if (requisitos.some((x) => x.bloquea) || !c.regla) return { estado: 'bloqueado', requisitos, huella }
  try {
    const regla = c.regla
    const fija = esReglaSimulada(regla) && regla.tipoTasa === 'fija'
    const dias = contarDias(c.inicio.valor!, c.fin.valor!, regla.convencionDias)
    if (dias <= 0) return { estado: 'error', mensaje: 'El fin del periodo no es posterior a su inicio.', huella }
    if (c.diasFuente && c.diasFuente.valor !== String(dias)) {
      return {
        estado: 'bloqueado',
        huella,
        requisitos: [
          ...requisitos,
          { id: 'dias-contradiccion', etiqueta: 'Días coherentes con la fuente', cumplido: false, bloquea: true, motivo: `La fuente registra ${c.diasFuente.valor} días y la regla cuenta ${dias}.`, fuenteEsperada: c.diasFuente.referencia },
        ],
      }
    }
    // Tasa integrada = TIIE (% anual) / 100 + sobretasa (puntos porcentuales) / 100. 0.45 pp = 0.0045, no 45 %.
    const tiie = dividir(decimal(c.tiie.valor!), entero(100))
    const sobretasa = dividir(decimal(c.sobretasa.valor!), entero(100))
    const tasa = sumar(tiie, sobretasa)
    const saldo = decimal(importeMXN(c.saldoInicial.valor)!)
    const factor = multiplicar(dividir(tasa, entero(regla.baseDias)), entero(dias))
    const exacto = multiplicar(saldo, factor)
    const valor = redondearExcel(exacto, regla.redondeo.decimales)
    return {
      estado: 'calculado',
      concepto: 'intereses-ordinarios',
      naturaleza: c.naturaleza,
      valor: aTexto(valor, 2),
      moneda: 'MXN',
      regla,
      huella,
      contexto: contextoFinanciero(c),
      insumos: [c.saldoInicial, c.inicio, c.fin, ...(c.diasFuente ? [c.diasFuente] : []), c.tiie, c.sobretasa],
      pasos: [
        { etiqueta: 'Saldo inicial', valor: c.saldoInicial.valor!, detalle: 'MXN' },
        ...(fija
          ? [{ etiqueta: 'Tasa fija', valor: `${c.tiie.valor} %`, detalle: `${aTextoExplicativo(tiie)} en proporción · vigente desde ${c.tiie.fechaReferencia}; no se consulta TIIE` }]
          : [
              { etiqueta: 'TIIE', valor: `${c.tiie.valor} %`, detalle: `${aTextoExplicativo(tiie)} en proporción · fecha de referencia ${c.tiie.fechaReferencia}` },
              { etiqueta: 'Sobretasa', valor: `${c.sobretasa.valor} puntos porcentuales`, detalle: `${aTextoExplicativo(sobretasa)} en proporción` },
            ]),
        { etiqueta: 'Tasa integrada', valor: `${aTextoExplicativo(multiplicar(tasa, entero(100)))} %`, detalle: fija ? `${aTextoExplicativo(tasa)} = tasa fija/100` : `${aTextoExplicativo(tasa)} = TIIE/100 + sobretasa/100` },
        { etiqueta: 'Días', valor: String(dias), detalle: regla.convencionDias === 'fin-menos-inicio-mas-uno' ? `${c.fin.valor} − (${c.inicio.valor} − 1)` : `${c.fin.valor} − ${c.inicio.valor}` },
        { etiqueta: 'Base', valor: String(regla.baseDias), detalle: esReglaSimulada(regla) ? `días por año, según la plantilla DEMO ${regla.plantilla}` : 'días por año, según la fórmula de la regla' },
        { etiqueta: 'Producto exacto', valor: aTextoExplicativo(exacto, 8), detalle: 'saldo × (tasa ÷ base × días), sin redondeo intermedio' },
        { etiqueta: 'Resultado', valor: aTexto(valor, 2), detalle: `${regla.redondeo.funcion}(…, ${regla.redondeo.decimales}), ${regla.redondeo.modo}` },
      ],
    }
  } catch (e) {
    return { estado: 'error', mensaje: e instanceof Error ? e.message : 'Error de cálculo', huella }
  }
}

/** true si el resultado se obtuvo con los mismos insumos que el contexto actual. */
export function resultadoVigente(r: ResultadoCalculo, c: ContextoCalculo): boolean {
  return r.huella === huellaContexto(c)
}

function signo(d: Racional): 'positiva' | 'negativa' | 'cero' {
  const s = comparar(d, entero(0))
  return s === 0 ? 'cero' : s > 0 ? 'positiva' : 'negativa'
}

const LECTURA_NO_COMPARABLE: Record<MotivoNoComparable, string> = {
  'sin-resultado-propio': 'Comparación no disponible: no hay intereses calculados por el Estado.',
  desactualizada: 'Comparación desactualizada: los insumos cambiaron después del cálculo.',
  'pendiente-banco': 'Comparación pendiente: no se ha incorporado el importe bancario.',
  'banco-invalido': 'Comparación no disponible: el importe bancario no tiene un formato monetario válido (máximo dos decimales, sin negativos). No se redondea.',
  'sin-identidad': 'Comparación no disponible: el importe bancario no indica a qué crédito, disposición y periodo pertenece.',
  credito: 'Comparación no disponible: el importe bancario corresponde a otro crédito.',
  'identidad-documental': 'Comparación no disponible: el importe bancario corresponde a otro financiamiento documental.',
  disposicion: 'Comparación no disponible: el importe bancario corresponde a otra disposición.',
  periodo: 'Comparación no disponible: el importe bancario corresponde a otro periodo operativo.',
  naturaleza: 'Comparación no disponible: el importe bancario es de otra naturaleza (documental, captura local o demostración).',
  concepto: 'Comparación no disponible: el importe bancario no es de intereses ordinarios.',
}

/**
 * Compatibilidad de contexto entre el resultado propio y un importe bancario. No exige que las fechas
 * de devengo coincidan (eso es parte de la revisión): sí el mismo crédito o identidad documental, la
 * misma disposición y el mismo mes operativo, y una naturaleza compatible.
 */
export function motivoIncompatibilidad(
  resultado: ContextoFinanciero,
  banco: InsumoBancario,
  conceptoEsperado: InsumoBancario['concepto'] = 'intereses-ordinarios',
): MotivoNoComparable | null {
  const ctx = banco.contexto as Partial<ContextoFinanciero> | undefined
  if (!ctx || !ctx.naturaleza || !ctx.disposicion || !ctx.periodoOperativo) return 'sin-identidad'
  if (ctx.naturaleza === 'documental' ? !ctx.identidadDocumentalId : !ctx.creditoId) return 'sin-identidad'
  if (banco.concepto !== conceptoEsperado) return 'concepto'
  // Documental: el importe del archivo o uno capturado para esa misma revisión documental (contexto
  // documental, misma identidad, disposición y periodo; queda marcado como captura local, no como Excel).
  // Operación: solo la captura de esa operación. Nunca demostración ni pendiente. (IT04, decisión D-01.)
  // Simulación (IT07): solo la solicitud bancaria simulada del mismo crédito DEMO.
  const fuenteCompatible =
    ctx.naturaleza === resultado.naturaleza &&
    (resultado.naturaleza === 'documental'
      ? banco.estadoFuente === 'documental' || banco.estadoFuente === 'captura-local'
      : resultado.naturaleza === 'simulacion'
        ? banco.estadoFuente === 'simulacion'
        : banco.estadoFuente === 'captura-local')
  if (!fuenteCompatible) return 'naturaleza'
  if (resultado.naturaleza === 'documental' && ctx.identidadDocumentalId !== resultado.identidadDocumentalId) return 'identidad-documental'
  if (resultado.naturaleza !== 'documental' && ctx.creditoId !== resultado.creditoId) return 'credito'
  if (ctx.disposicion !== resultado.disposicion) return 'disposicion'
  if (ctx.periodoOperativo !== resultado.periodoOperativo) return 'periodo'
  return null
}

/**
 * Diferencia = Estado − Banco, al centavo y sin tolerancias. Solo compara importes MXN válidos del
 * mismo contexto financiero; ante cualquier incompatibilidad no produce diferencia y dice la causa.
 */
export function compararIntereses(resultado: ResultadoCalculo | null, banco: InsumoBancario | null, vigente = true): Comparacion {
  const noComparable = (motivo: MotivoNoComparable, estadoValor: string | null = null): Comparacion => ({
    concepto: 'intereses-ordinarios',
    estado:
      motivo === 'sin-resultado-propio' || motivo === 'desactualizada' || motivo === 'pendiente-banco' || motivo === 'banco-invalido'
        ? motivo
        : 'incompatible',
    estadoValor,
    // Un importe inválido no se expone como valor bancario.
    bancoValor: banco && motivo !== 'banco-invalido' ? importeMXN(banco.valor) : null,
    diferencia: null,
    signo: null,
    lectura: LECTURA_NO_COMPARABLE[motivo],
    motivo,
    origenBanco: banco ? `${banco.fuente}${banco.referencia ? ` · ${banco.referencia}` : ''}` : null,
    limitaciones: [],
  })
  if (!resultado || resultado.estado !== 'calculado') return noComparable('sin-resultado-propio')
  if (!vigente) return noComparable('desactualizada')
  if (!banco || banco.valor === null || banco.valor.trim() === '') return noComparable('pendiente-banco', resultado.valor)
  const incompatible = motivoIncompatibilidad(resultado.contexto, banco)
  if (incompatible) return noComparable(incompatible, resultado.valor)
  const bancoValor = banco.unidad === 'MXN' ? importeMXN(banco.valor) : null
  if (bancoValor === null) return noComparable('banco-invalido', resultado.valor)
  const d = restar(decimal(resultado.valor), decimal(bancoValor))
  const s = signo(d)
  return {
    concepto: 'intereses-ordinarios',
    estado: 'disponible',
    estadoValor: resultado.valor,
    bancoValor,
    diferencia: aTexto(d, 2),
    signo: s,
    motivo: null,
    origenBanco: `${banco.fuente}${banco.referencia ? ` · ${banco.referencia}` : ''}`,
    lectura:
      s === 'cero'
        ? 'Sin diferencia aritmética en intereses. No implica que el periodo, la tasa, el capital o el pago estén validados.'
        : s === 'positiva'
          ? 'Diferencia encontrada: los intereses del Estado son mayores que los solicitados por el banco. Pendiente de revisión.'
          : 'Diferencia encontrada: los intereses del Estado son menores que los solicitados por el banco. Pendiente de revisión.',
    limitaciones: ['La diferencia compara solo intereses ordinarios.', 'El capital no tiene validación independiente.'],
  }
}

const LECTURA_CAPITAL_NO_COMPARABLE: Partial<Record<MotivoNoComparable, string>> = {
  'sin-resultado-propio': 'Comparación de capital no disponible: no hay capital previsto calculable (esquema de amortización DEMO no configurado o bloqueado).',
  'pendiente-banco': 'Comparación pendiente: la solicitud no incluye capital.',
  'banco-invalido': 'Comparación no disponible: el capital solicitado no tiene un formato monetario válido. No se redondea.',
}

/**
 * Capital previsto por el calendario DEMO contra capital solicitado por el banco (IT07). Mismo criterio que
 * los intereses: diferencia exacta Estado − Banco, sin tolerancias, solo dentro del mismo contexto. Una
 * diferencia cero no implica pago ni autorización.
 */
export function compararCapital(previsto: string | null, banco: InsumoBancario | null, contexto: ContextoFinanciero): Comparacion {
  const base = { concepto: 'amortizacion' as const, limitaciones: ['Compara el capital previsto por el calendario DEMO con el capital solicitado; no implica pago ni aplicación.'] }
  const origenBanco = banco ? `${banco.fuente}${banco.referencia ? ` · ${banco.referencia}` : ''}` : null
  const noComparable = (motivo: MotivoNoComparable): Comparacion => ({
    ...base,
    estado: motivo === 'sin-resultado-propio' || motivo === 'pendiente-banco' || motivo === 'banco-invalido' ? motivo : 'incompatible',
    estadoValor: previsto,
    bancoValor: banco && motivo !== 'banco-invalido' ? importeMXN(banco.valor) : null,
    diferencia: null,
    signo: null,
    motivo,
    origenBanco,
    lectura: LECTURA_CAPITAL_NO_COMPARABLE[motivo] ?? LECTURA_NO_COMPARABLE[motivo].replace('el importe bancario', 'el capital solicitado'),
  })
  if (previsto === null || !/^\d+\.\d{2}$/.test(previsto)) return noComparable('sin-resultado-propio')
  if (!banco || banco.valor === null || banco.valor.trim() === '') return noComparable('pendiente-banco')
  const incompatible = motivoIncompatibilidad(contexto, banco, 'amortizacion')
  if (incompatible) return noComparable(incompatible)
  const bancoValor = importeMXN(banco.valor)
  if (bancoValor === null) return noComparable('banco-invalido')
  const d = restar(decimal(previsto), decimal(bancoValor))
  const s = signo(d)
  return {
    ...base,
    estado: 'disponible',
    estadoValor: previsto,
    bancoValor,
    diferencia: aTexto(d, 2),
    signo: s,
    motivo: null,
    origenBanco,
    lectura:
      s === 'cero'
        ? 'Sin diferencia aritmética en capital. No implica pago ni autorización.'
        : s === 'positiva'
          ? 'Diferencia encontrada: el capital previsto es mayor que el solicitado por el banco. Pendiente de revisión.'
          : 'Diferencia encontrada: el capital previsto es menor que el solicitado por el banco. Pendiente de revisión.',
  }
}

export interface FilaConsolidado {
  disposicion: string
  periodoOperativo: string
  identidad: string
  naturaleza: ContextoFinanciero['naturaleza']
  resultado: ResultadoCalculo | null
  comparacion: Comparacion | null
  /** Texto del banco tal como llegó (no confiable): se valida aquí antes de sumar. */
  capitalBanco: string | null
}

/** Cobertura de un importe agregado: cuántas filas aportan un valor válido y cuáles se excluyen. */
export interface Cobertura {
  validos: number
  total: number
  ausentes: string[]
  invalidos: string[]
  /** Suma solo de importes válidos; null si no hay ninguno (no se muestra un cero). */
  suma: string | null
  estado: 'completo' | 'parcial' | 'no-disponible'
}

export interface Consolidado {
  total: number
  calculadas: number
  completo: boolean
  /** null si ninguna disposición tiene resultado: no se muestra un consolidado en cero. */
  intereses: { estado: string; banco: string | null; diferencia: string | null; comparadas: number } | null
  capitalBanco: Cobertura
  error: string | null
}

function cobertura(filas: { disposicion: string; valor: string | null }[]): Cobertura {
  const ausentes: string[] = []
  const invalidos: string[] = []
  const validos: string[] = []
  for (const f of filas) {
    if (f.valor === null || (typeof f.valor === 'string' && f.valor.trim() === '')) ausentes.push(f.disposicion)
    else {
      const v = importeMXN(f.valor)
      if (v === null) invalidos.push(f.disposicion)
      else validos.push(v)
    }
  }
  return {
    validos: validos.length,
    total: filas.length,
    ausentes,
    invalidos,
    suma: validos.length ? sumaImportes(validos) : null,
    estado: validos.length === 0 ? 'no-disponible' : validos.length === filas.length ? 'completo' : 'parcial',
  }
}

/** Suma solo filas del mismo periodo, identidad y naturaleza; si se mezclan, no consolida. Nunca lanza. */
export function consolidar(filas: FilaConsolidado[]): Consolidado {
  const sinCapital = cobertura([])
  const vacio = { total: filas.length, calculadas: 0, completo: false, intereses: null, capitalBanco: { ...sinCapital, total: filas.length } }
  const claves = new Set(filas.map((f) => `${f.periodoOperativo}|${f.identidad}|${f.naturaleza}`))
  if (claves.size > 1) return { ...vacio, error: 'Las filas combinan periodos, identidades o naturalezas distintas: no se consolidan.' }
  const calculadas = filas.filter((f) => f.resultado?.estado === 'calculado')
  const comparadas = calculadas.filter((f) => f.comparacion?.estado === 'disponible')
  return {
    total: filas.length,
    calculadas: calculadas.length,
    completo: filas.length > 0 && calculadas.length === filas.length,
    intereses: calculadas.length
      ? {
          estado: sumaImportes(calculadas.map((f) => (f.resultado as Extract<ResultadoCalculo, { estado: 'calculado' }>).valor)) ?? '',
          banco: comparadas.length ? sumaImportes(comparadas.map((f) => f.comparacion!.bancoValor!)) : null,
          diferencia: comparadas.length ? sumaImportes(comparadas.map((f) => f.comparacion!.diferencia!)) : null,
          comparadas: comparadas.length,
        }
      : null,
    capitalBanco: cobertura(filas.map((f) => ({ disposicion: f.disposicion, valor: f.capitalBanco }))),
    error: null,
  }
}

/**
 * Suma exacta de importes a centavos (con signo, para diferencias). Devuelve null si alguno no es un
 * importe a centavos: nunca redondea ni lanza.
 */
export function sumaImportes(valores: string[]): string | null {
  if (valores.some((v) => typeof v !== 'string' || !/^-?\d+(\.\d{1,2})?$/.test(v))) return null
  return aTexto(valores.reduce((acc, v) => sumar(acc, decimal(v)), entero(0)), 2)
}
