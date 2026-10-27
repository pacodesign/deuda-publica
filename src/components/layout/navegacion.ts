import type { NavItem } from '@ds/index'

/** Secciones de la navegación principal. Iconos: Material Symbols Rounded. */
export const SECCIONES: (NavItem & { exacta?: boolean })[] = [
  { id: 'inicio', href: '/', label: 'Inicio', icon: 'home', exacta: true },
  { id: 'composicion', href: '/composicion', label: 'Composición', icon: 'donut_large' },
  { id: 'deuda', href: '/deuda', label: 'Deuda', icon: 'account_balance' },
  { id: 'alertas', href: '/alertas', label: 'Sistema de Alertas', icon: 'warning' },
  { id: 'costo', href: '/costo', label: 'Costo financiero', icon: 'percent' },
  { id: 'proyeccion', href: '/proyeccion', label: 'Proyección · simulación', icon: 'trending_up' },
  { id: 'pagos', href: '/pagos', label: 'Pagos', icon: 'payments' },
  { id: 'historico', href: '/historico', label: 'Histórico', icon: 'history' },
  { id: 'reportes', href: '/reportes', label: 'Reportes', icon: 'description' },
  { id: 'cargas', href: '/cargas', label: 'Cargas', icon: 'upload_file' },
  { id: 'municipal', href: '/municipal', label: 'Captura municipal', icon: 'location_city' },
  { id: 'fichas', href: '/fichas', label: 'Fichas técnicas', icon: 'info' },
]

export function seccionActiva(pathname: string): string | undefined {
  return SECCIONES.find((s) => (s.exacta ? pathname === s.href : pathname === s.href || pathname.startsWith(s.href + '/')))?.id
}
