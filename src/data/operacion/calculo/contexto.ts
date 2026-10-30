/**
 * Resolución de contexto: convierte un caso documental o una operación del prototipo (insumos de IT02 +
 * borrador) en un ContextoCalculo, y evalúa la operación por capas (preparación, integridad,
 * verificabilidad, calculabilidad, comparabilidad). La revisión institucional es de IT04.
 */
import { importeMXN, validarFecha, validarImporte } from '@/utils/insumos'
import type { ValoresBancarios } from '../borrador'
import { CAMPOS_BANCARIOS, type InsumosDisposicion } from '../insumos'
import { calcularIntereses, compararIntereses, contextoFinanciero, huellaContexto, requisitosIntereses } from './motor'
import type { CasoDocumental } from './documental'
import { identidadDeCredito } from './identidades'
import { reglaPara } from './reglas'
import { resolverSobretasa, resolverTiie } from './tasas'
import type { Comparacion, ContextoCalculo, ContextoFinanciero, InsumoBancario, InsumoFinanciero, Requisito, ResultadoCalculo } from './tipos'

export function contextoDocumental(caso: CasoDocumental, creditoId: string): ContextoCalculo {
  return {
    naturaleza: 'documental',
    creditoId,
    identidadDocumentalId: caso.identidadDocumentalId,
    disposicion: caso.hoja,
    periodoOperativo: caso.periodoOperativo,
    inicio: caso.estado.inicio,
    fin: caso.estado.fin,
    saldoInicial: caso.estado.saldoInicial,
    tiie: caso.estado.tiie,
    sobretasa: caso.estado.sobretasa,
    diasFuente: caso.estado.dias,
    regla: reglaPara(caso.identidadDocumentalId, caso.hoja, caso.fila),
    ubicacionDocumental: { archivo: caso.archivo, hoja: caso.hoja, fila: caso.fila },
  }
}

const pendiente = (id: string, etiqueta: string, unidad: InsumoFinanciero['unidad'], fuente: string): InsumoFinanciero => ({
  id,
  etiqueta,
  valor: null,
  unidad,
  fuente,
  referencia: null,
  estadoFuente: 'pendiente',
})

/** Insumo de un campo de IT02: solo cuenta si su estado es "con fuente"; lo demás llega como pendiente. */
function desdeCampo(insumos: InsumosDisposicion, id: string, unidad: InsumoFinanciero['unidad']): InsumoFinanciero {
  const c = insumos.periodo.find((x) => x.id === id) ?? insumos.base.find((x) => x.id === id)
  if (!c || c.valor === null || c.estado !== 'disponible-con-fuente') return pendiente(id, c?.etiqueta ?? id, unidad, c?.motivoPendiente ?? 'Sin fuente')
  return { id, etiqueta: c.etiqueta, valor: c.valor, unidad, fuente: c.fuente, referencia: c.referencia, estadoFuente: 'documental' }
}

/** Contexto de la operación del mes con lo que realmente existe; nada se completa con datos de demostración. */
export function contextoOperacion(insumos: InsumosDisposicion): ContextoCalculo {
  const identidad = identidadDeCredito(insumos.creditoId)
  const identidadConfirmada = identidad?.creditoPrototipo?.correspondencia === 'confirmada' ? identidad.id : null
  const fechaTiie = desdeCampo(insumos, 'fechaTiieEstado', 'fecha')
  const tiie = resolverTiie(fechaTiie.valor)
  // Las filas del calendario no están importadas: no se conoce la fila del periodo, así que no hay sobretasa ni regla resolubles.
  const sobretasa = resolverSobretasa(identidadConfirmada, null, null)
  return {
    naturaleza: 'operacion',
    creditoId: insumos.creditoId,
    identidadDocumentalId: identidadConfirmada,
    disposicion: insumos.disposicion.clave,
    periodoOperativo: insumos.mes,
    inicio: desdeCampo(insumos, 'inicioEstado', 'fecha'),
    fin: desdeCampo(insumos, 'finEstado', 'fecha'),
    saldoInicial: desdeCampo(insumos, 'saldoInicialEstado', 'MXN'),
    tiie:
      tiie.estado === 'encontrada'
        ? { id: 'tiie', etiqueta: 'TIIE de referencia', valor: tiie.tasa.valor, unidad: 'porcentaje-anual', fuente: tiie.tasa.fuente, referencia: tiie.tasa.referencia, estadoFuente: 'documental', fechaReferencia: tiie.tasa.fecha }
        : pendiente('tiie', 'TIIE de referencia', 'porcentaje-anual', tiie.motivo),
    sobretasa:
      sobretasa.estado === 'encontrada'
        ? { id: 'sobretasa', etiqueta: 'Sobretasa', valor: sobretasa.sobretasa.valor, unidad: 'puntos-porcentuales', fuente: 'Archivo fuente', referencia: sobretasa.sobretasa.referencia, estadoFuente: 'documental' }
        : pendiente('sobretasa', 'Sobretasa', 'puntos-porcentuales', sobretasa.motivo),
    diasFuente: null,
    regla: null,
    ubicacionDocumental: null,
  }
}

