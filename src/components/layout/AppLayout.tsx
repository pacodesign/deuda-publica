import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Badge, Breadcrumbs, Button, Drawer, Icon, IconButton, NavigationList, Tag, Text } from '@ds/index'
import { useAppState } from '@/context/AppStateContext'
import { CORTES, REPORTES, creditoPorId, disposicionPorId } from '@/data'
import { repositorioSimulacion } from '@/data/simulacion/almacen'
import { reporteVisual } from '@/data/reportes/visual'
import { hrefExplorador } from '@/navegacion/contexto'
import { GRUPOS_NAV, destinoActivo, migas, tituloDeRuta, universoDeRuta, usoPeriodoDeRuta, type ResolutorNombres } from '@/navegacion/mapa'
import { UniversoTag } from '@/components/ui/Universo'
import { etiquetaPeriodo } from '@/utils/periodos'
import { usePageTitle } from '@/shared/usePageTitle'
import { useRouteFocus } from '@/shared/useRouteFocus'
import { SelectorTema } from './SelectorTema'
import { NavPildoras } from './NavPildoras'
import styles from './shell.module.css'
import logoSafin from '@/assets/marca/safin-deuda-publica.svg'
import logoSafinOscuro from '@/assets/marca/safin-deuda-publica-oscuro.svg'
import isotipoSafin from '@/assets/marca/safin-isotipo.svg'
import isotipoSafinOscuro from '@/assets/marca/safin-isotipo-oscuro.svg'

const ALT_LOGO = 'SAFIN · Gobierno del Estado de Campeche · Deuda Pública'
const CLAVE_MENU_OCULTO = 'deuda-proto:menu-oculto:v1'

const NOMBRES: ResolutorNombres = {
  credito: (id) => creditoPorId(id),
  disposicion: (c, d) => disposicionPorId(c, d).disposicion,
  reporte: (id) => REPORTES.find((r) => r.id === id)?.nombre ?? (reporteVisual(id) ? `${reporteVisual(id)!.codigo} · vista previa demo` : undefined),
  creditoDemo: (id) => repositorioSimulacion().estado().creditos.find((c) => c.id === id),
  explorador: hrefExplorador,
}

/**
 * Shell de la app (design system): barra superior con acceso persistente a Reportes, navegación
 * agrupada por tareas (lateral o Drawer), migas de pan y título de página sobre el lienzo.
 */
