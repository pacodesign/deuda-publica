/**
 * Trazabilidad de cifras: de qué componentes se forma un total, qué excluye la metodología de un
 * reporte y qué diferencias quedan. Reutiliza los cálculos existentes (no es otra fuente de cifras)
 * y nunca ajusta un valor para que concilie.
 *
 * REGLAS (documentadas en docs/entregas/AI06_trazabilidad.md):
 * - Comparación al centavo: los importes se expresan en pesos con dos decimales (nota metodológica 4),
 *   así que dos cifras "coinciden" si son iguales al redondearlas a centavos. No hay otra tolerancia.
 * - Estado del dato, con criterios objetivos:
 *   · sin-informacion: no hay corte en el periodo consultado.
 *   · verificable: el total es igual (al centavo) a la suma de sus componentes visibles y ningún
 *     componente tiene datos faltantes conocidos.
 *   · pendiente-validacion: hay una diferencia distinta de cero o un faltante conocido (p. ej.
 *     disposiciones registradas en el archivo fuente sin importes en el prototipo).
 *   "Verificable" significa que se puede reconstruir dentro del prototipo; NO que SAFIN lo validó.
 * - Origen: simulado (datos de demostración), publicado (fuente oficial, p. ej. SHCP) o calculado
 *   (derivado por el prototipo a partir de otros datos).
 */
import { CREDITOS, PAGOS_FLAT, archivoOrigenPara, saldoCreditoEnCorte, saldoDisposicionEnCorte } from './generate'
import { DISPONIBILIDAD } from './queries'
import { disposicionesConRegistro } from './expediente'
import type { Formato02 } from './reportes/formato02'
import { monthKey, monthLabel } from '@/utils/dates'
import { etiquetaPeriodo, resolverPeriodo, type Periodo } from '@/utils/periodos'
import type { Credito } from '@/types'

export type OrigenCifra = 'simulado' | 'publicado' | 'calculado'
export type EstadoCifra = 'verificable' | 'pendiente-validacion' | 'sin-informacion'

export const aCentavos = (v: number) => Math.round(v * 100)
export const coincideAlCentavo = (a: number, b: number) => aCentavos(a) === aCentavos(b)

export interface ComponenteCifra {
  id: string
  etiqueta: string
  /** Nivel en la jerarquía para distinguirlo visualmente. */
  nivel: 'banco' | 'credito' | 'disposicion' | 'seccion'
  /** null = sin importes en el prototipo (no se presenta como cero). */
  valor: number | null
  /** Ruta al detalle que permite verificar el componente. */
  href?: string
  /** Fuente del dato (archivo de origen) o nota. */
  fuente?: string
  /** Faltante conocido del componente. */
  faltante?: string
}

export interface TrazaCifra {
  titulo: string
  valor: number | null
  unidad: string
  periodo: string
  corte: string | null
  origen: OrigenCifra
  /** Origen de los insumos (p. ej. "archivos por acreedor, datos de demostración"). */
  fuente: string
  /** Cómo se forma la cifra. */
  regla: string
  componentes: ComponenteCifra[]
  sumaComponentes: number
  /** valor − suma de componentes, en pesos (0 si coinciden al centavo). */
  diferencia: number
  estado: EstadoCifra
  /** Por qué tiene ese estado (criterios objetivos). */
  motivos: string[]
  /** Advertencias que NO cambian el estado (p. ej. periodo parcial). */
  avisos: string[]
}

const FUENTE_DEMO = 'Archivos por acreedor del área (datos de demostración del prototipo)'

/** Faltante conocido de un crédito: disposiciones registradas en su archivo fuente sin importes en el prototipo. */
export function faltanteDeCredito(c: Credito): string | undefined {
  const r = disposicionesConRegistro(c)
  const sinDatos = r.filas.filter((f) => f.disposicion === null).length
  return sinDatos > 0 ? `${sinDatos} de ${r.filas.length} disposiciones registradas en ${r.archivo ?? 'el archivo fuente'} no tienen importes en el prototipo` : undefined
}

