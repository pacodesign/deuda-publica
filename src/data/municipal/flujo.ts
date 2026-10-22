/**
 * Flujo de revisión (C02): quién puede hacer qué y en qué estado.
 * Funciones puras: devuelven una captura nueva o lanzan un error con el motivo.
 * Historial de versiones y eventos SIMULADO (vive en el navegador).
 */
import { validarCaptura, type Captura, type EstadoCaptura, type Observacion, type Obligacion, type RolMunicipal } from '.'

export type AccionFlujo = 'editar' | 'enviar' | 'observar' | 'validar' | 'congelar'

const PERMITIDO: Record<AccionFlujo, { rol: RolMunicipal; desde: EstadoCaptura[] }> = {
  editar: { rol: 'enlace', desde: ['sin-iniciar', 'borrador', 'observado'] },
  enviar: { rol: 'enlace', desde: ['borrador', 'observado'] },
  observar: { rol: 'safin', desde: ['enviado', 'corregido'] },
  validar: { rol: 'safin', desde: ['enviado', 'corregido'] },
  congelar: { rol: 'safin', desde: ['validado'] },
}

export function puede(c: Captura, rol: RolMunicipal, accion: AccionFlujo): boolean {
  const regla = PERMITIDO[accion]
  return regla.rol === rol && regla.desde.includes(c.estado)
}

export class TransicionInvalida extends Error {}

function exigir(c: Captura, rol: RolMunicipal, accion: AccionFlujo) {
  if (!puede(c, rol, accion)) {
    throw new TransicionInvalida(`No se puede "${accion}" una captura en estado "${c.estado}" con el rol "${rol}".`)
  }
}

const evento = (c: Captura, fecha: string, rol: RolMunicipal, accion: string, a: EstadoCaptura, comentario?: string) => [
  ...c.eventos,
  { fecha, rol, accion, de: c.estado, a, ...(comentario ? { comentario } : {}) },
]

/** El Enlace edita: sin iniciar pasa a borrador; observado sigue observado hasta reenviar. */
export function editar(c: Captura, cambio: (c: Captura) => Captura, fecha: string): Captura {
  exigir(c, 'enlace', 'editar')
  const siguiente = cambio(c)
  return { ...siguiente, estado: c.estado === 'observado' ? 'observado' : 'borrador', actualizado: fecha }
}

/** Envío (borrador → enviado) o reenvío de corrección (observado → corregido). Guarda una versión. */
export function enviar(c: Captura, fecha: string): Captura {
  exigir(c, 'enlace', 'enviar')
  const errores = validarCaptura(c)
  if (errores.length) throw new TransicionInvalida(`La captura tiene ${errores.length} pendiente(s) antes de enviar.`)
  const esReenvio = c.estado === 'observado'
  const a: EstadoCaptura = esReenvio ? 'corregido' : 'enviado'
  const numero = c.versiones.length + 1
  return {
    ...c,
    estado: a,
    enviado: fecha,
    actualizado: fecha,
    versiones: [...c.versiones, { numero, fecha, declaracion: c.declaracion, obligaciones: structuredClone(c.obligaciones) }],
    observaciones: esReenvio ? c.observaciones.map((o) => ({ ...o, atendida: true })) : c.observaciones,
    eventos: evento(c, fecha, 'enlace', esReenvio ? `Reenvío corregido (v${numero})` : `Envío (v${numero})`, a),
  }
}

/** SAFIN observa y devuelve al Enlace. Exige al menos una observación con texto. */
export function observar(c: Captura, nuevas: Omit<Observacion, 'fecha' | 'version' | 'atendida'>[], fecha: string): Captura {
  exigir(c, 'safin', 'observar')
  const validas = nuevas.filter((o) => o.texto.trim())
  if (validas.length === 0) throw new TransicionInvalida('Escribe al menos una observación para devolver la captura.')
  const version = c.versiones.length
  return {
    ...c,
    estado: 'observado',
    actualizado: fecha,
    observaciones: [...c.observaciones, ...validas.map((o) => ({ ...o, fecha, version, atendida: false }))],
    eventos: evento(c, fecha, 'safin', `Observada y devuelta (${validas.length} observación(es))`, 'observado', validas.map((o) => o.texto).join(' | ')),
  }
}

export function validar(c: Captura, fecha: string, comentario?: string): Captura {
  exigir(c, 'safin', 'validar')
  if (validarCaptura(c).length) throw new TransicionInvalida('La captura tiene pendientes de validación de datos.')
  return { ...c, estado: 'validado', actualizado: fecha, eventos: evento(c, fecha, 'safin', `Validada (v${c.versiones.length})`, 'validado', comentario) }
}

/** Congela la versión validada: a partir de aquí no se modifica. */
export function congelar(c: Captura, fecha: string): Captura {
  exigir(c, 'safin', 'congelar')
  return { ...c, estado: 'congelado', actualizado: fecha, eventos: evento(c, fecha, 'safin', `Congelada (v${c.versiones.length})`, 'congelado') }
}

export interface CambioVersion {
  obligacion: string
  campo: string
  antes: unknown
  despues: unknown
}

const CAMPOS_COMPARABLES: (keyof Obligacion)[] = [
  'acreedor', 'identificador', 'claveRpu', 'saldoInicial', 'disposiciones', 'amortizaciones', 'intereses', 'comisiones', 'saldoFinal', 'fechaMovimiento', 'evidencias', 'explicacionDiferencia',
]

/** Qué cambió entre dos versiones (por obligación y campo). */
export function compararVersiones(a: Captura['versiones'][number], b: Captura['versiones'][number]): CambioVersion[] {
  const cambios: CambioVersion[] = []
  if (a.declaracion !== b.declaracion) cambios.push({ obligacion: '—', campo: 'declaracion', antes: a.declaracion, despues: b.declaracion })
  const ids = Array.from(new Set([...a.obligaciones.map((o) => o.id), ...b.obligaciones.map((o) => o.id)]))
  for (const id of ids) {
    const x = a.obligaciones.find((o) => o.id === id)
    const y = b.obligaciones.find((o) => o.id === id)
    const nombre = (y ?? x)!.acreedor || id
    if (!x || !y) {
      cambios.push({ obligacion: nombre, campo: x ? 'eliminada' : 'agregada', antes: x ? 'sí' : null, despues: y ? 'sí' : null })
      continue
    }
    for (const k of CAMPOS_COMPARABLES) {
      if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) cambios.push({ obligacion: nombre, campo: k, antes: x[k], despues: y[k] })
    }
  }
  return cambios
}
