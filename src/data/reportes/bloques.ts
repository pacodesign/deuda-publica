/**
 * Bloques reportables: cada gráfica o tabla que puede ir a un reporte se describe
 * aquí una sola vez. La pantalla, la vista previa, el PDF y el Excel leen la misma
 * tabla, así que sus cifras son iguales por construcción.
 */
import {
  composicionPorCategoria,
  DISPONIBILIDAD,
  resumenPeriodo,
  type DesgloseItem,
} from '../queries'
import {
  composicionAcreedorConCreditos,
  composicionPorTipoFinanciamiento,
  comparativoSaldoAnioAnterior,
} from '../composicion'
import { monthLabel } from '@/utils/dates'
import { costoPorCredito, serieCosto, type Granularidad } from '../costo'
import {
  SUPUESTOS_FIJOS,
  SUPUESTOS_INICIALES,
  idBloqueProyeccion,
  leerIdBloqueProyeccion,
  proyectar,
  type SupuestosProyeccion,
} from '../proyeccion'
import {
  ENTIDAD_PROPIA,
  ETIQUETA_RANGO,
  ETIQUETA_RESULTADO,
  INDICADORES_SDA,
  etiquetaPeriodoSda,
  fuenteMedicion,
  medicionPublicada,
  periodoSdaParaCorte,
  reproducirCampeche,
} from '../sda'
import {
  ENTIDADES_INICIALES,
  comparativoIndicador,
  explicacionRelativa,
  idBloqueComparativo,
  leerIdBloqueComparativo,
  posicionDe,
  type NumeroIndicador,
} from '../sda/comparativo'
import { resolverPeriodo, type Periodo } from '@/utils/periodos'

/** 'tasa' = % anual con dos decimales (tasas de interés); 'porcentaje' = participaciones con uno. */
export type TipoCelda = 'texto' | 'moneda' | 'porcentaje' | 'decimal' | 'tasa'
export type Celda = string | number | null

export interface ColumnaBloque {
  header: string
  tipo: TipoCelda
}

export interface FilaBloque {
  celdas: Celda[]
  /** 1 = fila de detalle (p. ej. crédito dentro de un acreedor). */
  nivel?: 0 | 1
}

export interface TablaBloque {
  columnas: ColumnaBloque[]
  filas: FilaBloque[]
  total?: Celda[]
}

export interface BloqueReporte {
  id: string
  titulo: string
  subtitulo: string
  etiquetaPeriodo: string
  corte: string
  tabla: TablaBloque
  notas: string[]
}

export interface DefinicionBloque {
  id: string
  titulo: string
  tieneGrafica: boolean
}

export const BLOQUES_DISPONIBLES: DefinicionBloque[] = [
  { id: 'resumen-periodo', titulo: 'Resumen del periodo', tieneGrafica: false },
  { id: 'composicion-banca', titulo: 'Participación por tipo de banca', tieneGrafica: true },
  { id: 'composicion-financiamiento', titulo: 'Participación por tipo de financiamiento', tieneGrafica: true },
  { id: 'composicion-acreedor', titulo: 'Participación por acreedor y crédito', tieneGrafica: true },
  { id: 'composicion-banca|dona', titulo: 'Participación por tipo de banca · circular', tieneGrafica: true },
  { id: 'composicion-acreedor|dona', titulo: 'Participación por acreedor y crédito · circular', tieneGrafica: true },
  { id: 'comparativo-saldo-anio-anterior', titulo: 'Saldo a diciembre anterior vs saldo al corte', tieneGrafica: true },
  { id: 'sda-indicadores', titulo: 'Sistema de Alertas · indicadores de Campeche', tieneGrafica: false },
  { id: 'costo-cartera-trimestre', titulo: 'Costo financiero de la cartera · trimestral', tieneGrafica: true },
  { id: 'costo-cartera-anio', titulo: 'Costo financiero de la cartera · anual', tieneGrafica: true },
  { id: 'costo-creditos', titulo: 'Costo financiero por crédito', tieneGrafica: true },
  { id: idBloqueProyeccion(SUPUESTOS_INICIALES), titulo: 'Proyección de pagos · SIMULACIÓN (supuestos iniciales)', tieneGrafica: true },
  ...([1, 2, 3] as NumeroIndicador[]).map((n) => ({
    id: idBloqueComparativo(n, ENTIDADES_INICIALES),
    titulo: `Comparativo estatal · Indicador ${n}`,
    tieneGrafica: true,
  })),
]

