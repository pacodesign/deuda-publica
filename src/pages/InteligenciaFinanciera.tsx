import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Icon, Text } from '@ds/index'
import { UniversoTag } from '@/components/ui/Universo'
import { useAppState } from '@/context/AppStateContext'
import { DISPONIBILIDAD } from '@/data'
import { PERIODOS_SDA, periodoSdaParaCorte } from '@/data/sda'
import { SECCIONES_INTELIGENCIA, type SeccionInteligencia } from '@/navegacion/mapa'
import { resolverPeriodo } from '@/utils/periodos'
import SistemaAlertas from './SistemaAlertas'
import CostoFinanciero from './CostoFinanciero'
import Proyeccion from './Proyeccion'
import styles from './InteligenciaFinanciera.module.css'

/** Distancia desde arriba (barra superior + margen) a partir de la cual una sección se considera la actual. */
const UMBRAL = 120
const idSeccion = (id: string) => `seccion-inteligencia-${id}`

/** Sección actual según el scroll: la última cuyo inicio ya pasó el umbral (o la última si se llegó al final). */
function seccionVisible(): string {
  const finDePagina = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
  if (finDePagina) return SECCIONES_INTELIGENCIA[SECCIONES_INTELIGENCIA.length - 1].id
  let actual = SECCIONES_INTELIGENCIA[0].id
  for (const s of SECCIONES_INTELIGENCIA) {
    const el = document.getElementById(idSeccion(s.id))
    if (el && el.getBoundingClientRect().top <= UMBRAL) actual = s.id
  }
  return actual
}

function EncabezadoSeccion({ s }: { s: SeccionInteligencia }) {
  return (
    <header className={styles.encabezado}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Text variant="title-large" as="h2" id={`${idSeccion(s.id)}-titulo`} className="flex items-center gap-2" style={{ fontWeight: 'var(--md-ref-weight-semibold)' }}>
          <Icon name={s.icon} className="text-primary" />
          {s.label}
        </Text>
        <UniversoTag universo={s.universo} />
      </div>
      <Text variant="title-small" color="on-surface-variant" as="p">
        {s.pregunta}
      </Text>
    </header>
  )
}

/**
 * Inteligencia financiera para deuda: Sistema de Alertas, comparativo interestatal, costo financiero y
 * proyección en una sola página. Un submenú a la izquierda indica la sección visible según el scroll y
 * lleva a cada una. Cada sección reutiliza su pantalla existente (mismos cálculos).
 */