/**
 * Importe del banco capturado en el borrador de esta operación. El texto llega de sessionStorage (no
 * confiable): si no es un importe válido se conserva tal cual para que el comparador lo rechace y la
 * interfaz lo señale, nunca se convierte ni se redondea.
 */
export function bancoDesdeBorrador(
  id: 'interesesBanco' | 'amortizacionBanco',
  etiqueta: string,
  valores: ValoresBancarios,
  contexto: ContextoFinanciero,
): InsumoBancario | null {
  const texto = valores[id]
  if (typeof texto !== 'string' || texto.trim() === '') return null
  return {
    id,
    etiqueta,
    valor: importeMXN(texto) ?? texto,
    unidad: 'MXN',
    concepto: id === 'interesesBanco' ? 'intereses-ordinarios' : 'amortizacion',
    contexto: { ...contexto },
    fuente: 'Captura local (borrador)',
    referencia: null,
    estadoFuente: 'captura-local',
  }
}

export interface EvaluacionOperacion {
  contexto: ContextoCalculo
  preparacion: 'sin-datos' | 'parcial' | 'con-datos'
  integridad: { estado: 'valida' | 'con-errores'; invalidos: string[] }
  identidad: Requisito[]
  verificabilidad: Requisito[]
  calculabilidad: { intereses: 'calculable' | 'bloqueado'; capital: 'pendiente-regla-contractual' }
  comparabilidad: Comparacion['estado']
  /** Confirmación por un usuario autorizado: corresponde a IT04. */
  revisionInstitucional: 'no-disponible'
  /** Requisitos incumplidos, primero los que impiden calcular. */
  bloqueos: Requisito[]
  resultado: ResultadoCalculo
  interesesBanco: InsumoBancario | null
  capitalBanco: InsumoBancario | null
}

/** Evaluación completa de la operación del mes (sustituye al criterio listoParaCalculo de IT02). */
export function evaluarOperacion(insumos: InsumosDisposicion, valores: ValoresBancarios): EvaluacionOperacion {
  const contexto = contextoOperacion(insumos)
  const identidadDoc = identidadDeCredito(insumos.creditoId)
  const textos = Object.values(valores).filter((v) => v)
  const invalidos = CAMPOS_BANCARIOS.filter((c) => {
    const v = valores[c.id]
    return v && (c.tipo === 'importe' ? validarImporte(v) : validarFecha(v)).estado === 'invalido'
  }).map((c) => c.etiqueta)
  const identidad: Requisito[] = [
    {
      id: 'identidad-credito',
      etiqueta: 'Identidad del crédito confirmada',
      cumplido: contexto.identidadDocumentalId !== null,
      bloquea: contexto.identidadDocumentalId === null,
      motivo:
        contexto.identidadDocumentalId !== null
          ? null
          : identidadDoc
            ? `El crédito del prototipo no está confirmado como el financiamiento documental ${identidadDoc.registroShcp}.`
            : 'El crédito del prototipo no tiene una identidad documental (archivo, registro) asociada.',
      fuenteEsperada: contexto.identidadDocumentalId !== null ? null : 'Validación del área (Geovanni) de la correspondencia del crédito',
    },
    {
      id: 'correspondencia',
      etiqueta: 'Correspondencia de la disposición validada',
      cumplido: insumos.correspondencia === 'identificada',
      bloquea: insumos.correspondencia !== 'identificada',
      motivo: insumos.correspondencia === 'identificada' ? null : 'La disposición no tiene correspondencia validada entre archivo fuente y prototipo.',
      fuenteEsperada: insumos.correspondencia === 'identificada' ? null : 'Registro de correspondencias validadas',
    },
  ]
  const verificabilidad = requisitosIntereses(contexto)
  const resultado: ResultadoCalculo = identidad.some((r) => r.bloquea)
    ? { estado: 'bloqueado', requisitos: [...identidad, ...verificabilidad], huella: huellaContexto(contexto) }
    : calcularIntereses(contexto)
  const interesesBanco = bancoDesdeBorrador('interesesBanco', 'Intereses solicitados por el banco', valores, contextoFinanciero(contexto))
  const capitalBanco = bancoDesdeBorrador('amortizacionBanco', 'Amortización solicitada por el banco', valores, contextoFinanciero(contexto))
  return {
    contexto,
    preparacion: textos.length === 0 ? 'sin-datos' : textos.length < 2 ? 'parcial' : 'con-datos',
    integridad: { estado: invalidos.length ? 'con-errores' : 'valida', invalidos },
    identidad,
    verificabilidad,
    calculabilidad: { intereses: resultado.estado === 'calculado' ? 'calculable' : 'bloqueado', capital: 'pendiente-regla-contractual' },
    comparabilidad: compararIntereses(resultado, interesesBanco).estado,
    revisionInstitucional: 'no-disponible',
    bloqueos: [...identidad, ...verificabilidad].filter((r) => r.bloquea),
    resultado,
    interesesBanco,
    capitalBanco,
  }
}