function estadoDe(valor: number | null, suma: number, componentes: ComponenteCifra[]): { estado: EstadoCifra; motivos: string[] } {
  if (valor === null) return { estado: 'sin-informacion', motivos: ['No hay corte disponible en el periodo consultado.'] }
  const motivos: string[] = []
  if (!coincideAlCentavo(valor, suma)) motivos.push(`El total difiere de la suma de sus componentes por ${(valor - suma).toFixed(2)} pesos.`)
  const conFaltante = componentes.filter((c) => c.faltante || c.valor === null)
  if (conFaltante.length > 0)
    motivos.push(`${conFaltante.length} componente(s) con datos faltantes conocidos: la cifra puede estar incompleta respecto del archivo fuente.`)
  return motivos.length === 0
    ? { estado: 'verificable', motivos: ['El total es igual, al centavo, a la suma de sus componentes y no hay faltantes conocidos.'] }
    : { estado: 'pendiente-validacion', motivos }
}

function diferenciaAlCentavo(valor: number | null, suma: number): number {
  return valor === null || coincideAlCentavo(valor, suma) ? 0 : (aCentavos(valor) - aCentavos(suma)) / 100
}

/** Saldo insoluto total al corte del periodo: suma de los saldos de cada crédito al mismo corte. */
export function trazaSaldoTotal(periodo: Periodo, valor: number | null): TrazaCifra {
  const r = resolverPeriodo(periodo, DISPONIBILIDAD)
  const corte = r.corteSaldo
  const componentes: ComponenteCifra[] = corte
    ? CREDITOS.map((c) => ({
        id: c.id,
        etiqueta: `${c.nombre} · ${c.acreedor}`,
        nivel: 'credito' as const,
        valor: saldoCreditoEnCorte(c, corte),
        href: `/deuda/${c.id}`,
        fuente: archivoOrigenPara(c.acreedor),
        faltante: faltanteDeCredito(c),
      }))
    : []
  const suma = componentes.reduce((s, c) => s + (c.valor ?? 0), 0)
  const { estado, motivos } = estadoDe(corte ? valor : null, suma, componentes)
  return {
    titulo: 'Saldo insoluto total',
    valor: corte ? valor : null,
    unidad: 'Pesos (MXN)',
    periodo: etiquetaPeriodo(periodo),
    corte,
    origen: 'calculado',
    fuente: FUENTE_DEMO,
    regla: corte
      ? `Existencia al cierre de ${monthLabel(corte).toLowerCase()}: suma del saldo de cada crédito a ese mismo cierre. No se suman saldos de cortes distintos.`
      : 'Existencia al cierre del periodo.',
    componentes,
    sumaComponentes: suma,
    diferencia: diferenciaAlCentavo(corte ? valor : null, suma),
    estado,
    motivos,
    avisos: r.estado === 'parcial' ? [`Periodo parcial: se usa el último cierre disponible (${monthLabel(corte!).toLowerCase()}).`] : [],
  }
}