export default function InteligenciaFinanciera() {
  const [params, setParams] = useSearchParams()
  const pedida = params.get('seccion')
  const [activa, setActiva] = useState(SECCIONES_INTELIGENCIA.some((s) => s.id === pedida) ? pedida! : SECCIONES_INTELIGENCIA[0].id)

  // Una sola medición SHCP para Alertas y Comparativo (misma regla que la pantalla: la del periodo consultado).
  const { periodo } = useAppState()
  const corte = resolverPeriodo(periodo, DISPONIBILIDAD).corteSaldo
  const [medicion, setMedicion] = useState((corte ? periodoSdaParaCorte(corte) : null) ?? PERIODOS_SDA[PERIODOS_SDA.length - 1])

  // Mientras se desplaza por un clic del submenú, el scroll no cambia la sección activa.
  const desplazandoHacia = useRef<string | null>(null)

  const reflejarEnUrl = useCallback(
    (id: string) =>
      setParams(
        (prev) => {
          if (prev.get('seccion') === id) return prev
          const next = new URLSearchParams(prev)
          next.set('seccion', id)
          return next
        },
        { replace: true },
      ),
    [setParams],
  )

  // Seguimiento del scroll (scrollspy).
  useEffect(() => {
    let cuadro = 0
    const alDesplazar = () => {
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => {
        const visible = seccionVisible()
        if (desplazandoHacia.current) {
          if (visible === desplazandoHacia.current) desplazandoHacia.current = null
          return
        }
        setActiva((a) => (a === visible ? a : visible))
      })
    }
    window.addEventListener('scroll', alDesplazar, { passive: true })
    return () => {
      window.removeEventListener('scroll', alDesplazar)
      cancelAnimationFrame(cuadro)
    }
  }, [])

  useEffect(() => reflejarEnUrl(activa), [activa, reflejarEnUrl])

  // Llegada con ?seccion= (o desde una ruta anterior redirigida): lleva a esa sección. Las gráficas de las
  // secciones anteriores ajustan su alto después del primer render, así que se realinea mientras la página
  // se estabiliza; si el usuario empieza a desplazarse, se deja de realinear.
  useEffect(() => {
    if (!pedida || pedida === SECCIONES_INTELIGENCIA[0].id) return
    let usuarioMovio = false
    const marcar = () => (usuarioMovio = true)
    const eventos = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const
    eventos.forEach((e) => window.addEventListener(e, marcar, { passive: true }))
    const tiempos = [0, 150, 400, 800, 1400].map((ms) => window.setTimeout(() => !usuarioMovio && irA(pedida, false), ms))
    const fin = window.setTimeout(() => (desplazandoHacia.current = null), 1600)
    return () => {
      tiempos.forEach(clearTimeout)
      clearTimeout(fin)
      eventos.forEach((e) => window.removeEventListener(e, marcar))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // En la franja horizontal (móvil), la sección activa siempre queda a la vista.
  const listaRef = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const lista = listaRef.current
    const item = lista?.querySelector<HTMLElement>('[aria-current="location"]')
    if (!lista || !item || lista.scrollWidth <= lista.clientWidth) return
    lista.scrollTo({ left: item.offsetLeft - lista.clientWidth / 2 + item.offsetWidth / 2, behavior: 'smooth' })
  }, [activa])

  function irA(id: string, suave = true) {
    const el = document.getElementById(idSeccion(id))
    if (!el) return
    desplazandoHacia.current = id
    setActiva(id)
    el.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' })
    if (suave) el.focus({ preventScroll: true })
  }

  return (
    <div className={styles.pagina}>
      <nav aria-label="Secciones de inteligencia financiera" className={`${styles.submenu} ds-no-print`} data-no-imprimir>
        <Text variant="label-medium" color="on-surface-variant" as="p" className={styles.submenuTitulo}>
          En esta página
        </Text>
        <ol ref={listaRef} className={styles.lista}>
          {SECCIONES_INTELIGENCIA.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className={`${styles.item} ds-state-layer ${activa === s.id ? styles.activo : ''}`}
                aria-current={activa === s.id ? 'location' : undefined}
                onClick={() => irA(s.id)}
              >
                <Icon name={s.icon} size={20} filled={activa === s.id} />
                <span>{s.label}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className={styles.contenido}>
        <section id={idSeccion('alertas')} tabIndex={-1} aria-labelledby={`${idSeccion('alertas')}-titulo`} className={styles.seccion}>
          <EncabezadoSeccion s={SECCIONES_INTELIGENCIA[0]} />
          <SistemaAlertas embebido={{ vista: 'campeche', medicion, setMedicion, mostrarSelector: true, mostrarPie: false }} />
        </section>
        <section id={idSeccion('comparativo')} tabIndex={-1} aria-labelledby={`${idSeccion('comparativo')}-titulo`} className={styles.seccion}>
          <EncabezadoSeccion s={SECCIONES_INTELIGENCIA[1]} />
          <SistemaAlertas embebido={{ vista: 'comparativo', medicion, setMedicion, mostrarSelector: false, mostrarPie: true }} />
        </section>
        <section id={idSeccion('costo')} tabIndex={-1} aria-labelledby={`${idSeccion('costo')}-titulo`} className={styles.seccion}>
          <EncabezadoSeccion s={SECCIONES_INTELIGENCIA[2]} />
          <CostoFinanciero embebido />
        </section>
        <section id={idSeccion('proyeccion')} tabIndex={-1} aria-labelledby={`${idSeccion('proyeccion')}-titulo`} className={styles.seccion}>
          <EncabezadoSeccion s={SECCIONES_INTELIGENCIA[3]} />
          <Proyeccion embebido />
        </section>
      </div>
    </div>
  )
}