const NOTA_OBSERVADO =
  'Capital, intereses, saldos y tasas vigentes corresponden al histórico simulado (datos de demostración). La tasa implícita anualizada es una estimación expresada en %: intereses pagados / saldo promedio × 12 / meses del periodo × 100.'
const NOTA_COMISIONES = 'Comisiones: sin dato en el prototipo (no se presentan como cero).'

/** Serie de costo de la cartera hasta el cierre del periodo elegido. */
function bloqueCostoCartera(granularidad: Granularidad, periodo: Periodo): BloqueReporte | null {
  const corte = resolverPeriodo(periodo, DISPONIBILIDAD).corteSaldo
  if (!corte) return null
  const filas = serieCosto(granularidad).filter((f) => f.corteCierre <= corte)
  if (filas.length === 0) return null
  const parciales = filas.filter((f) => f.parcial).map((f) => f.etiqueta)
  return {
    id: `costo-cartera-${granularidad}`,
    titulo: `Costo financiero de la cartera · ${granularidad === 'anio' ? 'anual' : 'trimestral'}`,
    subtitulo: `Pesos (MXN) y % anual · hasta ${monthLabel(corte).toLowerCase()}`,
    etiquetaPeriodo: `${filas[0].etiqueta} a ${filas[filas.length - 1].etiqueta}`,
    corte,
    tabla: {
      columnas: [
        { header: 'Periodo', tipo: 'texto' },
        { header: 'Capital pagado (MXN)', tipo: 'moneda' },
        { header: 'Intereses pagados (MXN)', tipo: 'moneda' },
        { header: 'Comisiones (MXN)', tipo: 'moneda' },
        { header: 'Saldo al cierre (MXN)', tipo: 'moneda' },
        { header: 'Tasa prom. ponderada (%)', tipo: 'tasa' },
        { header: 'Sobretasa prom. (pp)', tipo: 'decimal' },
        { header: 'Tasa implícita anualizada · estimación (%)', tipo: 'tasa' },
        { header: 'Estado', tipo: 'texto' },
      ],
      filas: filas.map((f) => ({
        celdas: [
          f.etiqueta,
          f.capital,
          f.intereses,
          f.comisiones,
          f.saldoCierre,
          f.tasaPromedioPonderada,
          f.sobretasaPromedioPonderada,
          f.tasaImplicitaAnualizada,
          f.parcial ? `Parcial (${f.meses.length} meses)` : 'Completo',
        ] as Celda[],
      })),
      total: [
        'Suma de flujos',
        filas.reduce((s, f) => s + f.capital, 0),
        filas.reduce((s, f) => s + f.intereses, 0),
        null,
        '—',
        '—',
        '—',
        '—',
        '',
      ],
    },
    notas: [
      NOTA_OBSERVADO,
      NOTA_COMISIONES,
      'Saldos y tasas son al cierre de cada periodo y no se suman; la fila final suma solo flujos.',
      ...(parciales.length ? [`Periodos parciales: ${parciales.join(', ')}.`] : []),
    ],
  }
}

