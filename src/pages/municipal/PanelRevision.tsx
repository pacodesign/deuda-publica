import { useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { InlineNotice } from '@/components/ui/States'
import { conciliar, resumirCaptura, type Captura, type Observacion } from '@/data/municipal'
import { compararVersiones, puede } from '@/data/municipal/flujo'
import { etiquetaEstado } from '@/data/municipal/consolidado'
import { formatCurrency } from '@/utils/format'
import { monthLabel } from '@/utils/dates'
import type { EstadoMunicipalApi } from './useEstadoMunicipal'

const CAMPOS: { id: string; label: string }[] = [
  { id: 'acreedor', label: 'Acreedor' },
  { id: 'saldoInicial', label: 'Saldo inicial' },
  { id: 'disposiciones', label: 'Disposiciones' },
  { id: 'amortizaciones', label: 'Amortizaciones' },
  { id: 'intereses', label: 'Intereses' },
  { id: 'comisiones', label: 'Comisiones y otros' },
  { id: 'saldoFinal', label: 'Saldo final' },
  { id: 'fechaMovimiento', label: 'Fecha del último movimiento' },
  { id: 'evidencias', label: 'Evidencia' },
  { id: 'explicacionDiferencia', label: 'Explicación de diferencia' },
]
export const etiquetaCampo = (id: string | null) => (id ? CAMPOS.find((c) => c.id === id)?.label ?? id : 'General')

const fechaCorta = (iso: string) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
const valorTexto = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : Array.isArray(v) ? v.join(', ') : typeof v === 'number' ? formatCurrency(v) : String(v))

type Borrador = Omit<Observacion, 'fecha' | 'version' | 'atendida'>

