/**
 * Validación de formato de insumos capturados (importes MXN y fechas). Trabaja sobre texto: no usa
 * Number ni Date, así no hay redondeos ni corrimientos por zona horaria. No hace aritmética financiera.
 */

export type ResultadoValidacion =
  | { estado: 'vacio' }
  | { estado: 'valido'; normalizado: string }
  | { estado: 'invalido'; error: string }

const IMPORTE = /^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/

/**
 * Importe MXN no negativo con hasta dos decimales. Vacío ≠ cero. Acepta separador de miles con coma.
 * `normalizado` conserva los decimales tal como se escribieron (sin comas ni ceros a la izquierda).
 */
export function validarImporte(texto: string): ResultadoValidacion {
  // Defensa: lo que llega de sessionStorage no es confiable y puede no ser texto.
  if (typeof texto !== 'string') return { estado: 'invalido', error: 'El valor guardado no es texto: no se interpreta como importe.' }
  const t = texto.trim()
  if (t === '') return { estado: 'vacio' }
  if (t.startsWith('-')) return { estado: 'invalido', error: 'No se admiten importes negativos: no hay una regla confirmada para ese caso.' }
  if (!IMPORTE.test(t)) return { estado: 'invalido', error: 'Formato no válido: usa dígitos, punto decimal y, si quieres, comas de miles (p. ej. 427,902.18).' }
  const [entero, decimales = ''] = t.replace(/,/g, '').split('.')
  if (decimales.length > 2) return { estado: 'invalido', error: 'Máximo dos decimales en MXN. El valor no se redondea: corrígelo.' }
  return { estado: 'valido', normalizado: `${entero.replace(/^0+(?=\d)/, '')}${decimales ? `.${decimales}` : ''}` }
}

/**
 * Importe MXN válido y normalizado (mismas reglas que validarImporte) o null. Es la única puerta para
 * que un texto (del formulario, de sessionStorage o de cualquier origen) se trate como dinero.
 */
export function importeMXN(texto: string | null | undefined): string | null {
  if (texto === null || texto === undefined) return null
  const r = validarImporte(texto)
  return r.estado === 'valido' ? r.normalizado : null
}

/** Diferencia o importe con signo, ya a centavos (salida del motor). */
const CON_SIGNO = /^-?\d+(\.\d{1,2})?$/
const NO_VALIDO = 'Importe no válido'

/** "1234567.5" → "$1,234,567.50". Solo agrupa y completa ceros a la derecha; nunca redondea. */
export function formatearImporte(normalizado: string): string {
  // Defensa: si llega algo que no es un importe a centavos no negativo, no se formatea como dinero.
  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return NO_VALIDO
  const [entero, decimales = ''] = normalizado.split('.')
  return `$${entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimales.padEnd(2, '0')}`
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function diasDelMes(anio: number, mes: number): number {
  if (mes === 2) return anio % 4 === 0 && (anio % 100 !== 0 || anio % 400 === 0) ? 29 : 28
  return [4, 6, 9, 11].includes(mes) ? 30 : 31
}

/** Fecha calendario 'YYYY-MM-DD' que exista (p. ej. rechaza 2026-02-30). */
export function validarFecha(texto: string): ResultadoValidacion {
  if (typeof texto !== 'string') return { estado: 'invalido', error: 'El valor guardado no es texto: no se interpreta como fecha.' }
  const t = texto.trim()
  if (t === '') return { estado: 'vacio' }
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t)
  if (!m) return { estado: 'invalido', error: 'Formato no válido: se espera día, mes y año.' }
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  if (mes < 1 || mes > 12 || dia < 1 || dia > diasDelMes(anio, mes)) return { estado: 'invalido', error: 'La fecha no existe en el calendario.' }
  return { estado: 'valido', normalizado: t }
}

/** '2026-06-25' → '25 de junio de 2026' (sin pasar por Date). */
export function etiquetaFecha(iso: string): string {
  const [anio, mes, dia] = iso.split('-').map(Number)
  return `${dia} de ${MESES[mes - 1]} de ${anio}`
}

/** Diferencia con signo explícito: "1.78" → "+ $1.78", "-0.26" → "− $0.26", "0.00" → "$0.00". */
export function formatearDiferencia(texto: string): string {
  if (!CON_SIGNO.test(texto)) return NO_VALIDO
  const negativa = texto.startsWith('-')
  const abs = negativa ? texto.slice(1) : texto
  if (/^0+(\.0+)?$/.test(abs)) return formatearImporte('0')
  return `${negativa ? '−' : '+'} ${formatearImporte(abs)}`
}
