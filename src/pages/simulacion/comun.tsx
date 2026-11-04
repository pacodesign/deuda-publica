/**
 * Piezas compartidas de las pantallas de simulación DEMO (IT07): lectura del almacén con refresco, rutas,
 * marca DEMO y formatos. Todo lo que se muestra aquí es hipotético y lo dice.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Icon, Tag, Text } from '@ds/index'
import { InlineNotice } from '@/components/ui/States'
import { CLAVE_HISTORIAL_SIMULACION, CLAVE_SIMULACION, historialDeSimulacion, repositorioSimulacion, type EstadoSimulacion } from '@/data/simulacion/almacen'
import { LEYENDA_SIMULACION } from '@/data/simulacion/tipos'
import { etiquetaFecha, formatearDiferencia, formatearImporte } from '@/utils/insumos'

/** Estado de la simulación con refresco explícito tras cada escritura y al cambiar en otra pestaña. */
export function useSimulacion() {
  const [tick, setTick] = useState(0)
  const refrescar = useCallback(() => setTick((t) => t + 1), [])
  useEffect(() => {
    const alCambiar = (e: StorageEvent) => {
      if (e.key === CLAVE_SIMULACION || e.key === CLAVE_HISTORIAL_SIMULACION) refrescar()
    }
    window.addEventListener('storage', alCambiar)
    return () => window.removeEventListener('storage', alCambiar)
  }, [refrescar])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const estado: EstadoSimulacion = useMemo(() => repositorioSimulacion().estado(), [tick])
  return { estado, repo: repositorioSimulacion(), historial: historialDeSimulacion(), refrescar, tick }
}

export const hrefExpedienteDemo = (id: string, seccion?: string) => `/deuda/demo/${encodeURIComponent(id)}${seccion ? `?seccion=${seccion}` : ''}`
export function hrefOperacionDemo(id: string, c: { mes?: string | null; disposicion?: string | null } = {}) {
  const q = new URLSearchParams()
  if (c.mes) q.set('mes', c.mes)
  if (c.disposicion) q.set('disposicion', c.disposicion)
  const s = q.toString()
  return `/deuda/demo/${encodeURIComponent(id)}/operacion-mensual${s ? `?${s}` : ''}`
}
export function hrefReporteDemo(id: string, c: { desde?: string; hasta?: string } = {}) {
  const q = new URLSearchParams()
  if (c.desde) q.set('desde', c.desde)
  if (c.hasta) q.set('hasta', c.hasta)
  const s = q.toString()
  return `/deuda/demo/${encodeURIComponent(id)}/reporte${s ? `?${s}` : ''}`
}

export const monto = (v: string | null | undefined) => (v === null || v === undefined ? 'No disponible' : formatearImporte(v))
export const diferencia = (v: string | null | undefined) => (v === null || v === undefined ? 'No disponible' : formatearDiferencia(v))
export const fecha = (v: string | null | undefined) => (v ? etiquetaFecha(v) : '—')
export const fechaCorta = (v: string | null | undefined) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : '—')
export const fechaLocal = (iso: string) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

/** Marca DEMO visible + leyenda. */
export function MarcaDemo({ compacta = false }: { compacta?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Tag label="DEMO" icon="science" tone="warning" />
      {!compacta && (
        <Text variant="body-small" color="on-surface-variant">
          {LEYENDA_SIMULACION}. Contrato, tasas y solicitudes hipotéticos; no son registros de SAFIN ni de SHCP.
        </Text>
      )}
    </div>
  )
}

/** Aviso del almacenamiento local (persistencia real disponible y sus límites). */
export function AvisoAlmacen({ estado }: { estado: EstadoSimulacion }) {
  return (
    <>
      {!estado.persistente && <InlineNotice tone="warning">El almacenamiento local no está disponible: la simulación vive en memoria y se perderá al recargar.</InlineNotice>}
      {estado.bloqueado && <InlineNotice tone="error" title="Simulación en solo lectura">{estado.bloqueado}</InlineNotice>}
      {!estado.bloqueado && estado.problemas.length > 0 && (
        <InlineNotice tone="warning" title="Registros locales no verificados">
          {estado.problemas.length} registro(s) de la simulación no pasaron la validación y no se usan; se conservan sin cambios. Créditos en solo lectura:{' '}
          {estado.creditosBloqueados.join(', ') || 'ninguno'}.
        </InlineNotice>
      )}
    </>
  )
}

export function Dato({ k, children, nota, className = '' }: { k: string; children: ReactNode; nota?: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-xs font-medium text-on-surface-variant">{k}</dt>
      <dd className="break-words tabular-nums">{children}</dd>
      {nota && <dd className="text-[11px] text-on-surface-variant">{nota}</dd>}
    </div>
  )
}

/** Estado de un paso del circuito (icono + texto, nunca solo color). */
export function EstadoPaso({ ok, texto }: { ok: boolean | 'parcial'; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px]">
      <Icon name={ok === true ? 'check_circle' : ok === 'parcial' ? 'pending' : 'radio_button_unchecked'} size={18} className={ok === true ? 'text-primary' : 'text-on-surface-variant'} />
      {texto}
    </span>
  )
}

export const th = 'py-2 pr-3 text-left text-xs font-medium text-on-surface-variant'
/** Contenedor desplazable de una tabla ancha: enfocable con teclado para poder desplazarlo (WCAG 2.1.1). */
export const desplazable = (etiqueta: string) => ({ className: 'overflow-x-auto', tabIndex: 0, role: 'region', 'aria-label': etiqueta }) as const
export const td = 'py-2 pr-3 tabular-nums align-top'

/** Archivo elegido en el navegador: solo metadatos; el contenido no se lee ni se guarda. */
export function documentoDe(f: File | null | undefined) {
  return f ? { nombre: f.name.slice(0, 255), tipo: (f.type || 'desconocido').slice(0, 100), kb: Math.max(0, Math.round(f.size / 1024)) } : null
}
