import { useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { Drawer } from '@/components/ui/Drawer'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { MUNICIPIOS_CAMPECHE, textoInvitacion, type EstadoCaptura } from '@/data/municipal'
import { etiquetaEstado } from '@/data/municipal/consolidado'
import { addMonths, monthLabel } from '@/utils/dates'
import { PanelRevision } from './PanelRevision'
import { ConsolidadoMunicipal } from './ConsolidadoMunicipal'
import type { EstadoMunicipalApi } from './useEstadoMunicipal'

const ESTADOS: EstadoCaptura[] = ['sin-iniciar', 'borrador', 'enviado', 'observado', 'corregido', 'validado', 'congelado']
const REVISABLES: EstadoCaptura[] = ['enviado', 'observado', 'corregido', 'validado', 'congelado']
const TONO: Partial<Record<EstadoCaptura, 'brand' | 'neutral'>> = { enviado: 'brand', corregido: 'brand' }

/** Meses que SAFIN puede abrir: los 12 anteriores al mes en curso. */
function mesesAbribles(): string[] {
  const hoy = new Date()
  const actual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`
  return Array.from({ length: 12 }, (_, i) => addMonths(actual, -(i + 1)))
}

export function enlaceEnlaceMunicipal(municipio: string, mes: string): string {
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}#/municipal?rol=enlace&municipio=${encodeURIComponent(municipio)}&mes=${mes}`
}

const diasDesde = (iso: string | null) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)) : null)