/** Revisión de una captura por el Coordinador SAFIN. */
export function PanelRevision({ api, c, onCerrar }: { api: EstadoMunicipalApi; c: Captura; onCerrar: () => void }) {
  const [pendientes, setPendientes] = useState<Borrador[]>([])
  const [obligacionId, setObligacionId] = useState<string>('')
  const [campo, setCampo] = useState<string>('')
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [comparar, setComparar] = useState<number | null>(null)
  const r = resumirCaptura(c)
  const accion = (f: () => string | null) => {
    const e = f()
    setError(e)
    if (!e) setPendientes([])
  }

  return (
    <Card>
      <CardHeader
        title={`Revisión · ${c.municipio} · ${monthLabel(c.periodo)}`}
        subtitle={`${etiquetaEstado(c.estado)} · versión ${c.versiones.length || '—'}${c.enviado ? ` · enviado ${fechaCorta(c.enviado)}` : ''}`}
        action={
          <button type="button" onClick={onCerrar} className="text-xs font-medium text-on-surface-variant hover:text-on-surface">
            Cerrar
          </button>
        }
      />

      {c.estado === 'congelado' && (
        <InlineNotice tone="success">Versión congelada: es la definitiva del prototipo y ya no se modifica.</InlineNotice>
      )}

      <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        {[
          ['Declaración', c.declaracion === 'sin-deuda' ? 'Sin deuda' : c.declaracion === 'sin-movimientos' ? 'Sin movimientos' : 'Con obligaciones'],
          ['Saldo inicial', formatCurrency(r.saldoInicial)],
          ['Amortizaciones', formatCurrency(r.amortizaciones)],
          ['Saldo final', formatCurrency(r.saldoFinal)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-[10px] font-medium uppercase tracking-wide text-on-surface-variant">{k}</dt>
            <dd className="tabular-nums text-on-surface">{v}</dd>
          </div>
        ))}
      </dl>

      {c.declaracion !== 'sin-deuda' && c.obligaciones.length > 0 && (
        <div className="mt-4 overflow-x-auto scrollbar-thin">
          <table className="w-full border-collapse text-xs tabular-nums">
            <thead>
              <tr className="border-b border-outline-variant text-left text-[10.5px] uppercase text-on-surface-variant">
                <th className="px-2 py-1.5">Acreedor</th>
                <th className="px-2 py-1.5 text-right">Saldo inicial</th>
                <th className="px-2 py-1.5 text-right">Amortizaciones</th>
                <th className="px-2 py-1.5 text-right">Intereses</th>
                <th className="px-2 py-1.5 text-right">Saldo final</th>
                <th className="px-2 py-1.5">Control de saldo</th>
                <th className="px-2 py-1.5">Evidencia</th>
              </tr>
            </thead>
            <tbody>
              {c.obligaciones.map((o) => {
                const k = conciliar(o)
                return (
                  <tr key={o.id} className="border-b border-outline-variant align-top">
                    <td className="px-2 py-1.5">{o.acreedor}</td>
                    <td className="px-2 py-1.5 text-right">{valorTexto(o.saldoInicial)}</td>
                    <td className="px-2 py-1.5 text-right">{valorTexto(o.amortizaciones)}</td>
                    <td className="px-2 py-1.5 text-right">{valorTexto(o.intereses)}</td>
                    <td className="px-2 py-1.5 text-right">{valorTexto(o.saldoFinal)}</td>
                    <td className="px-2 py-1.5">
                      {k.diferencia === null ? '—' : k.requiereExplicacion ? `Diferencia ${formatCurrency(k.diferencia)}: ${o.explicacionDiferencia}` : 'Cuadra'}
                    </td>
                    <td className="px-2 py-1.5">{o.evidencias.length ? o.evidencias.join(', ') : 'Sin evidencia'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {c.observaciones.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-on-surface-variant">Observaciones</p>
          <ul className="space-y-1 text-xs">
            {c.observaciones.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-2">
                <Badge tone={o.atendida ? 'neutral' : 'brand'}>{o.atendida ? 'Atendida' : 'Pendiente'}</Badge>
                <span className="text-on-surface-variant">
                  v{o.version} · {etiquetaCampo(o.campo)}
                  {o.obligacionId ? ` · ${c.obligaciones.find((x) => x.id === o.obligacionId)?.acreedor ?? 'obligación'}` : ''}:
                </span>
                <span className="text-on-surface">{o.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {puede(c, 'safin', 'observar') && (
        <div className="mt-5 rounded-md border border-outline-variant p-3">
          <p className="mb-2 text-xs font-medium text-on-surface">Observar y devolver al Enlace municipal</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select value={obligacionId} onChange={(e) => setObligacionId(e.target.value)} aria-label="Obligación" className="rounded-md border border-outline-variant bg-tile px-2 py-1.5 text-xs">
              <option value="">General (toda la captura)</option>
              {c.obligaciones.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.acreedor || o.id}
                </option>
              ))}
            </select>
            <select value={campo} onChange={(e) => setCampo(e.target.value)} aria-label="Campo" disabled={!obligacionId} className="rounded-md border border-outline-variant bg-tile px-2 py-1.5 text-xs disabled:opacity-50">
              <option value="">Sin campo específico</option>
              {CAMPOS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Comentario para el Enlace" aria-label="Comentario" className="rounded-md border border-outline-variant px-2 py-1.5 text-xs" />
          </div>
          <button
            type="button"
            disabled={!texto.trim()}
            onClick={() => {
              setPendientes((p) => [...p, { id: crypto.randomUUID(), obligacionId: obligacionId || null, campo: obligacionId ? campo || null : null, texto: texto.trim() }])
              setTexto('')
            }}
            className="mt-2 rounded-md border border-outline-variant bg-tile px-3 py-1.5 text-xs font-medium text-on-surface hover:bg-surface-container-low disabled:opacity-50"
          >
            + Añadir observación
          </button>
          {pendientes.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-xs text-on-surface">
              {pendientes.map((p) => (
                <li key={p.id}>
                  • {etiquetaCampo(p.campo)}: {p.texto}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-xs text-error">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {puede(c, 'safin', 'observar') && (
          <button
            type="button"
            disabled={pendientes.length === 0}
            onClick={() => accion(() => api.observarCaptura(c.periodo, c.municipio, pendientes))}
            className="rounded-md border border-warning/30 bg-warning-container px-4 py-2 text-sm font-medium text-on-warning-container hover:bg-warning-container disabled:opacity-50"
          >
            Observar y devolver ({pendientes.length})
          </button>
        )}
        {puede(c, 'safin', 'validar') && (
          <button type="button" onClick={() => accion(() => api.validarCapturaSafin(c.periodo, c.municipio))} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary">
            Validar
          </button>
        )}
        {puede(c, 'safin', 'congelar') && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`¿Congelar la versión ${c.versiones.length} de ${c.municipio}? Ya no se podrá modificar.`)) accion(() => api.congelarCaptura(c.periodo, c.municipio))
            }}
            className="rounded-md border border-outline-variant bg-tile px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-low"
          >
            Congelar versión
          </button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div>
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-on-surface-variant">Historial (simulado)</p>
          <ol className="space-y-1.5 text-xs">
            {c.eventos.map((e, i) => (
              <li key={i} className="border-l-2 border-outline-variant pl-2">
                <span className="text-on-surface-variant">{fechaCorta(e.fecha)} · {e.rol === 'safin' ? 'SAFIN' : 'Enlace municipal'}</span>
                <div className="text-on-surface">
                  {e.accion} <span className="text-on-surface-variant">({etiquetaEstado(e.de)} → {etiquetaEstado(e.a)})</span>
                </div>
                {e.comentario && <div className="text-on-surface-variant">“{e.comentario}”</div>}
              </li>
            ))}
            {c.eventos.length === 0 && <li className="text-on-surface-variant">Sin eventos.</li>}
          </ol>
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-on-surface-variant">Versiones enviadas</p>
          <ul className="space-y-1 text-xs">
            {c.versiones.map((v) => (
              <li key={v.numero} className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-on-surface">v{v.numero}</span>
                <span className="text-on-surface-variant">{fechaCorta(v.fecha)}</span>
                {v.numero > 1 && (
                  <button type="button" onClick={() => setComparar(comparar === v.numero ? null : v.numero)} className="text-primary hover:underline">
                    {comparar === v.numero ? 'Ocultar cambios' : `Comparar con v${v.numero - 1}`}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {comparar && c.versiones[comparar - 1] && c.versiones[comparar - 2] && (
            <table className="mt-2 w-full text-[11px]">
              <thead>
                <tr className="text-left text-on-surface-variant">
                  <th className="py-1 pr-2">Obligación</th>
                  <th className="py-1 pr-2">Campo</th>
                  <th className="py-1 pr-2">Antes</th>
                  <th className="py-1">Después</th>
                </tr>
              </thead>
              <tbody>
                {compararVersiones(c.versiones[comparar - 2], c.versiones[comparar - 1]).map((d, i) => (
                  <tr key={i} className="border-t border-outline-variant">
                    <td className="py-1 pr-2">{d.obligacion}</td>
                    <td className="py-1 pr-2">{etiquetaCampo(d.campo)}</td>
                    <td className="py-1 pr-2">{valorTexto(d.antes)}</td>
                    <td className="py-1">{valorTexto(d.despues)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Card>
  )
}