/** Costo por crédito en el periodo elegido. */
function bloqueCostoCreditos(periodo: Periodo): BloqueReporte | null {
  const r = resolverPeriodo(periodo, DISPONIBILIDAD)
  if (!r.corteSaldo) return null
  const filas = costoPorCredito(periodo)
  const tasa = (v: number | null, estado: string): Celda => (estado === 'no-aplica' ? 'No aplica' : v)
  return {
    id: 'costo-creditos',
    titulo: 'Costo financiero por crédito',
    subtitulo: `Flujos del periodo y tasas vigentes al cierre de ${monthLabel(r.corteSaldo).toLowerCase()}`,
    etiquetaPeriodo: r.etiqueta,
    corte: r.corteSaldo,
    tabla: {
      columnas: [
        { header: 'Crédito', tipo: 'texto' },
        { header: 'Disposiciones', tipo: 'texto' },
        { header: 'Capital pagado (MXN)', tipo: 'moneda' },
        { header: 'Intereses pagados (MXN)', tipo: 'moneda' },
        { header: 'Comisiones (MXN)', tipo: 'moneda' },
        { header: 'Referencia', tipo: 'texto' },
        { header: 'TIIE al cierre (%)', tipo: 'tasa' },
        { header: 'Sobretasa vigente (pp)', tipo: 'decimal' },
        { header: 'Tasa integrada (%)', tipo: 'tasa' },
        { header: 'Tasa implícita · estimación (%)', tipo: 'tasa' },
        { header: 'Cambios en el periodo', tipo: 'texto' },
      ],
      filas: filas.map((f) => ({
        celdas: [
          f.nombre,
          String(f.disposiciones),
          f.capital,
          f.intereses,
          f.comisiones,
          f.referencia,
          tasa(f.tiie, f.estadoTasa),
          tasa(f.sobretasa, f.estadoTasa),
          tasa(f.tasaIntegrada, f.estadoTasa),
          f.estadoTasa === 'no-aplica' ? 'No aplica' : f.pagos === 0 ? 'Sin pagos' : f.tasaImplicitaAnualizada,
          f.cambios.length
            ? f.cambios
                .map((c) => `Sobretasa ${c.antes.toFixed(2)} → ${c.despues.toFixed(2)} desde ${c.desde}${c.esDemo ? ' (ilustrativo)' : ''}`)
                .join('; ')
            : '',
        ] as Celda[],
      })),
      total: [
        'Total',
        '',
        filas.reduce((s, f) => s + f.capital, 0),
        filas.reduce((s, f) => s + f.intereses, 0),
        null,
        '',
        '',
        '',
        '',
        '',
        '',
      ],
    },
    notas: [
      NOTA_OBSERVADO,
      NOTA_COMISIONES,
      'Tasas vigentes al cierre del periodo según el historial de sobretasa; los cambios dentro del periodo se listan.',
      ...(r.estado === 'parcial' ? [`Periodo parcial: se usan ${r.mesesFlujo.length} meses con corte.`] : []),
    ],
  }
}

export function describirSupuestos(s: SupuestosProyeccion, tiieBase: number): string {
  const choque = s.choquePb === 0 ? 'sin choque' : `${s.choquePb > 0 ? '+' : ''}${s.choquePb} pb`
  const horizonte = s.horizonte === 'vencimiento' ? 'hasta el vencimiento de cada crédito' : `${s.horizonte} meses`
  return `TIIE ${tiieBase.toFixed(2)} % constante, ${choque}; horizonte ${horizonte}`
}