export function AppLayout() {
  const { pathname, search } = useLocation()
  const { usuario, corteSistema, seleccionReporte, periodo } = useAppState()
  const [drawerAbierto, setDrawerAbierto] = useState(false)
  // Escritorio (≥ 1024px): la barra lateral se puede ocultar; la preferencia se recuerda en este navegador.
  const [menuOculto, setMenuOculto] = useState(() => {
    try {
      // Por omisión el menú lateral está oculto y se navega con el menú de secciones bajo la barra superior.
      return localStorage.getItem(CLAVE_MENU_OCULTO) !== '0'
    } catch {
      return true
    }
  })
  const alternarMenu = () =>
    setMenuOculto((v) => {
      try {
        localStorage.setItem(CLAVE_MENU_OCULTO, v ? '0' : '1')
      } catch {
        /* sin almacenamiento: solo dura la sesión */
      }
      return !v
    })
  const mainRef = useRef<HTMLElement>(null)
  const asideRef = useRef<HTMLElement>(null)
  useRouteFocus(mainRef)
  // Alto real de la cabecera fija (barra superior + menú de secciones) para los elementos sticky de las páginas.
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('[data-cabecera]')
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--altura-cabecera', `${Math.round(el.getBoundingClientRect().height)}px`))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // El menú es largo: al cambiar de ruta, el destino activo queda visible dentro de la barra lateral.
  useEffect(() => {
    asideRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
  }, [pathname, search])
  const titulo = tituloDeRuta(pathname)
  // Detalle de crédito (/deuda/:id, sin los DEMO): solo migas; sin título visible ni línea de periodo.
  const soloMigas = /^\/deuda\/(?!demo(\/|$))[^/]+\/?$/.test(pathname)
  usePageTitle(titulo)
  const corte = CORTES.find((c) => c.id === corteSistema)
  const ruta = migas(pathname, search, NOMBRES)
  const usoPeriodo = usoPeriodoDeRuta(pathname)
  const enReporte = seleccionReporte.length

  const grupos = GRUPOS_NAV.map((g) => ({
    ...g,
    items: g.items.map((i) => (i.id === 'ejecutivo' && enReporte > 0 ? { ...i, badge: enReporte } : i)),
  }))
  const nav = (onNavigate?: () => void) => (
    <NavigationList groups={grupos} activeId={destinoActivo(pathname, search)} aria-label="Navegación principal" onNavigate={onNavigate} />
  )

  return (
    <div className={`${styles.shell} ${menuOculto ? styles.shellMenuOculto : ''}`}>
      <a href="#contenido" className="ds-skip-link" onClick={(e) => (e.preventDefault(), mainRef.current?.focus())}>
        Saltar al contenido
      </a>
      <div className={`${styles.cabecera} ds-no-print`} data-cabecera data-no-imprimir>
      <header className={styles.header}>
        <IconButton icon="menu" label="Abrir menú de navegación" className={styles.menuBtn} onClick={() => setDrawerAbierto(true)} aria-expanded={drawerAbierto} />
        <IconButton
          icon={menuOculto ? 'menu' : 'menu_open'}
          label={menuOculto ? 'Mostrar menú lateral' : 'Ocultar menú lateral'}
          className={styles.colapsarBtn}
          onClick={alternarMenu}
          aria-expanded={!menuOculto}
          aria-controls="menu-lateral"
        />
        <Link to="/" className={styles.brand}>
          {/* Logo SAFIN: versión completa (≥ 600px) e isotipo (móvil), cada una en claro y oscuro. */}
          <img src={logoSafin} alt={ALT_LOGO} className={`${styles.logo} ${styles.logoCompleto} ${styles.logoClaro}`} />
          <img src={logoSafinOscuro} alt={ALT_LOGO} className={`${styles.logo} ${styles.logoCompleto} ${styles.logoOscuro}`} />
          <img src={isotipoSafin} alt={ALT_LOGO} className={`${styles.logo} ${styles.logoIsotipo} ${styles.logoClaro}`} />
          <img src={isotipoSafinOscuro} alt={ALT_LOGO} className={`${styles.logo} ${styles.logoIsotipo} ${styles.logoOscuro}`} />
          <span className={styles.prototipo}>Prototipo</span>
        </Link>
        <div className={styles.headerEnd}>
          {/* Acceso persistente a Reportes (todas las pantallas y tamaños). */}
          <span className={styles.reportesTexto}>
            <Button variant="tonal" size="small" icon="description" href="/reportes">
              Reportes
            </Button>
            {enReporte > 0 && (
              <Button
                variant="outlined"
                size="small"
                icon="playlist_add_check"
                href="/reportes/ejecutivo"
                title={seleccionReporte.map((e) => `${e.titulo} · ${e.etiquetaPeriodo}`).join('\n')}
              >
                {`Reporte ejecutivo: ${enReporte}`}
              </Button>
            )}
          </span>
          <span className={styles.reportesIcono}>
            {enReporte > 0 ? (
              <Badge content={enReporte} label={`${enReporte} elementos en el reporte ejecutivo`}>
                <IconButton icon="description" variant="tonal" label="Reporte ejecutivo" href="/reportes/ejecutivo" />
              </Badge>
            ) : (
              <IconButton icon="description" variant="tonal" label="Reportes" href="/reportes" />
            )}
          </span>
          <span className={styles.corte}>
            <Tag label={`Último corte cargado: ${corte?.label ?? '—'}`} icon="cloud_done" />
          </span>
          <SelectorTema />
          <div className={styles.usuario}>
            <span className={styles.avatar} aria-hidden>
              <Icon name="person" size={20} />
            </span>
            <span className={styles.usuarioTexto}>
              <Text variant="label-large" as="span">
                {usuario.nombre}
              </Text>
              <Text variant="body-small" color="on-surface-variant" as="span">
                {usuario.rol}
              </Text>
            </span>
          </div>
        </div>
      </header>
      {menuOculto && <NavPildoras activo={destinoActivo(pathname, search)} />}
      </div>

      <aside ref={asideRef} id="menu-lateral" className={`${styles.aside} ds-no-print`} data-no-imprimir hidden={menuOculto}>
        {nav()}
        <AvisoDemostracion />
      </aside>

      <Drawer open={drawerAbierto} onClose={() => setDrawerAbierto(false)} label="Menú de navegación" className="ds-no-print">
        <div className={styles.drawerHead}>
          <Text variant="title-small" as="p">
            Deuda Pública
          </Text>
          <IconButton icon="close" label="Cerrar menú" onClick={() => setDrawerAbierto(false)} />
        </div>
        {nav(() => setDrawerAbierto(false))}
        <AvisoDemostracion />
      </Drawer>

      <main id="contenido" ref={mainRef} tabIndex={-1} className={styles.main}>
        {/* La entrada se reinicia por página, no al cambiar filtros o periodo en la URL. */}
        <div key={pathname} className={styles.contenido}>
          {pathname === '/' ? (
            // Inicio: sin migas, título, universo ni periodo; la página muestra su propio saludo como h1.
            null
          ) : (
            <div className={`${styles.encabezado} ds-no-print`} data-no-imprimir>
              {ruta.length > 0 && <Breadcrumbs items={ruta} className={styles.migas} />}
              {soloMigas ? (
                // Detalle de crédito: la página ya muestra el nombre del crédito y su periodo; el h1 queda para lectores de pantalla.
                <Text variant="headline-small" as="h1" className="ds-visually-hidden">
                  {titulo}
                </Text>
              ) : (
              <>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Text variant="headline-small" as="h1">
                  {titulo}
                </Text>
                <UniversoTag universo={universoDeRuta(pathname)} />
              </div>
              {/* Corte de consulta (periodo compartido) vs corte de sistema (último cargado): nunca se presentan como la misma fecha. */}
              <Text variant="body-medium" color="on-surface-variant">
                {usoPeriodo === 'compartido' ? (
                  <>
                    Periodo consultado: <strong className="font-medium text-on-surface">{etiquetaPeriodo(periodo)}</strong> · último corte cargado:{' '}
                    {corte?.label.toLowerCase()}
                  </>
                ) : (
                  <>
                    {usoPeriodo} · último corte cargado: {corte?.label.toLowerCase()}
                  </>
                )}
              </Text>
              </>
              )}
            </div>
          )}
          <div className={styles.pagina}>
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}

function AvisoDemostracion() {
  return (
    <div className={styles.aviso}>
      <Tag label="Demostración" icon="science" tone="warning" />
      <Text variant="body-small" color="on-surface-variant">
        Datos no oficiales, simulados para validar la experiencia.
      </Text>
    </div>
  )
}
