/**
 * Agrega el periodo compartido (?periodo=) a un enlace interno, salvo que ya lo traiga o que
 * sea externo. Así el corte elegido viaja con la navegación y sobrevive a recargas y enlaces compartidos.
 * Función pura para poder probarla.
 */
export function conPeriodo(href: string, periodo: string | null): string {
  if (!periodo || /^(https?:|mailto:|tel:|#)/.test(href)) return href
  const [ruta, query = ''] = href.split('?')
  const params = new URLSearchParams(query)
  if (params.has('periodo')) return href
  params.set('periodo', periodo)
  return `${ruta}?${params.toString()}`
}
