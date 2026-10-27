import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BentoGrid, Button, Chip, Tabs, Text, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { EstadoTag } from './EstadoTag'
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
  // La pestaña vive en la URL (?vista=consolidado) para enlazarla desde el menú.
  const [sp, setSp] = useSearchParams()
  const pestana: 'bandeja' | 'consolidado' = sp.get('vista') === 'consolidado' ? 'consolidado' : 'bandeja'
  const setPestana = (v: 'bandeja' | 'consolidado') =>
    setSp(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (v === 'consolidado') next.set('vista', v)
        else next.delete('vista')
        return next
      },
      { replace: true },
    )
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
    <div className="flex flex-col gap-6">
      <div className="ds-no-print" data-no-imprimir>
        <Tabs
          aria-label="Vista del coordinador"
          idPrefix="coord"
          fullWidth={false}
          items={[
            { id: 'bandeja', label: 'Bandeja de revisión', icon: 'inbox' },
            { id: 'consolidado', label: 'Consolidado', icon: 'summarize' },
          ]}
          value={pestana}
          onChange={(v) => setPestana(v as 'bandeja' | 'consolidado')}
        />
      </div>

      {pestana === 'consolidado' ? (
        <ConsolidadoMunicipal api={api} />
      ) : (
        <>
          <BentoGrid>
          <Tile title="Periodos de reporte" icon="calendar_month" subtitle="Periodicidad mensual: hipótesis por confirmar con SAFIN">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <Select label="Mes" value={mesNuevo} onChange={(e) => setMesNuevo(e.target.value)}>
                  {opciones.map((m) => (
                    <option key={m} value={m}>
                      {monthLabel(m)}
                      {periodos.includes(m) ? ' · abierto' : ''}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                icon="add"
                disabled={periodos.includes(mesNuevo)}
                onClick={() => {
                  api.abrirPeriodo(mesNuevo)
                  setMes(mesNuevo)
                }}
              >
                Abrir periodo
              </Button>
            </div>
            {periodos.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Text variant="label-large" color="on-surface-variant" as="span">
                  Periodos abiertos:
                </Text>
                {periodos.map((p) => (
                  <Chip
                    key={p}
                    variant="filter"
                    label={monthLabel(p)}
                    selected={p === activo}
                    onClick={() => {
                      setMes(p)
                      setRevisando(null)
                    }}
                  />
                ))}
              </div>
            )}
          </Tile>

          {!activo ? (
            <div className="col-span-full">
              <EmptyState title="Aún no hay periodos abiertos" description="Abre un mes o carga el escenario de demostración (abajo)." />
            </div>
          ) : (
            <Tile
              padding="none"
              title={`Bandeja · ${monthLabel(activo)}`}
              icon="inbox"
              subtitle={`${ESTADOS.map((e) => `${etiquetaEstado(e)} ${conteo(e)}`).join(' · ')} · catálogo de 13 municipios a confirmar`}
            >
              <div className="flex flex-wrap gap-2 px-6 pb-4 max-sm:px-4" role="group" aria-label="Filtrar por estado">
                {(['todos', ...ESTADOS] as const).map((e) => (
                  <Chip key={e} variant="filter" label={e === 'todos' ? 'Todos' : etiquetaEstado(e)} selected={filtro === e} onClick={() => setFiltro(e)} />
                ))}
              </div>
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-y border-outline-variant text-left text-sm font-medium text-on-surface-variant">
                      <th className="px-6 py-3">Municipio</th>
                      <th className="px-3 py-3">Estado</th>
                      <th className="px-3 py-3">Versión</th>
                      <th className="px-3 py-3">Días desde el envío</th>
                      <th className="px-3 py-3">Observaciones pendientes</th>
                      <th className="px-6 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibles.map((m) => {
                      const c = api.captura(activo, m)
                      const dias = diasDesde(c.enviado)
                      return (
                        <tr key={m} className={`border-b border-outline-variant last:border-0 ${revisando === m ? 'bg-primary-container text-on-primary-container' : ''}`}>
                          <th scope="row" className="px-6 py-3 text-left font-semibold">{m}</th>
                          <td className="px-3 py-3">
                            <EstadoTag estado={c.estado} />
                          </td>
                          <td className="px-3 py-3 text-xs text-on-surface-variant">{c.versiones.length ? `v${c.versiones.length}` : '—'}</td>
                          <td className="px-3 py-3 text-xs tabular-nums text-on-surface-variant">{dias === null ? '—' : dias}</td>
                          <td className="px-3 py-3 text-xs text-on-surface-variant">{c.observaciones.filter((o) => !o.atendida).length || '—'}</td>
                          <td className="px-6 py-3 text-right">
                            {REVISABLES.includes(c.estado) ? (
                              <Button variant="outlined" size="small" icon="rate_review" onClick={() => setRevisando(m)}>
                                Revisar<span className="ds-visually-hidden"> {m}</span>
                              </Button>
                            ) : (
                              <Button
                                variant="text"
                                size="small"
                                icon="mail"
                                onClick={() => {
                                  setCopiado(false)
                                  setInvitacion(m)
                                }}
                              >
                                Preparar invitación<span className="ds-visually-hidden"> para {m}</span>
                              </Button>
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
            </Tile>
          )}

          {activo && revisando && (
            <div className="col-span-full">
              <PanelRevision key={`${activo}|${revisando}`} api={api} c={api.captura(activo, revisando)} onCerrar={() => setRevisando(null)} />
            </div>
          )}

          <Tile title="Datos de demostración" icon="science" variant="tonal" subtitle="Solo en este navegador. El escenario usa acreedores genéricos y montos ficticios marcados DEMO.">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outlined"
                size="small"
                icon="dataset"
                onClick={() => {
                  if (window.confirm('¿Cargar el escenario de demostración (3T 2026)? Reemplaza lo capturado en este navegador.')) {
                    api.cargarEscenario()
                    setMes('2026-09')
                    setRevisando(null)
                  }
                }}
              >
                Cargar escenario de demostración
              </Button>
              <Button
                variant="text"
                size="small"
                color="error"
                icon="delete"
                onClick={() => {
                  if (window.confirm('¿Borrar todos los periodos y capturas de demostración de este navegador?')) {
                    api.restablecer()
                    setRevisando(null)
                  }
                }}
              >
                Restablecer datos de demostración
              </Button>
            </div>
          </Tile>
          </BentoGrid>
        </>
      )}

      <Drawer open={invitacion !== null} onClose={() => setInvitacion(null)} title={`Invitación · ${invitacion ?? ''}`} subtitle="Texto preparado; no se envía">
        <div className="space-y-3">
          <InlineNotice tone="warning">
            <strong>No se envía.</strong> El prototipo no tiene correo: este texto solo se muestra para validar el contenido y el
            flujo con SAFIN.
          </InlineNotice>
          <pre className="whitespace-pre-wrap rounded-nested bg-surface-container-high px-4 py-3 text-[13px] text-on-surface">{textoInv}</pre>
          <Button variant="tonal" size="small" icon={copiado ? 'check' : 'content_copy'} onClick={() => copiar(textoInv)}>
            {copiado ? 'Texto copiado' : 'Copiar texto'}
          </Button>
          <p className="text-xs text-on-surface-variant">
            El acceso de ejemplo abre la vista del Enlace municipal en este mismo navegador. No hay autenticación hasta la iteración D.
          </p>
        </div>
      </Drawer>
    </div>
  )
}