/** Proyección de pagos con los supuestos codificados en el id. Base: último corte (no depende del periodo). */
function bloqueProyeccion(s: SupuestosProyeccion): BloqueReporte {
  const r = proyectar(s)
  const mesMinP = (mk: string) => monthLabel(mk).toLowerCase()
  return {
    id: idBloqueProyeccion(s),
    titulo: 'Proyección de pagos · SIMULACIÓN',
    subtitulo: `Escenario hipotético, no obligación contractual · ${describirSupuestos(s, r.tiieBase)}`,
    etiquetaPeriodo: `${mesMinP(r.mesInicio)} a ${mesMinP(r.mesFin)}`,
    corte: r.corteBase,
    tabla: {
      columnas: [
        { header: 'Crédito', tipo: 'texto' },
        { header: 'Saldo al corte base (MXN)', tipo: 'moneda' },
        { header: 'Capital proyectado (MXN)', tipo: 'moneda' },
        { header: 'Intereses proyectados (MXN)', tipo: 'moneda' },
        { header: 'Saldo al final del horizonte (MXN)', tipo: 'moneda' },
        { header: 'Tasa supuesta (%)', tipo: 'tasa' },
        { header: 'Sobretasa vigente (pp)', tipo: 'decimal' },
        { header: 'Último mes proyectado', tipo: 'texto' },
      ],
      filas: r.porCredito.map((c) => ({
        celdas: [
          c.nombre,
          c.saldoInicial,
          c.capital,
          c.intereses,
          c.saldoFinal,
          c.tasaSupuesta,
          c.sobretasa,
          c.ultimoMesProyectado ? `${monthLabel(c.ultimoMesProyectado)}${c.liquidaEnHorizonte ? ' (liquida)' : ''}` : '—',
        ] as Celda[],
      })),
      total: [
        'Total',
        r.porCredito.reduce((t, c) => t + c.saldoInicial, 0),
        r.totales.capital,
        r.totales.intereses,
        r.porCredito.reduce((t, c) => t + c.saldoFinal, 0),
        '',
        '',
        '',
      ],
    },
    notas: [
      `SIMULACIÓN: escenario hipotético con datos de demostración. Base: saldos al corte de ${mesMinP(r.corteBase)}. No es una obligación contractual confirmada.`,
      `Supuestos elegidos: ${describirSupuestos(s, r.tiieBase)}.`,
      ...SUPUESTOS_FIJOS.map((t) => `Supuesto fijo: ${t}`),
      ...r.exclusiones.map((e) => `Exclusión o faltante · ${e.credito}: ${e.motivo}`),
    ],
  }
}

/** Variante circular (dona) de un bloque de composición: misma tabla, otra gráfica. */
export const SUFIJO_CIRCULAR = '|dona'
const BASES_CIRCULARES = ['composicion-banca', 'composicion-acreedor']
export function variante(id: string): { base: string; circular: boolean } {
  return id.endsWith(SUFIJO_CIRCULAR) && BASES_CIRCULARES.includes(id.slice(0, -SUFIJO_CIRCULAR.length))
    ? { base: id.slice(0, -SUFIJO_CIRCULAR.length), circular: true }
    : { base: id, circular: false }
}

/** Si el bloque tiene gráfica (incluye los comparativos con cualquier selección de entidades). */
export function tieneGraficaBloque(id: string): boolean {
  return (
    leerIdBloqueComparativo(id) !== null ||
    leerIdBloqueProyeccion(id) !== null ||
    (BLOQUES_DISPONIBLES.find((b) => b.id === variante(id).base)?.tieneGrafica ?? false)
  )
}

