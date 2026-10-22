const ROUTE_TITLES: Array<{ test: RegExp; title: string }> = [
  { test: /^\/$/, title: 'Inicio' },
  { test: /^\/composicion/, title: 'Composición de la deuda' },
  { test: /^\/deuda\/?$/, title: 'Explorador de deuda' },
  { test: /^\/deuda\/[^/]+\/[^/]+/, title: 'Detalle de disposición' },
  { test: /^\/deuda\/[^/]+/, title: 'Detalle de crédito' },
  { test: /^\/pagos/, title: 'Pagos y consultas' },
  { test: /^\/historico/, title: 'Histórico' },
  { test: /^\/reportes\/ejecutivo/, title: 'Reporte ejecutivo' },
  { test: /^\/reportes\/seccion/, title: 'Vista previa de sección' },
  { test: /^\/reportes\/[^/]+/, title: 'Detalle de reporte' },
  { test: /^\/reportes/, title: 'Reportes' },
  { test: /^\/cargas/, title: 'Cargas' },
  { test: /^\/fichas/, title: 'Fichas técnicas' },
  { test: /^\/alertas/, title: 'Sistema de Alertas' },
  { test: /^\/costo/, title: 'Costo financiero' },
  { test: /^\/proyeccion/, title: 'Proyección de pagos · simulación' },
  { test: /^\/municipal/, title: 'Captura municipal · flujo conceptual' },
]

export function getModuleTitle(pathname: string): string {
  const match = ROUTE_TITLES.find((r) => r.test.test(pathname))
  return match?.title ?? 'Deuda Pública'
}
