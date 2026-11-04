/**
 * Arquitectura de información del prototipo: fuente única para el menú agrupado, los títulos
 * de página y las migas de pan. Organizada por tareas de consulta, no por pantallas.
 * Funciones puras (sin React) para poder probarlas.
 */

import type { Universo } from './universos'

export interface DestinoNav {
  id: string
  href: string
  label: string
  /** Material Symbol. */
  icon: string
}

export interface GrupoNav {
  id: string
  /** Encabezado del grupo; sin label, el grupo no muestra encabezado (Inicio). */
  label?: string
  items: DestinoNav[]
}

export const GRUPOS_NAV: GrupoNav[] = [
  { id: 'inicio', items: [{ id: 'inicio', href: '/', label: 'Inicio', icon: 'home' }] },
  {
    id: 'consulta',
    label: 'Consulta y análisis',
    items: [
      { id: 'composicion', href: '/composicion', label: 'Composición del saldo', icon: 'donut_large' },
      { id: 'pagos', href: '/pagos', label: 'Saldos, pagos e intereses', icon: 'query_stats' },
    ],
  },
  {
    id: 'deuda',
    label: 'Deuda y expedientes',
    items: [{ id: 'deuda', href: '/deuda', label: 'Bancos, créditos y disposiciones', icon: 'account_balance' }],
  },
  {
    id: 'reportes',
    label: 'Reportes',
    items: [
      { id: 'reportes', href: '/reportes', label: 'Catálogo de reportes', icon: 'library_books' },
      { id: 'formato-02', href: '/reportes/formato-02', label: 'Formato 02 · Estado de la deuda', icon: 'description' },
      { id: 'formato-01', href: '/reportes/formato-01', label: 'Formato 01 · preliminar', icon: 'construction' },
      { id: 'ejecutivo', href: '/reportes/ejecutivo', label: 'Reporte ejecutivo', icon: 'playlist_add_check' },
    ],
  },
  {
    id: 'inteligencia',
    label: 'Inteligencia financiera para deuda',
    // Una sola entrada en el menú; las subsecciones se navegan dentro (NavegacionEstrategica).
    items: [{ id: 'inteligencia', href: '/inteligencia', label: 'Alertas, comparativos y proyecciones', icon: 'insights' }],
  },
  {
    id: 'municipal',
    label: 'Municipios · flujo conceptual',
    items: [
      { id: 'municipal', href: '/municipal', label: 'Bandeja del coordinador SAFIN', icon: 'inbox' },
      { id: 'municipal-consolidado', href: '/municipal?vista=consolidado', label: 'Consolidado municipal (simulado)', icon: 'summarize' },
      { id: 'municipal-enlace', href: '/municipal?rol=enlace', label: 'Vista del enlace municipal', icon: 'person' },
    ],
  },
  {
    id: 'auxiliares',
    label: 'Funciones auxiliares',
    items: [
      { id: 'historico', href: '/historico', label: 'Histórico de cortes', icon: 'history' },
      { id: 'cargas', href: '/cargas', label: 'Cargas de información', icon: 'upload_file' },
      { id: 'fichas', href: '/fichas', label: 'Fichas técnicas', icon: 'info' },
    ],
  },
]

/**
 * Relación de la vista con el tiempo:
 * - 'compartido': sus cifras dependen del periodo compartido (corte de consulta y meses de flujo).
 * - texto: la vista no usa el periodo compartido; el texto explica qué fecha usa (excepción intencional).
 */
export type UsoPeriodo = 'compartido' | string

export interface SeccionInteligencia extends DestinoNav {
  /** Pregunta que responde la sección. */
  pregunta: string
  universo: Universo
}

/**
 * Secciones de la página única "Inteligencia financiera para deuda" (/inteligencia?seccion=…), en orden de
 * lectura. Las rutas anteriores (/alertas, /costo, /proyeccion) redirigen a su sección.
 */