/** Comparativo de un indicador entre las 31 entidades medidas, con la selección destacada. */
function bloqueComparativo(numero: NumeroIndicador, entidades: string[], periodo: Periodo): BloqueReporte | null {
  const medicion = periodoSdaParaCorte(periodo.fin)
  if (!medicion) return null
  const c = comparativoIndicador(medicion, numero)
  const fuente = fuenteMedicion(medicion)
  if (!c || !fuente) return null
  const def = INDICADORES_SDA[numero - 1]
  const seleccion = (e: string) => (e === ENTIDAD_PROPIA ? 'Entidad propia' : entidades.includes(e) ? 'Comparada' : '')
  return {
    id: idBloqueComparativo(numero, entidades),
    titulo: `Comparativo estatal · Indicador ${numero} (${def.siglas}), ${etiquetaPeriodoSda(medicion)}`,
    subtitulo: `${def.nombre} · % publicado por SHCP para ${c.total} entidades`,
    etiquetaPeriodo: `Medición ${etiquetaPeriodoSda(medicion)}`,
    corte: finTrimestre(medicion),
    tabla: {
      columnas: [
        { header: 'Lugar (menor a mayor)', tipo: 'texto' },
        { header: 'Entidad', tipo: 'texto' },
        { header: 'Valor (%)', tipo: 'porcentaje' },
        { header: 'Rango · etiqueta deducida', tipo: 'texto' },
        { header: 'Selección', tipo: 'texto' },
      ],
      filas: [
        ...c.puntos.map((p) => ({
          celdas: [
            String(posicionDe(c, p.entidad)!.lugar),
            p.entidad,
            p.valor,
            p.rango === null ? '—' : `${ETIQUETA_RANGO[p.rango] ?? '—'} (código ${p.rango})`,
            seleccion(p.entidad),
          ] as Celda[],
        })),
        ...c.sinDato.map((e) => ({ celdas: ['—', e, null, 'No medida', seleccion(e)] as Celda[] })),
      ],
      total: ['', 'Mediana nacional (calculada por el prototipo)', c.mediana, '', ''],
    },
    notas: [
      ...[ENTIDAD_PROPIA, ...entidades].map((e) => explicacionRelativa(c, e)),
      'El orden es de menor a mayor valor y no implica una calificación.',
      'La posición y la mediana son cálculos del prototipo, no calificaciones publicadas por SHCP. Las etiquetas de rango son deducidas de los códigos del archivo y están pendientes de validación.',
      `Fuente: ${fuente.titulo} (SHCP). Mediana calculada por el prototipo con los valores publicados; las entidades sin dato no se cuentan.`,
    ],
  }
}

/** Fin de trimestre 'YYYY-MM' de una medición 'YYYY-nT'. */
const finTrimestre = (p: string) => `${p.slice(0, 4)}-${String(Number(p[5]) * 3).padStart(2, '0')}`

/**
 * Indicadores publicados por SHCP para la última medición disponible al cierre del
 * periodo elegido. Datos oficiales (no de demostración); el recálculo va aparte.
 */
function bloqueSistemaAlertas(periodo: Periodo): BloqueReporte | null {
  const medicion = periodoSdaParaCorte(periodo.fin)
  if (!medicion) return null
  const pub = medicionPublicada(ENTIDAD_PROPIA, medicion)
  const repro = reproducirCampeche(medicion)
  const fuente = fuenteMedicion(medicion)
  if (!pub || !fuente) return null
  const valores = [pub.ind1, pub.ind2, pub.ind3]
  const rangos = [pub.rango1, pub.rango2, pub.rango3]
  const usoAnterior = finTrimestre(medicion) < periodo.fin.slice(0, 7) && periodo.tipo !== 'mes'
  return {
    id: 'sda-indicadores',
    titulo: `Sistema de Alertas · ${ENTIDAD_PROPIA}, ${etiquetaPeriodoSda(medicion)}`,
    subtitulo: 'Porcentajes publicados por SHCP y recálculo propio con las variables publicadas',
    etiquetaPeriodo: `Medición ${etiquetaPeriodoSda(medicion)}`,
    corte: finTrimestre(medicion),
    tabla: {
      columnas: [
        { header: 'Indicador', tipo: 'texto' },
        { header: 'Publicado SHCP (%)', tipo: 'porcentaje' },
        { header: 'Rango/resultado · etiqueta deducida', tipo: 'texto' },
        { header: 'Recálculo propio (%)', tipo: 'porcentaje' },
        { header: 'Diferencia (pp)', tipo: 'decimal' },
        { header: '¿Se reproduce?', tipo: 'texto' },
      ],
      filas: [
        ...INDICADORES_SDA.map((d, i) => ({
          celdas: [
            `${d.numero}. ${d.siglas}`,
            valores[i],
            rangos[i] === null ? null : `${ETIQUETA_RANGO[rangos[i]!] ?? '—'} (código ${rangos[i]})`,
            repro ? repro[i].propio : null,
            repro ? repro[i].diferenciaPp : null,
            repro ? (repro[i].reproducido ? 'Sí' : 'No') : 'Sin variables',
          ] as Celda[],
        })),
        {
          celdas: [
            'Resultado del Sistema de Alertas',
            '—',
            `${ETIQUETA_RESULTADO[pub.resultadoCodigo] ?? '—'} (código ${pub.resultadoCodigo})`,
            '—',
            '—',
            '',
          ] as Celda[],
        },
      ],
    },
    notas: [
      `Fuente: ${fuente.titulo}. Archivo ${fuente.archivo} (${fuente.url}).`,
      'Dato oficial publicado por SHCP; no son datos de demostración. Medición trimestral de seguimiento: la vinculante para el techo es la de Cuenta Pública.',
      'Las etiquetas de rango y resultado se deducen de los códigos del archivo (no traen leyenda). El prototipo no calcula semáforo propio.',
      'Recálculo propio con las fórmulas del handover sobre las variables publicadas; es una verificación, no un dato oficial.',
      ...(usoAnterior ? [`No hay archivo incorporado para el trimestre del periodo elegido; se usa la última medición disponible en el prototipo (${etiquetaPeriodoSda(medicion)}). Esto no verifica el estado de publicación de SHCP.`] : []),
    ],
  }
}