export function VistaCoordinador({ api, mes, setMes }: { api: EstadoMunicipalApi; mes: string | null; setMes: (m: string) => void }) {
  const opciones = mesesAbribles()
  const [pestana, setPestana] = useState<'bandeja' | 'consolidado'>('bandeja')
  const [mesNuevo, setMesNuevo] = useState(opciones[0])
  const [filtro, setFiltro] = useState<EstadoCaptura | 'todos'>('todos')
  const [revisando, setRevisando] = useState<string | null>(null)
  const [invitacion, setInvitacion] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const { periodos } = api.estado
  const activo = mes && periodos.includes(mes) ? mes : periodos[periodos.length - 1] ?? null

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
    } catch {
      setCopiado(false)
    }
  }

  const textoInv = invitacion && activo ? textoInvitacion(invitacion, monthLabel(activo).toLowerCase(), enlaceEnlaceMunicipal(invitacion, activo)) : ''
  const conteo = (e: EstadoCaptura) => (activo ? MUNICIPIOS_CAMPECHE.filter((m) => api.captura(activo, m).estado === e).length : 0)
  const visibles = activo ? MUNICIPIOS_CAMPECHE.filter((m) => filtro === 'todos' || api.captura(activo, m).estado === filtro) : []

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Vista del coordinador" className="flex gap-4 border-b border-outline-variant" data-no-imprimir>
        {(
          [
            ['bandeja', 'Bandeja de revisión'],
            ['consolidado', 'Consolidado'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={pestana === id}
            onClick={() => setPestana(id)}
            className={`-mb-px border-b-2 px-1 pb-2 text-sm font-medium ${pestana === id ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {pestana === 'consolidado' ? (
        <ConsolidadoMunicipal api={api} />
      ) : (
        <>
          <Card>
            <CardHeader title="Periodos de reporte" subtitle="Periodicidad mensual: hipótesis por confirmar con SAFIN" />
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-56">
                <Select label="Mes" value={mesNuevo} onChange={(e) => setMesNuevo(e.target.value)}>
                  {opciones.map((m) => (
                    <option key={m} value={m}>
                      {monthLabel(m)}
                      {periodos.includes(m) ? ' · abierto' : ''}
                    </option>
                  ))}
                </Select>
              </div>
              <button
                type="button"
                disabled={periodos.includes(mesNuevo)}
                onClick={() => {
                  api.abrirPeriodo(mesNuevo)
                  setMes(mesNuevo)
                }}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary disabled:opacity-50"
              >
                Abrir periodo
              </button>
            </div>
            {periodos.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-on-surface-variant">Periodos abiertos:</span>
                {periodos.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={p === activo}
                    onClick={() => {
                      setMes(p)
                      setRevisando(null)
                    }}
                    className={`rounded-full border px-2.5 py-1 ${p === activo ? 'border-outline-variant bg-primary-container text-primary' : 'border-outline-variant bg-tile text-on-surface-variant hover:bg-surface-container-low'}`}
                  >
                    {monthLabel(p)}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {!activo ? (
            <EmptyState title="Aún no hay periodos abiertos" description="Abre un mes o carga el escenario de demostración (abajo)." />
          ) : (
            <Card padded={false}>
              <div className="p-5 pb-3">
                <CardHeader
                  title={`Bandeja · ${monthLabel(activo)}`}
                  subtitle={`${ESTADOS.map((e) => `${etiquetaEstado(e)} ${conteo(e)}`).join(' · ')} · catálogo de 13 municipios a confirmar`}
                />
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Filtrar por estado">
                  {(['todos', ...ESTADOS] as const).map((e) => (
                    <button
                      key={e}
                      type="button"
                      role="radio"
                      aria-checked={filtro === e}
                      onClick={() => setFiltro(e)}
                      className={`rounded-full border px-2.5 py-1 text-xs ${filtro === e ? 'border-outline-variant bg-primary-container text-primary' : 'border-outline-variant bg-tile text-on-surface-variant hover:bg-surface-container-low'}`}
                    >
                      {e === 'todos' ? 'Todos' : etiquetaEstado(e)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant text-left text-[11px] uppercase tracking-wide text-on-surface-variant">
                      <th className="px-5 py-2">Municipio</th>
                      <th className="px-3 py-2">Estado</th>
                      <th className="px-3 py-2">Versión</th>
                      <th className="px-3 py-2">Días desde el envío</th>
                      <th className="px-3 py-2">Observaciones pendientes</th>
                      <th className="px-5 py-2 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map((m) => {
                      const c = api.captura(activo, m)
                      const dias = diasDesde(c.enviado)
                      return (
                        <tr key={m} className={`border-b border-outline-variant last:border-0 ${revisando === m ? 'bg-primary-container/40' : ''}`}>
                          <td className="px-5 py-2.5 font-medium text-on-surface">{m}</td>
                          <td className="px-3 py-2.5">
                            <Badge tone={TONO[c.estado] ?? 'neutral'}>{etiquetaEstado(c.estado)}</Badge>
                          </td>
                          <td className="px-3 py-2.5 text-xs text-on-surface-variant">{c.versiones.length ? `v${c.versiones.length}` : '—'}</td>
                          <td className="px-3 py-2.5 text-xs tabular-nums text-on-surface-variant">{dias === null ? '—' : dias}</td>
                          <td className="px-3 py-2.5 text-xs text-on-surface-variant">{c.observaciones.filter((o) => !o.atendida).length || '—'}</td>
                          <td className="px-5 py-2.5 text-right">
                            {REVISABLES.includes(c.estado) ? (
                              <button
                                type="button"
                                onClick={() => setRevisando(m)}
                                className="rounded-md border border-outline-variant bg-tile px-2.5 py-1 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                Revisar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setCopiado(false)
                                  setInvitacion(m)
                                }}
                                className="rounded-md border border-outline-variant bg-tile px-2.5 py-1 text-xs font-medium text-on-surface hover:bg-surface-container-low"
                              >
                                Preparar invitación
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                    {visibles.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-6 text-center text-xs text-on-surface-variant">
                          Ningún municipio en este estado.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {activo && revisando && (
            <PanelRevision key={`${activo}|${revisando}`} api={api} c={api.captura(activo, revisando)} onCerrar={() => setRevisando(null)} />
          )}

          <Card>
            <CardHeader title="Datos de demostración" subtitle="Solo en este navegador. El escenario usa acreedores genéricos y montos ficticios marcados DEMO." />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('¿Cargar el escenario de demostración (3T 2026)? Reemplaza lo capturado en este navegador.')) {
                    api.cargarEscenario()
                    setMes('2026-09')
                    setRevisando(null)
                  }
                }}
                className="rounded-md border border-outline-variant bg-tile px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low"
              >
                Cargar escenario de demostración
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('¿Borrar todos los periodos y capturas de demostración de este navegador?')) {
                    api.restablecer()
                    setRevisando(null)
                  }
                }}
                className="rounded-md border border-outline-variant bg-tile px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low"
              >
                Restablecer datos de demostración
              </button>
            </div>
          </Card>
        </>
      )}

      <Drawer open={invitacion !== null} onClose={() => setInvitacion(null)} title={`Invitación · ${invitacion ?? ''}`} subtitle="Texto preparado; no se envía">
        <div className="space-y-3">
          <InlineNotice tone="warning">
            <strong>No se envía.</strong> El prototipo no tiene correo: este texto solo se muestra para validar el contenido y el
            flujo con SAFIN.
          </InlineNotice>
          <pre className="whitespace-pre-wrap rounded-md bg-surface-container-low px-3 py-2 text-xs text-on-surface">{textoInv}</pre>
          <button
            type="button"
            onClick={() => copiar(textoInv)}
            className="rounded-md border border-outline-variant bg-tile px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low"
          >
            {copiado ? 'Texto copiado' : 'Copiar texto'}
          </button>
          <p className="text-[11px] text-on-surface-variant">
            El acceso de ejemplo abre la vista del Enlace municipal en este mismo navegador. No hay autenticación hasta la iteración D.
          </p>
        </div>
      </Drawer>
    </div>
  )
}