export const SECCIONES_INTELIGENCIA: SeccionInteligencia[] = [
  {
    id: 'alertas',
    href: '/inteligencia?seccion=alertas',
    label: 'Sistema de Alertas',
    icon: 'warning',
    universo: 'entidad-shcp',
    pregunta: '¿Qué relación guardan la deuda, sus pagos y los compromisos de corto plazo con los ingresos de Campeche?',
  },
  {
    id: 'comparativo',
    href: '/inteligencia?seccion=comparativo',
    label: 'Comparativo interestatal',
    icon: 'compare_arrows',
    universo: 'entidad-shcp',
    pregunta: '¿Dónde se sitúa Campeche frente a otras entidades bajo la misma definición y medición?',
  },
  {
    id: 'costo',
    href: '/inteligencia?seccion=costo',
    label: 'Costo financiero',
    icon: 'percent',
    universo: 'estatal',
    pregunta: '¿Cuánto se ha pagado y cómo se relacionan las tasas al cierre con el costo del periodo?',
  },
  {
    id: 'proyeccion',
    href: '/inteligencia?seccion=proyeccion',
    label: 'Proyección · simulación',
    icon: 'trending_up',
    universo: 'estatal',
    pregunta: '¿Cómo cambiarían los pagos bajo un supuesto distinto de TIIE y un horizonte elegido?',
  },
]

/** Sección de la página única a la que equivale una ruta anterior (para redirigir sin romper enlaces). */
export function seccionDeRutaAnterior(pathname: string, search = ''): string | undefined {
  if (/^\/alertas\/?$/.test(pathname)) return new URLSearchParams(search).get('vista') === 'comparativo' ? 'comparativo' : 'alertas'
  if (/^\/costo\/?$/.test(pathname)) return 'costo'
  if (/^\/proyeccion\/?$/.test(pathname)) return 'proyeccion'
  return undefined
}

/** Una ruta de la app: patrón, título de página, destino del menú y cómo usa el periodo. */
interface RutaDef {
  patron: RegExp
  titulo: string
  nav: string
  periodo: UsoPeriodo
  /** Universo de deuda de la vista (navegacion/universos.ts). */
  universo: Universo
}

/** Todas las rutas existentes (ninguna se elimina ni se redirige). El orden importa: de lo más específico a lo general. */
export const RUTAS: RutaDef[] = [
  { patron: /^\/$/, titulo: 'Inicio', nav: 'inicio', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/composicion\/?$/, titulo: 'Composición de la deuda', nav: 'composicion', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/pagos\/?$/, titulo: 'Saldos, pagos e intereses', nav: 'pagos', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/deuda\/?$/, titulo: 'Explorador de deuda', nav: 'deuda', periodo: 'compartido', universo: 'estatal' },
  // Simulación operativa DEMO (IT07): universo aislado, sin periodo compartido.
  { patron: /^\/deuda\/demo\/nuevo\/?$/, titulo: 'Nuevo crédito DEMO', nav: 'deuda', periodo: 'Simulación DEMO: el crédito usa su propio calendario hipotético, no el periodo consultado', universo: 'ninguno' },
  { patron: /^\/deuda\/demo\/[^/]+\/operacion-mensual\/?$/, titulo: 'Operación mensual · simulación DEMO', nav: 'deuda', periodo: 'Simulación DEMO: usa los periodos de su calendario hipotético, no el periodo consultado', universo: 'ninguno' },
  { patron: /^\/deuda\/demo\/[^/]+\/reporte\/?$/, titulo: 'Reporte de simulación DEMO', nav: 'deuda', periodo: 'Simulación DEMO: usa los periodos de su calendario hipotético, no el periodo consultado', universo: 'ninguno' },
  { patron: /^\/deuda\/demo\/[^/]+\/?$/, titulo: 'Expediente DEMO', nav: 'deuda', periodo: 'Simulación DEMO: el crédito usa su propio calendario hipotético, no el periodo consultado', universo: 'ninguno' },
  { patron: /^\/deuda\/[^/]+\/operacion-mensual\/?$/, titulo: 'Operación mensual', nav: 'deuda', periodo: 'Operación mensual: usa su propio periodo operativo (mes y año), no el periodo consultado', universo: 'estatal' },
  { patron: /^\/deuda\/[^/]+\/[^/]+\/?$/, titulo: 'Detalle de disposición', nav: 'deuda', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/deuda\/[^/]+\/?$/, titulo: 'Detalle de crédito', nav: 'deuda', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/reportes\/?$/, titulo: 'Catálogo de reportes', nav: 'reportes', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/reportes\/ejecutivo\/?$/, titulo: 'Reporte ejecutivo', nav: 'ejecutivo', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/reportes\/operacion-mensual\/?$/, titulo: 'Reporte de operación mensual · técnico', nav: 'reportes', periodo: 'Reporte técnico: usa el mes operativo elegido en el reporte, no el periodo consultado', universo: 'estatal' },
  { patron: /^\/reportes\/seccion\/[^/]+\/?$/, titulo: 'Vista previa de sección', nav: 'reportes', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/reportes\/formato-02\/?$/, titulo: 'Formato 02 · Estado de la deuda pública', nav: 'formato-02', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/reportes\/formato-01\/?$/, titulo: 'Formato 01 · Registro de deuda (preliminar)', nav: 'formato-01', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/reportes\/[^/]+\/?$/, titulo: 'Detalle de reporte', nav: 'reportes', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/inteligencia\/?$/, titulo: 'Inteligencia financiera para deuda', nav: 'inteligencia', periodo: 'compartido', universo: 'ninguno' },
  { patron: /^\/alertas\/?$/, titulo: 'Sistema de Alertas', nav: 'inteligencia', periodo: 'Mediciones oficiales de SHCP: se elige la medición publicada (por defecto, la que corresponde al periodo consultado)', universo: 'entidad-shcp' },
  { patron: /^\/costo\/?$/, titulo: 'Costo financiero', nav: 'inteligencia', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/proyeccion\/?$/, titulo: 'Proyección de pagos · simulación', nav: 'inteligencia', periodo: 'Simulación: parte siempre del último corte cargado, no del periodo consultado', universo: 'estatal' },
  { patron: /^\/municipal\/?$/, titulo: 'Captura municipal · flujo conceptual', nav: 'municipal', periodo: 'Captura municipal: usa los meses que abre SAFIN, no el periodo consultado', universo: 'municipal' },
  { patron: /^\/historico\/?$/, titulo: 'Histórico', nav: 'historico', periodo: 'compartido', universo: 'estatal' },
  { patron: /^\/cargas\/?$/, titulo: 'Cargas', nav: 'cargas', periodo: 'Cargas: incorpora el siguiente corte; no depende del periodo consultado', universo: 'estatal' },
  { patron: /^\/fichas\/?$/, titulo: 'Fichas técnicas', nav: 'fichas', periodo: 'Definiciones de indicadores: no dependen del periodo', universo: 'ninguno' },
]

