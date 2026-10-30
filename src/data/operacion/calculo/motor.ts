/**
 * Motor de cálculo (IT03): funciones puras, sin acceso a fuentes implícitas. Recibe un contexto ya
 * resuelto, verifica requisitos, ejecuta solo conceptos con regla verificada (hoy: intereses
 * ordinarios), compara con el banco y consolida. Ante cualquier falla crítica no calcula: devuelve los
 * motivos. No calcula capital (no hay regla contractual independiente).
 */
import { aTexto, aTextoExplicativo, comparar, decimal, dividir, entero, multiplicar, redondearExcel, restar, sumar, type Racional } from './decimal'
import { contarDias } from './dias'
import type { Comparacion, ContextoCalculo, InsumoFinanciero, Requisito, ResultadoCalculo } from './tipos'

const esDecimal = (v: string | null) => v !== null && /^-?\d+(\.\d+)?$/.test(v)
const esFecha = (v: string | null) => v !== null && /^\d{4}-\d{2}-\d{2}$/.test(v)
const usable = (i: InsumoFinanciero) => i.estadoFuente === 'documental' || i.estadoFuente === 'captura-local'

/** Huella de todo lo que alimenta el cálculo: si cambia cualquier insumo o la regla, cambia. */
export function huellaContexto(c: ContextoCalculo): string {
  const v = (i: InsumoFinanciero | null) => (i ? `${i.valor}@${i.estadoFuente}:${i.referencia ?? ''}` : '-')
  return [
    c.naturaleza,
    c.creditoId,
    c.identidadDocumentalId ?? '-',
    c.disposicion,
    c.periodoOperativo,
    v(c.inicio),
    v(c.fin),
    v(c.saldoInicial),
    v(c.tiie),
    v(c.sobretasa),
    v(c.diasFuente),
    c.regla ? `${c.regla.id}#${c.regla.version}` : '-',
  ].join('|')
}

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
  const insumo = (i: InsumoFinanciero, valido: (v: string | null) => boolean) => usable(i) && valido(i.valor)
  const fechasOk = insumo(c.inicio, esFecha) && insumo(c.fin, esFecha)
  return [
    r('regla', 'Regla de cálculo verificada', c.regla?.estadoVerificacion === 'verificada-en-archivo', 'No hay una fórmula verificada para este crédito, disposición y periodo.', 'Fórmula del Excel del área o del contrato, con hoja y celda'),
    r('saldo', 'Saldo inicial del periodo', insumo(c.saldoInicial, esDecimal), c.saldoInicial.estadoFuente === 'demostracion' ? 'Solo hay un saldo de demostración; no se usa.' : 'Sin saldo inicial con fuente para este periodo y disposición.', 'Registro del periodo anterior o calendario del archivo (columna de saldo inicial)'),
    r('fechas', 'Fechas del periodo de intereses', fechasOk, 'Sin calendario contractual para el periodo: no se derivan del mes.', 'Calendario contractual o columnas de inicio y fin del periodo del Estado'),
    r(
      'dias',
      'Días y convención de conteo',
      fechasOk && c.regla !== null,
      'Los días dependen de las fechas y de la convención de la regla (en el mismo libro conviven H − G y H − (G − 1)).',
      'Fórmula de días de la hoja correspondiente',
    ),
    r('tiie', 'TIIE de referencia fechada', insumo(c.tiie, esDecimal), c.tiie.estadoFuente === 'demostracion' ? 'La TIIE disponible es la serie ilustrativa del prototipo.' : 'Sin TIIE con fecha y fuente documental.', 'Tabla TIIE_28_Banxico con la fecha de referencia del periodo'),
    r('sobretasa', 'Sobretasa aplicable al periodo', insumo(c.sobretasa, esDecimal), 'No se conoce qué sobretasa rige en el periodo.', 'Contrato o convenio modificatorio con su vigencia'),
  ]
}

