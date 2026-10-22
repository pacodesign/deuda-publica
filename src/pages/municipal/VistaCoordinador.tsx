import { useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { Drawer } from '@/components/ui/Drawer'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { MUNICIPIOS_CAMPECHE, textoInvitacion, type EstadoCaptura } from '@/data/municipal'
import { addMonths, monthLabel } from '@/utils/dates'
import type { EstadoMunicipalApi } from './useEstadoMunicipal'

const ETIQUETA_ESTADO: Record<EstadoCaptura, string> = { 'sin-iniciar': 'Sin iniciar', borrador: 'Borrador', enviado: 'Enviado (simulado)' }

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

export function VistaCoordinador({ api, mes, setMes }: { api: EstadoMunicipalApi; mes: string | null; setMes: (m: string) => void }) {
  const opciones = mesesAbribles()
  const [mesNuevo, setMesNuevo] = useState(opciones[0])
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

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Abrir periodo de reporte" subtitle="Periodicidad mensual: hipótesis por confirmar con SAFIN" />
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
            className="rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Abrir periodo
          </button>
        </div>
        {periodos.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-ink-500">Periodos abiertos:</span>
            {periodos.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={p === activo}
                onClick={() => setMes(p)}
                className={`rounded-full border px-2.5 py-1 ${p === activo ? 'border-brand-300 bg-brand-50 text-brand-800' : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'}`}
              >
                {monthLabel(p)}
              </button>
            ))}
          </div>
        )}
      </Card>

      {!activo ? (
        <EmptyState title="Aún no hay periodos abiertos" description="Abre un mes para que los Enlaces municipales puedan reportar." />
      ) : (
        <Card padded={false}>
          <div className="p-5 pb-3">
            <CardHeader
              title={`Municipios · ${monthLabel(activo)}`}
              subtitle={`Sin iniciar ${conteo('sin-iniciar')} · Borrador ${conteo('borrador')} · Enviado ${conteo('enviado')} · catálogo de 13 municipios a confirmar con SAFIN`}
            />
          </div>
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left text-[11px] uppercase tracking-wide text-ink-500">
                  <th className="px-5 py-2">Municipio</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2">Última actualización</th>
                  <th className="px-5 py-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {MUNICIPIOS_CAMPECHE.map((m) => {
                  const c = api.captura(activo, m)
                  return (
                    <tr key={m} className="border-b border-ink-100 last:border-0">
                      <td className="px-5 py-2.5 font-medium text-ink-800">{m}</td>
                      <td className="px-3 py-2.5">
                        <Badge tone={c.estado === 'enviado' ? 'brand' : 'neutral'}>{ETIQUETA_ESTADO[c.estado]}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-ink-500">
                        {c.actualizado ? new Date(c.actualizado).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setCopiado(false)
                            setInvitacion(m)
                          }}
                          className="rounded-md border border-ink-200 bg-white px-2.5 py-1 text-xs font-medium text-ink-700 hover:bg-ink-50"
                        >
                          Preparar invitación
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Datos de demostración" subtitle="Borra los periodos y capturas guardados en este navegador." />
        <button
          type="button"
          onClick={() => {
            if (window.confirm('¿Borrar todos los periodos y capturas de demostración de este navegador?')) api.restablecer()
          }}
          className="rounded-md border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50"
        >
          Restablecer datos de demostración
        </button>
      </Card>

      <Drawer open={invitacion !== null} onClose={() => setInvitacion(null)} title={`Invitación · ${invitacion ?? ''}`} subtitle="Texto preparado; no se envía">
        <div className="space-y-3">
          <InlineNotice tone="warning">
            <strong>No se envía.</strong> El prototipo no tiene correo: este texto solo se muestra para validar el contenido y el
            flujo con SAFIN.
          </InlineNotice>
          <pre className="whitespace-pre-wrap rounded-md bg-ink-50 px-3 py-2 text-xs text-ink-800">{textoInv}</pre>
          <button
            type="button"
            onClick={() => copiar(textoInv)}
            className="rounded-md border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50"
          >
            {copiado ? 'Texto copiado' : 'Copiar texto'}
          </button>
          <p className="text-[11px] text-ink-500">
            El acceso de ejemplo abre la vista del Enlace municipal en este mismo navegador. No hay autenticación hasta la iteración D.
          </p>
        </div>
      </Drawer>
    </div>
  )
}
