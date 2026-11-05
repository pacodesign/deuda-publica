import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, Popover } from '@ds/index'
import { GRUPOS_NAV, type GrupoNav } from '@/navegacion/mapa'
import styles from './NavPildoras.module.css'

/** Secciones del menú horizontal (sin «Funciones auxiliares», que sigue en el menú lateral). */
/** `directo`: la sección enlaza a un solo destino aunque su grupo tenga varios (sin desplegable). */
const SECCIONES: { grupo: string; etiqueta: string; directo?: string }[] = [
  { grupo: 'inicio', etiqueta: 'Inicio' },
  { grupo: 'deuda', etiqueta: 'Deuda y expedientes' },
  { grupo: 'reportes', etiqueta: 'Reportes', directo: '/reportes' },
  { grupo: 'consulta', etiqueta: 'Consulta y análisis' },
  { grupo: 'municipal', etiqueta: 'Municipios' },
  { grupo: 'inteligencia', etiqueta: 'Inteligencia financiera' },
]

/**
 * Menú horizontal de botones totalmente redondeados bajo la barra superior (cuando el menú lateral
 * está oculto). Secciones de un solo destino son enlaces; las de varios abren un menú desplegable.
 */
export function NavPildoras({ activo }: { activo: string | undefined }) {
  const oculta = useOcultarAlBajar()
  const ref = useRef<HTMLElement>(null)
  // Con el foco o un desplegable abierto dentro del menú, no se esconde.
  const conFoco = () => !!ref.current?.contains(document.activeElement)
  return (
    <nav
      ref={ref}
      aria-label="Secciones"
      className={`${styles.nav} ${oculta && !conFoco() ? styles.oculta : ''} ds-no-print`}
      data-no-imprimir
    >
      <ul className={styles.lista}>
        {SECCIONES.map((s) => {
          const grupo = GRUPOS_NAV.find((g) => g.id === s.grupo)
          if (!grupo) return null
          const esActivo = grupo.items.some((i) => i.id === activo)
          return (
            <li key={s.grupo}>
              {grupo.items.length === 1 || s.directo ? (
                <Link to={s.directo ?? grupo.items[0].href} className={`${styles.pildora} ${esActivo ? styles.activa : ''}`} aria-current={esActivo ? 'page' : undefined}>
                  {s.etiqueta}
                </Link>
              ) : (
                <PildoraDesplegable grupo={grupo} etiqueta={s.etiqueta} activo={activo} esActivo={esActivo} />
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Margen de scroll desde arriba en el que el menú siempre se muestra, y umbral para ignorar temblores. */
const ZONA_SUPERIOR = 80
const UMBRAL = 6

/** Al bajar se esconde (sube hacia la barra); al subir, o cerca del inicio, reaparece (baja). */
function useOcultarAlBajar() {
  const [oculta, setOculta] = useState(false)
  useEffect(() => {
    let ultimo = window.scrollY
    let frame = 0
    const alDesplazar = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const y = window.scrollY
        if (y <= ZONA_SUPERIOR) setOculta(false)
        else if (y > ultimo + UMBRAL) setOculta(true)
        else if (y < ultimo - UMBRAL) setOculta(false)
        else return
        ultimo = y
      })
    }
    window.addEventListener('scroll', alDesplazar, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', alDesplazar)
    }
  }, [])
  return oculta
}

function PildoraDesplegable({ grupo, etiqueta, activo, esActivo }: { grupo: GrupoNav; etiqueta: string; activo: string | undefined; esActivo: boolean }) {
  const [abierto, setAbierto] = useState(false)
  const ancla = useRef<HTMLButtonElement>(null)
  const cerrar = useCallback(() => setAbierto(false), [])
  const id = `secciones-${grupo.id}`
  return (
    <span className="ds-popover-anchor" style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        ref={ancla}
        type="button"
        className={`${styles.pildora} ${esActivo ? styles.activa : ''}`}
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => setAbierto((v) => !v)}
      >
        {etiqueta}
        <Icon name={abierto ? 'expand_less' : 'expand_more'} size={18} />
      </button>
      <Popover open={abierto} onClose={cerrar} anchorRef={ancla} id={id} align="start" width={300} aria-label={etiqueta}>
        <ul className={styles.menu}>
          {grupo.items.map((i) => (
            <li key={i.id}>
              <Link to={i.href} className={`${styles.opcion} ${i.id === activo ? styles.opcionActiva : ''}`} aria-current={i.id === activo ? 'page' : undefined} onClick={cerrar}>
                <Icon name={i.icon} size={20} />
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </Popover>
    </span>
  )
}