/** Capital o intereses pagados en el periodo: suma de los pagos de cada crédito en los meses del periodo. */
export function trazaFlujo(periodo: Periodo, campo: 'capital' | 'intereses', valor: number): TrazaCifra {
  const r = resolverPeriodo(periodo, DISPONIBILIDAD)
  const meses = new Set(r.mesesFlujo)
  const sinCorte = r.corteSaldo === null
  const componentes: ComponenteCifra[] = sinCorte
    ? []
    : CREDITOS.map((c) => {
        const pagos = PAGOS_FLAT.filter((p) => p.creditoId === c.id && meses.has(monthKey(p.fecha)))
        const archivos = Array.from(new Set(pagos.map((p) => p.archivoOrigen)))
        return {
          id: c.id,
          etiqueta: `${c.nombre} · ${pagos.length} pago(s)`,
          nivel: 'credito' as const,
          valor: pagos.reduce((s, p) => s + p[campo], 0),
          href: `/deuda/${c.id}?seccion=disposiciones`,
          fuente: archivos.length ? archivos.join(', ') : archivoOrigenPara(c.acreedor),
          faltante: faltanteDeCredito(c),
        }
      })
  const suma = componentes.reduce((s, c) => s + (c.valor ?? 0), 0)
  const v = sinCorte ? null : valor
  const { estado, motivos } = estadoDe(v, suma, componentes)
  const meses_ = r.mesesFlujo
  return {
    titulo: campo === 'capital' ? 'Amortizaciones de capital pagadas' : 'Intereses pagados',
    valor: v,
    unidad: 'Pesos (MXN)',
    periodo: etiquetaPeriodo(periodo),
    corte: r.corteSaldo,
    origen: 'calculado',
    fuente: FUENTE_DEMO,
    regla: `Flujo: suma de los pagos de ${campo === 'capital' ? 'capital' : 'intereses'} registrados en ${meses_.length} mes(es) del periodo${
      meses_.length ? ` (${monthLabel(meses_[0]).toLowerCase()} a ${monthLabel(meses_[meses_.length - 1]).toLowerCase()})` : ''
    }. Se presenta por separado; no se suma con ${campo === 'capital' ? 'intereses' : 'capital'}.`,
    componentes,
    sumaComponentes: suma,
    diferencia: diferenciaAlCentavo(v, suma),
    estado,
    motivos,
    avisos: r.estado === 'parcial' ? [`Periodo parcial: sin corte para ${r.mesesFaltantes.map((m) => monthLabel(m).toLowerCase()).join(', ')}; solo se suman los meses disponibles.`] : [],
  }
}

/** Saldo de un crédito al corte: suma de sus disposiciones al mismo corte; las registradas sin importes se listan como faltantes. */
export function trazaSaldoCredito(c: Credito, corte: string | null): TrazaCifra {
  const registro = disposicionesConRegistro(c)
  const componentes: ComponenteCifra[] = corte
    ? registro.filas.map((f) => ({
        id: `${c.id}-${f.numero}-${f.enArchivo}`,
        etiqueta: `Disposición ${f.numero}`,
        nivel: 'disposicion' as const,
        valor: f.disposicion ? saldoDisposicionEnCorte(f.disposicion, corte) : null,
        href: f.disposicion ? `/deuda/${c.id}/${f.disposicion.id}` : undefined,
        fuente: registro.archivo ?? archivoOrigenPara(c.acreedor),
        faltante: f.disposicion ? (!f.enArchivo && registro.archivo ? 'Solo en datos de ejemplo: no está en el archivo fuente' : undefined) : 'Registrada en el archivo fuente sin importes en el prototipo',
      }))
    : []
  const valor = corte ? saldoCreditoEnCorte(c, corte) : null
  const suma = componentes.reduce((s, x) => s + (x.valor ?? 0), 0)
  const { estado, motivos } = estadoDe(valor, suma, componentes)
  return {
    titulo: `Saldo de ${c.nombre}`,
    valor,
    unidad: 'Pesos (MXN)',
    periodo: corte ? monthLabel(corte) : 'Sin corte',
    corte,
    origen: 'calculado',
    fuente: FUENTE_DEMO,
    regla: 'Existencia al cierre: suma del saldo de cada disposición al mismo cierre (saldo inicial menos capital pagado hasta el corte).',
    componentes,
    sumaComponentes: suma,
    diferencia: diferenciaAlCentavo(valor, suma),
    estado,
    motivos,
    avisos: [],
  }
}

export interface PasoConciliacion {
  etiqueta: string
  valor: number
  /** + suma, − resta, = resultado. */
  operacion: '+' | '−' | '='
  tipo: 'base' | 'exclusion' | 'resultado' | 'diferencia'
  nota?: string
  href?: string
}