/** Ejecuta la regla de intereses. No lanza errores a la interfaz: los devuelve estructurados. */
export function calcularIntereses(c: ContextoCalculo): ResultadoCalculo {
  const huella = huellaContexto(c)
  const requisitos = requisitosIntereses(c)
  if (requisitos.some((x) => x.bloquea) || !c.regla) return { estado: 'bloqueado', requisitos, huella }
  try {
    const regla = c.regla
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
    const saldo = decimal(c.saldoInicial.valor!)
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
      contexto: { creditoId: c.creditoId, identidadDocumentalId: c.identidadDocumentalId, disposicion: c.disposicion, periodoOperativo: c.periodoOperativo },
      insumos: [c.saldoInicial, c.inicio, c.fin, ...(c.diasFuente ? [c.diasFuente] : []), c.tiie, c.sobretasa],
      pasos: [
        { etiqueta: 'Saldo inicial', valor: c.saldoInicial.valor!, detalle: 'MXN' },
        { etiqueta: 'TIIE', valor: `${c.tiie.valor} %`, detalle: `${aTextoExplicativo(tiie)} en proporción` },
        { etiqueta: 'Sobretasa', valor: `${c.sobretasa.valor} puntos porcentuales`, detalle: `${aTextoExplicativo(sobretasa)} en proporción` },
        { etiqueta: 'Tasa integrada', valor: `${aTextoExplicativo(multiplicar(tasa, entero(100)))} %`, detalle: `${aTextoExplicativo(tasa)} = TIIE/100 + sobretasa/100` },
        { etiqueta: 'Días', valor: String(dias), detalle: regla.convencionDias === 'fin-menos-inicio-mas-uno' ? `${c.fin.valor} − (${c.inicio.valor} − 1)` : `${c.fin.valor} − ${c.inicio.valor}` },
        { etiqueta: 'Base', valor: String(regla.baseDias), detalle: 'días por año, según la fórmula de la regla' },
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

/**
 * Diferencia = Estado − Banco, al centavo y sin tolerancias. Solo compara importes MXN válidos y de
 * naturaleza compatible: un resultado documental solo contra el banco documental; nunca demostración.
 */
export function compararIntereses(resultado: ResultadoCalculo | null, banco: InsumoFinanciero | null, vigente = true): Comparacion {
  const base: Comparacion = {
    concepto: 'intereses-ordinarios',
    estado: 'sin-resultado-propio',
    estadoValor: null,
    bancoValor: banco?.valor ?? null,
    diferencia: null,
    signo: null,
    lectura: 'Comparación no disponible: no hay intereses calculados por el Estado.',
    origenBanco: banco ? `${banco.fuente}${banco.referencia ? ` · ${banco.referencia}` : ''}` : null,
    limitaciones: [],
  }
  if (!resultado || resultado.estado !== 'calculado') return base
  if (!vigente) return { ...base, estado: 'desactualizada', lectura: 'Comparación desactualizada: los insumos cambiaron después del cálculo.' }
  const conEstado = { ...base, estadoValor: resultado.valor }
  if (!banco || banco.valor === null || banco.valor === '') return { ...conEstado, estado: 'pendiente-banco', lectura: 'Comparación pendiente: no se ha incorporado el importe bancario.' }
  if (banco.unidad !== 'MXN' || !esDecimal(banco.valor) || banco.valor.startsWith('-'))
    return { ...conEstado, estado: 'banco-invalido', lectura: 'Comparación no disponible: el importe bancario no tiene un formato válido.' }
  if (banco.estadoFuente === 'demostracion' || banco.estadoFuente === 'pendiente' || (resultado.naturaleza === 'documental') !== (banco.estadoFuente === 'documental'))
    return { ...conEstado, estado: 'incompatible', lectura: 'Comparación no disponible: el importe bancario es de otra naturaleza (documental, captura o demostración).' }
  const d = restar(decimal(resultado.valor), redondearExcel(decimal(banco.valor), 2))
  const s = signo(d)
  return {
    ...conEstado,
    estado: 'disponible',
    diferencia: aTexto(d, 2),
    signo: s,
    lectura:
      s === 'cero'
        ? 'Sin diferencia aritmética en intereses. No implica que el periodo, la tasa, el capital o el pago estén validados.'
        : s === 'positiva'
          ? 'Diferencia encontrada: los intereses del Estado son mayores que los solicitados por el banco. Pendiente de revisión.'
          : 'Diferencia encontrada: los intereses del Estado son menores que los solicitados por el banco. Pendiente de revisión.',
    limitaciones: ['La diferencia compara solo intereses ordinarios.', 'El capital no tiene validación independiente.'],
  }
}

export interface FilaConsolidado {
  disposicion: string
  periodoOperativo: string
  identidad: string
  naturaleza: 'documental' | 'operacion'
  resultado: ResultadoCalculo | null
  comparacion: Comparacion | null
  capitalBanco: string | null
}

export interface Consolidado {
  total: number
  calculadas: number
  completo: boolean
  /** null si ninguna disposición tiene resultado: no se muestra un consolidado en cero. */
  intereses: { estado: string; banco: string | null; diferencia: string | null; comparadas: number } | null
  capitalBanco: string | null
  error: string | null
}

/** Suma solo filas del mismo periodo, identidad y naturaleza; si se mezclan, no consolida. */
export function consolidar(filas: FilaConsolidado[]): Consolidado {
  const vacio = { total: filas.length, calculadas: 0, completo: false, intereses: null, capitalBanco: null }
  const claves = new Set(filas.map((f) => `${f.periodoOperativo}|${f.identidad}|${f.naturaleza}`))
  if (claves.size > 1) return { ...vacio, error: 'Las filas combinan periodos, identidades o naturalezas distintas: no se consolidan.' }
  const calculadas = filas.filter((f) => f.resultado?.estado === 'calculado')
  const comparadas = calculadas.filter((f) => f.comparacion?.estado === 'disponible')
  const suma = (vals: string[]) => aTexto(vals.reduce((acc, v) => sumar(acc, decimal(v)), entero(0)), 2)
  const capitales = filas.map((f) => f.capitalBanco).filter((v): v is string => v !== null && esDecimal(v))
  return {
    total: filas.length,
    calculadas: calculadas.length,
    completo: filas.length > 0 && calculadas.length === filas.length,
    intereses: calculadas.length
      ? {
          estado: suma(calculadas.map((f) => (f.resultado as Extract<ResultadoCalculo, { estado: 'calculado' }>).valor)),
          banco: comparadas.length ? suma(comparadas.map((f) => f.comparacion!.bancoValor!)) : null,
          diferencia: comparadas.length ? suma(comparadas.map((f) => f.comparacion!.diferencia!)) : null,
          comparadas: comparadas.length,
        }
      : null,
    capitalBanco: capitales.length ? suma(capitales) : null,
    error: null,
  }
}

/** Suma exacta de importes en texto decimal (p. ej. totales de referencia del archivo). */
export function sumaImportes(valores: string[]): string {
  return aTexto(valores.reduce((acc, v) => sumar(acc, decimal(v)), entero(0)), 2)
}