const mesMin = (mk: string) => monthLabel(mk).toLowerCase()

function tablaDesglose(encabezado: string, items: DesgloseItem[], total: number): TablaBloque {
  return {
    columnas: [
      { header: encabezado, tipo: 'texto' },
      { header: 'Saldo (MXN)', tipo: 'moneda' },
      { header: '% del total', tipo: 'porcentaje' },
    ],
    filas: items.map((i) => ({ celdas: [i.clave, i.saldo, i.porcentaje] })),
    total: ['Total', total, 100],
  }
}

/** Construye un bloque para un periodo; null si el periodo no tiene corte o el bloque no aplica. */
export function construirBloque(id: string, periodo: Periodo): BloqueReporte | null {
  const v = variante(id)
  if (v.circular) {
    const b = construirBloque(v.base, periodo)
    if (!b) return null
    const subtitulo = v.base === 'composicion-acreedor' ? b.subtitulo.replace('cada segmento es un crédito', 'cada segmento es un acreedor; desglose por crédito') : b.subtitulo
    return { ...b, id, titulo: `${b.titulo} · gráfica circular`, subtitulo }
  }
  if (id === 'sda-indicadores') return bloqueSistemaAlertas(periodo)
  if (id === 'costo-cartera-trimestre') return bloqueCostoCartera('trimestre', periodo)
  if (id === 'costo-cartera-anio') return bloqueCostoCartera('anio', periodo)
  if (id === 'costo-creditos') return bloqueCostoCreditos(periodo)
  const supuestos = leerIdBloqueProyeccion(id)
  if (supuestos) return bloqueProyeccion(supuestos)
  const comparativo = leerIdBloqueComparativo(id)
  if (comparativo) return bloqueComparativo(comparativo.numero, comparativo.entidades, periodo)
  const resuelto = resolverPeriodo(periodo, DISPONIBILIDAD)
  const corte = resuelto.corteSaldo
  if (!corte) return null
  const subtituloSaldo = `Saldo insoluto en pesos (MXN) · ${resuelto.saldoEsCierreDelPeriodo ? 'cierre' : 'último cierre disponible'} de ${mesMin(corte)}`
  const base = { etiquetaPeriodo: resuelto.etiqueta, corte }
  const notaParcial = resuelto.estado === 'parcial' ? [`Periodo parcial: sin corte para ${resuelto.mesesFaltantes.map(mesMin).join(', ')}.`] : []
  const resumen = resumenPeriodo(periodo)
  const total = resumen.saldoAlCierre ?? 0

  switch (id) {
    case 'resumen-periodo':
      return {
        id,
        titulo: 'Resumen del periodo',
        subtitulo: 'Pesos (MXN)',
        ...base,
        tabla: {
          columnas: [
            { header: 'Concepto', tipo: 'texto' },
            { header: 'Naturaleza', tipo: 'texto' },
            { header: 'Importe (MXN)', tipo: 'moneda' },
          ],
          filas: [
            { celdas: [`Saldo insoluto al cierre de ${mesMin(corte)}`, 'Existencia al corte', total] },
            { celdas: ['Amortizaciones de capital del periodo', 'Flujo (suma de meses)', resumen.flujos.capital] },
            { celdas: ['Intereses pagados del periodo', 'Flujo (suma de meses)', resumen.flujos.intereses] },
          ],
        },
        notas: ['Amortizaciones e intereses se presentan por separado; no se suman como servicio de la deuda.', ...notaParcial],
      }
    case 'composicion-banca':
      return {
        id,
        titulo: 'Participación por tipo de banca',
        subtitulo: subtituloSaldo,
        ...base,
        tabla: tablaDesglose('Tipo de banca', composicionPorCategoria(corte), total),
        notas: notaParcial,
      }
    case 'composicion-financiamiento':
      return {
        id,
        titulo: 'Participación por tipo de financiamiento',
        subtitulo: subtituloSaldo,
        ...base,
        tabla: tablaDesglose('Tipo de financiamiento', composicionPorTipoFinanciamiento(corte), total),
        notas: notaParcial,
      }
    case 'composicion-acreedor': {
      const acreedores = composicionAcreedorConCreditos(corte)
      return {
        id,
        titulo: 'Participación por acreedor y crédito',
        subtitulo: `${subtituloSaldo} · cada segmento es un crédito`,
        ...base,
        tabla: {
          columnas: [
            { header: 'Acreedor / crédito', tipo: 'texto' },
            { header: 'Tipo de banca', tipo: 'texto' },
            { header: 'Saldo (MXN)', tipo: 'moneda' },
            { header: '% del total', tipo: 'porcentaje' },
            { header: '% del acreedor', tipo: 'porcentaje' },
            { header: 'Estado', tipo: 'texto' },
          ],
          filas: acreedores.flatMap((a) => [
            { celdas: [a.acreedor, a.categoria, a.saldo, a.porcentaje, a.saldo > 0 ? 100 : 0, a.saldo <= 0 ? 'Liquidado' : ''] as Celda[] },
            ...(a.creditos.length > 1
              ? a.creditos.map((c) => ({
                  celdas: [c.nombre, '', c.saldo, c.porcentaje, c.porcentajeDelAcreedor, c.liquidado ? 'Liquidado' : ''] as Celda[],
                  nivel: 1 as const,
                }))
              : []),
          ]),
          total: ['Total', '', total, 100, '', ''],
        },
        notas: notaParcial,
      }
    }
    case 'comparativo-saldo-anio-anterior': {
      const comp = comparativoSaldoAnioAnterior(corte)
      if (!comp) return null
      const fila = (clave: string, f: { anterior: number; actual: number; diferencia: number; variacionPct: number | null }): Celda[] => [
        clave,
        f.anterior,
        f.actual,
        f.diferencia,
        f.variacionPct,
      ]
      return {
        id,
        titulo: `Saldo a ${mesMin(comp.corteAnterior)} vs ${mesMin(comp.corteActual)}`,
        subtitulo: 'Saldo insoluto en pesos (MXN) · reducción absoluta y porcentual por acreedor',
        ...base,
        tabla: {
          columnas: [
            { header: 'Acreedor', tipo: 'texto' },
            { header: `Saldo ${mesMin(comp.corteAnterior)}`, tipo: 'moneda' },
            { header: `Saldo ${mesMin(comp.corteActual)}`, tipo: 'moneda' },
            { header: 'Diferencia (MXN)', tipo: 'moneda' },
            { header: 'Variación %', tipo: 'porcentaje' },
          ],
          filas: comp.porAcreedor.map((f) => ({ celdas: fila(f.clave, f) })),
          total: fila('Total', comp.total),
        },
        notas: ['Variación nominal; negativo = reducción.', ...notaParcial],
      }
    }
    default:
      return null
  }
}