export interface ConciliacionF02 {
  pasos: PasoConciliacion[]
  /** Diferencia que no explica ninguna exclusión metodológica (al centavo). */
  residuo: number
  estado: EstadoCifra
  motivos: string[]
  /** Diferencias por crédito entre saldo al corte y saldo anterior + flujos (columna "Dif. conciliación"). */
  diferenciasPorCredito: { credito: string; creditoId: string; diferencia: number }[]
  sumaDiferenciasPorCredito: number
}

/**
 * Conciliación del Formato 02 con el saldo de la plataforma, a partir de su propio modelo:
 * saldo plataforma − secciones que la metodología no suma (nota 3) = saldo esperado; contra el consolidado.
 * El residuo se calcula, no se supone.
 */
export function conciliarFormato02(f: Formato02): ConciliacionF02 {
  const excluidas = f.secciones.filter((s) => !s.sumaEnConsolidado)
  const totalExcluido = excluidas.reduce((s, x) => s + x.total.saldoAlCorte, 0)
  const esperado = f.conciliacion.saldoPlataforma - totalExcluido
  const residuo = coincideAlCentavo(esperado, f.conciliacion.saldoFormato) ? 0 : (aCentavos(esperado) - aCentavos(f.conciliacion.saldoFormato)) / 100
  const filas = f.secciones.flatMap((s) => s.subsecciones.flatMap((x) => x.filas))
  const diferenciasPorCredito = filas
    .filter((r) => r.diferenciaConciliacion !== null && aCentavos(r.diferenciaConciliacion) !== 0)
    .map((r) => ({ credito: r.credito, creditoId: r.creditoId, diferencia: aCentavos(r.diferenciaConciliacion!) / 100 }))
  const sumaDif = diferenciasPorCredito.reduce((s, d) => s + aCentavos(d.diferencia), 0) / 100
  const motivos: string[] = []
  if (residuo !== 0) motivos.push(`Diferencia no explicada por las exclusiones del formato: ${residuo.toFixed(2)} pesos.`)
  if (diferenciasPorCredito.length > 0)
    motivos.push(
      `${diferenciasPorCredito.length} crédito(s) con diferencia entre su saldo al corte y saldo anterior + flujos (total ${sumaDif.toFixed(2)} pesos). El modelo la atribuye al redondeo de centavos de los pagos; pendiente de confirmar con SAFIN.`,
    )
  if (filas.some((r) => r.diferenciaConciliacion === null)) motivos.push('Sin saldo al 31 de diciembre anterior: no se puede conciliar el movimiento del año por crédito.')
  return {
    pasos: [
      { etiqueta: 'Saldo total en la plataforma', valor: f.conciliacion.saldoPlataforma, operacion: '+', tipo: 'base', nota: 'Todos los créditos al cierre del trimestre', href: '/' },
      ...excluidas.map((s) => ({
        etiqueta: `Excluido por la metodología del formato: ${s.titulo}`,
        valor: s.total.saldoAlCorte,
        operacion: '−' as const,
        tipo: 'exclusion' as const,
        nota: s.nota,
      })),
      { etiqueta: 'Saldo esperado en el consolidado', valor: esperado, operacion: '=', tipo: 'resultado' },
      { etiqueta: 'Consolidado del formato', valor: f.conciliacion.saldoFormato, operacion: '=', tipo: 'resultado' },
      { etiqueta: 'Diferencia no explicada', valor: residuo, operacion: '=', tipo: 'diferencia', nota: residuo === 0 ? 'Coinciden al centavo' : 'Se muestra sin ajustar' },
    ],
    residuo,
    estado: motivos.length === 0 ? 'verificable' : 'pendiente-validacion',
    motivos: motivos.length === 0 ? ['El consolidado coincide, al centavo, con el saldo de la plataforma menos las exclusiones del formato.'] : motivos,
    diferenciasPorCredito,
    sumaDiferenciasPorCredito: sumaDif,
  }
}