const rutaDe = (pathname: string) => RUTAS.find((r) => r.patron.test(pathname))

export function universoDeRuta(pathname: string): Universo {
  return rutaDe(pathname)?.universo ?? 'ninguno'
}

export function usoPeriodoDeRuta(pathname: string): UsoPeriodo {
  return rutaDe(pathname)?.periodo ?? 'compartido'
}

export function tituloDeRuta(pathname: string): string {
  return rutaDe(pathname)?.titulo ?? 'Deuda Pública'
}

/**
 * Subsección activa dentro de "Alertas, comparativos y proyecciones" (alertas, comparativo, costo o
 * proyección). El comparativo interestatal es una vista de Sistema de Alertas (?vista=comparativo).
 */
export function subseccionInteligencia(pathname: string, search = ''): string | undefined {
  if (rutaDe(pathname)?.nav !== 'inteligencia') return undefined
  if (/^\/inteligencia/.test(pathname)) {
    const s = new URLSearchParams(search).get('seccion')
    return SECCIONES_INTELIGENCIA.some((x) => x.id === s) ? s! : 'alertas'
  }
  return seccionDeRutaAnterior(pathname, search)
}

/** Destino del menú activo. */
export function destinoActivo(pathname: string, search = ''): string | undefined {
  const ruta = rutaDe(pathname)
  const q = new URLSearchParams(search)
  if (ruta?.nav === 'municipal') return q.get('rol') === 'enlace' ? 'municipal-enlace' : q.get('vista') === 'consolidado' ? 'municipal-consolidado' : 'municipal'
  return ruta?.nav
}

export function grupoDeDestino(id: string | undefined): GrupoNav | undefined {
  return GRUPOS_NAV.find((g) => g.items.some((i) => i.id === id))
}

export interface Miga {
  label: string
  href?: string
}

/** Nombres de entidades para las migas de detalle (los resuelve el shell con los datos). */
export interface ResolutorNombres {
  credito: (id: string) => { nombre: string; acreedor: string } | undefined
  disposicion: (creditoId: string, disposicionId: string) => { numero: string } | undefined
  reporte: (id: string) => string | undefined
  /** Crédito DEMO de la simulación (IT07), si existe en este navegador. */
  creditoDemo?: (id: string) => { nombre: string } | undefined
  /** Enlace al explorador (con la última búsqueda) y al explorador filtrado por banco. */
  explorador?: (banco?: string) => string
}

const destino = (id: string) => GRUPOS_NAV.flatMap((g) => g.items).find((i) => i.id === id)!

/**
 * Migas de pan: grupo › página › detalle. El último elemento es la página actual (sin enlace).
 * Deuda sigue la jerarquía banco → crédito → disposición; el banco enlaza al explorador filtrado.
 */
export function migas(pathname: string, search: string, nombres: ResolutorNombres): Miga[] {
  if (pathname === '/') return []
  const nav = destinoActivo(pathname, search)
  const grupo = grupoDeDestino(nav)
  const base: Miga[] = [{ label: 'Inicio', href: '/' }, ...(grupo?.label ? [{ label: grupo.label }] : [])]
  const partes = pathname.split('/').filter(Boolean).map(decodeURIComponent)

  if (partes[0] === 'deuda' && partes[1] === 'demo' && partes.length >= 3) {
    const explorador = { label: destino('deuda').label, href: (nombres.explorador ?? (() => '/deuda'))() }
    const demos = { label: 'Créditos DEMO (simulación)', href: '/deuda?vista=creditos#creditos-demo' }
    if (partes[2] === 'nuevo') return [...base, explorador, demos, { label: 'Nuevo crédito DEMO' }]
    const demo = nombres.creditoDemo?.(partes[2])
    if (!demo) return [...base, explorador, demos, { label: 'Crédito DEMO no encontrado' }]
    if (partes.length === 3) return [...base, explorador, demos, { label: demo.nombre }]
    const expediente = { label: demo.nombre, href: `/deuda/demo/${partes[2]}` }
    return [...base, explorador, demos, expediente, { label: partes[3] === 'reporte' ? 'Reporte de simulación' : 'Operación mensual' }]
  }

  if (partes[0] === 'deuda' && partes.length >= 2) {
    const credito = nombres.credito(partes[1])
    const aExplorador = nombres.explorador ?? ((b?: string) => (b ? `/deuda?banco=${encodeURIComponent(b)}` : '/deuda'))
    const explorador = { label: destino('deuda').label, href: aExplorador() }
    if (!credito) return [...base, explorador, { label: 'Crédito no encontrado' }]
    const banco = { label: credito.acreedor, href: aExplorador(credito.acreedor) }
    if (partes.length === 2) return [...base, explorador, banco, { label: credito.nombre }]
    if (partes[2] === 'operacion-mensual') return [...base, explorador, banco, { label: credito.nombre, href: `/deuda/${partes[1]}` }, { label: 'Operación mensual' }]
    const disp = nombres.disposicion(partes[1], partes[2])
    return [...base, explorador, banco, { label: credito.nombre, href: `/deuda/${partes[1]}` }, { label: disp ? `Disposición ${disp.numero}` : 'Disposición no encontrada' }]
  }

  if (partes[0] === 'reportes' && partes.length >= 2) {
    const catalogo = { label: destino('reportes').label, href: '/reportes' }
    if (partes[1] === 'ejecutivo') return [...base, { label: 'Reporte ejecutivo' }]
    if (partes[1] === 'operacion-mensual') return [...base, catalogo, { label: 'Reporte de operación mensual · técnico' }]
    if (partes[1] === 'seccion') return [...base, catalogo, { label: 'Vista previa de sección' }]
    return [...base, catalogo, { label: nombres.reporte(partes[1]) ?? 'Reporte no encontrado' }]
  }

  if (nav === 'municipal-consolidado' || nav === 'municipal-enlace')
    return [...base, { label: 'Captura municipal', href: '/municipal' }, { label: destino(nav).label }]

  if (nav === 'inteligencia') {
    const sub = SECCIONES_INTELIGENCIA.find((x) => x.id === subseccionInteligencia(pathname, search))
    return [...base, { label: sub?.label ?? tituloDeRuta(pathname) }]
  }

  return [...base, { label: nav ? destino(nav).label : tituloDeRuta(pathname) }]
}
