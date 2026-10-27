import { useEffect, useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { MUNICIPIOS_CAMPECHE, nuevaObligacion, resumirCaptura, validarCaptura, type Declaracion } from '@/data/municipal'
import { formatCurrency } from '@/utils/format'
import { monthLabel } from '@/utils/dates'
import { FormularioObligacion } from './FormularioObligacion'
import { puede } from '@/data/municipal/flujo'
import { etiquetaEstado } from '@/data/municipal/consolidado'
import { etiquetaCampo } from './PanelRevision'
import type { EstadoMunicipalApi } from './useEstadoMunicipal'

const PASOS = ['Municipio y periodo', 'Declaración', 'Obligaciones', 'Revisión y envío'] as const

const DECLARACIONES: { id: Declaracion; titulo: string; detalle: string }[] = [
  { id: 'sin-deuda', titulo: 'Sin deuda', detalle: 'El municipio no tiene obligaciones financieras vigentes en el mes.' },
  {
    id: 'sin-movimientos',
    titulo: 'Sin movimientos',
    detalle: 'Tiene obligaciones vigentes, pero en el mes no hubo disposiciones, amortizaciones, intereses ni cargos. Se registran sus saldos.',
  },
  { id: 'con-obligaciones', titulo: 'Registrar obligaciones', detalle: 'Captura cada obligación con sus saldos y movimientos del mes.' },
]

export function VistaEnlace({
  api,
  municipio,
  mes,
  setMunicipio,
  setMes,
}: {
  api: EstadoMunicipalApi
  municipio: string | null
  mes: string | null
  setMunicipio: (m: string) => void
  setMes: (m: string) => void
}) {
  const [paso, setPaso] = useState(0)
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null)
  const { periodos } = api.estado

  // Cada municipio y periodo es una captura distinta: se empieza desde el primer paso.
  useEffect(() => setPaso(0), [municipio, mes])

  if (periodos.length === 0) {
    return <EmptyState title="SAFIN aún no abre periodos" description="Cambia al rol Coordinador SAFIN para abrir un mes de reporte." />
  }

  const mesActivo = mes && periodos.includes(mes) ? mes : null
  const municipioActivo = municipio && MUNICIPIOS_CAMPECHE.includes(municipio) ? municipio : null

  const selectores = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Select label="Municipio (simula el acceso del Enlace)" value={municipioActivo ?? ''} onChange={(e) => setMunicipio(e.target.value)}>
        <option value="" disabled>
          Elige un municipio
        </option>
        {MUNICIPIOS_CAMPECHE.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </Select>
      <Select label="Periodo abierto por SAFIN" value={mesActivo ?? ''} onChange={(e) => setMes(e.target.value)}>
        <option value="" disabled>
          Elige un periodo
        </option>
        {periodos.map((p) => (
          <option key={p} value={p}>
            {monthLabel(p)}
          </option>
        ))}
      </Select>
    </div>
  )

  if (!mesActivo || !municipioActivo) {
    return (
      <Card>
        <CardHeader title="Acceso del Enlace municipal" subtitle="Sin autenticación hasta la iteración D: el municipio se elige aquí." />
        {selectores}
      </Card>
    )
  }

  const c = api.captura(mesActivo, municipioActivo)
  const errores = validarCaptura(c)
  // "enviado" aquí significa "fuera de las manos del Enlace": en revisión, validado o congelado.
  const enviado = !puede(c, 'enlace', 'editar')
  const observada = c.estado === 'observado'
  const pendientesSafin = c.observaciones.filter((o) => !o.atendida)
  const resumen = resumirCaptura(c)
  const actualizar = (f: Parameters<typeof api.actualizarCaptura>[2]) => api.actualizarCaptura(mesActivo, municipioActivo, f)
  const pasoVisible = c.declaracion === 'sin-deuda' && paso === 2 ? 3 : paso
  const etiquetaMes = monthLabel(mesActivo).toLowerCase()

  return (
    <div className="space-y-5">
      <Card>
        {selectores}
        <p className="mt-3 text-[11px] text-on-surface-variant" aria-live="polite">
          {enviado
            ? `${etiquetaEstado(c.estado)} · último envío (simulado) el ${new Date(c.enviado!).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })} · versión ${c.versiones.length}`
            : !api.almacenDisponible
              ? 'Este navegador no permite guardar: los cambios se perderán al recargar.'
              : c.actualizado
                ? `Borrador guardado en este navegador · ${new Date(c.actualizado).toLocaleTimeString('es-MX', { timeStyle: 'short' })}. Puedes cerrar y retomarlo después en este mismo navegador.`
                : 'Al capturar, el borrador se guarda solo en este navegador (no es un servidor).'}
        </p>
      </Card>

      {(c.estado === 'enviado' || c.estado === 'corregido') && (
        <InlineNotice tone="success">
          Reporte de {municipioActivo} para {etiquetaMes} {c.estado === 'corregido' ? 'corregido y reenviado' : 'enviado'} <strong>(simulado)</strong>:
          no se transmitió a ningún servidor; quedó en este navegador y está en revisión de SAFIN.
        </InlineNotice>
      )}
      {(c.estado === 'validado' || c.estado === 'congelado') && (
        <InlineNotice tone="success">
          SAFIN {c.estado === 'congelado' ? 'validó y congeló' : 'validó'} el reporte de {etiquetaMes} (versión {c.versiones.length}). Ya no se modifica.
        </InlineNotice>
      )}
      {observada && (
        <InlineNotice tone="warning">
          <strong>SAFIN observó el reporte y lo devolvió.</strong> Corrige y reenvía:
          <ul className="mt-1 list-disc pl-4">
            {pendientesSafin.map((o) => (
              <li key={o.id}>
                {etiquetaCampo(o.campo)}
                {o.obligacionId ? ` · ${c.obligaciones.find((x) => x.id === o.obligacionId)?.acreedor ?? 'obligación'}` : ''}: {o.texto}
              </li>
            ))}
          </ul>
        </InlineNotice>
      )}

      <nav aria-label="Pasos" className="flex flex-wrap gap-2">
        {PASOS.map((p, i) => {
          const omitido = i === 2 && c.declaracion === 'sin-deuda'
          return (
            <button
              key={p}
              type="button"
              disabled={omitido}
              aria-current={pasoVisible === i ? 'step' : undefined}
              onClick={() => setPaso(i)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                pasoVisible === i ? 'border-outline-variant bg-primary-container text-primary' : 'border-outline-variant bg-tile text-on-surface-variant hover:bg-surface-container-low'
              } disabled:opacity-40`}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-tile text-[11px] ring-1 ring-inset ring-current">{i + 1}</span>
              {p}
              {omitido && ' (no aplica)'}
            </button>
          )
        })}
      </nav>

      {pasoVisible === 0 && (
        <Card>
          <CardHeader title="1. Confirma municipio y periodo" />
          <label className="flex items-start gap-2 text-sm text-on-surface">
            <input
              type="checkbox"
              disabled={enviado}
              checked={c.confirmado}
              onChange={(e) => actualizar((x) => ({ ...x, confirmado: e.target.checked }))}
              className="mt-0.5 h-4 w-4 rounded border-outline-variant text-primary"
            />
            Confirmo que reporto por el municipio de <strong>{municipioActivo}</strong> el periodo <strong>{etiquetaMes}</strong>.
          </label>
          <Siguiente onClick={() => setPaso(1)} />
        </Card>
      )}

      {pasoVisible === 1 && (
        <Card>
          <CardHeader title="2. Declaración del mes" />
          <div role="radiogroup" aria-label="Declaración" className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {DECLARACIONES.map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={c.declaracion === d.id}
                disabled={enviado}
                onClick={() =>
                  actualizar((x) => ({
                    ...x,
                    declaracion: d.id,
                    obligaciones: d.id !== 'sin-deuda' && x.obligaciones.length === 0 ? [nuevaObligacion(crypto.randomUUID())] : x.obligaciones,
                  }))
                }
                className={`rounded-lg border p-4 text-left ${c.declaracion === d.id ? 'border-primary bg-primary-container/60 ring-1 ring-outline-variant' : 'border-outline-variant bg-tile hover:bg-surface-container-low'}`}
              >
                <div className="text-sm font-semibold text-on-surface">{d.titulo}</div>
                <div className="mt-1 text-xs text-on-surface-variant">{d.detalle}</div>
              </button>
            ))}
          </div>
          {c.declaracion === 'sin-deuda' && c.obligaciones.length > 0 && (
            <div className="mt-3">
              <InlineNotice tone="warning">
                Hay {c.obligaciones.length} obligación(es) capturada(s). Con "sin deuda" no se envían.{' '}
                <button type="button" className="font-medium underline" onClick={() => actualizar((x) => ({ ...x, obligaciones: [] }))}>
                  Eliminarlas
                </button>
              </InlineNotice>
            </div>
          )}
          <Siguiente onClick={() => setPaso(c.declaracion === 'sin-deuda' ? 3 : 2)} />
        </Card>
      )}

      {pasoVisible === 2 && (
        <div className="space-y-4">
          {c.obligaciones.map((o, i) => (
            <FormularioObligacion
              key={o.id}
              o={o}
              numero={i + 1}
              errores={errores.filter((e) => e.obligacionId === o.id)}
              soloLectura={enviado}
              observaciones={pendientesSafin.filter((x) => x.obligacionId === o.id)}
              sinMovimientos={c.declaracion === 'sin-movimientos'}
              onCambio={(nueva) => actualizar((x) => ({ ...x, obligaciones: x.obligaciones.map((y) => (y.id === o.id ? nueva : y)) }))}
              onEliminar={() => actualizar((x) => ({ ...x, obligaciones: x.obligaciones.filter((y) => y.id !== o.id) }))}
            />
          ))}
          {!enviado && (
            <button
              type="button"
              onClick={() => actualizar((x) => ({ ...x, obligaciones: [...x.obligaciones, nuevaObligacion(crypto.randomUUID())] }))}
              className="rounded-md border border-dashed border-outline-variant bg-tile px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-low"
            >
              + Agregar obligación
            </button>
          )}
          <div className="flex justify-end">
            <Siguiente onClick={() => setPaso(3)} />
          </div>
        </div>
      )}

      {pasoVisible === 3 && (
        <Card>
          <CardHeader title="4. Revisión y envío" subtitle={`${municipioActivo} · ${etiquetaMes}`} />
          <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <Dato k="Declaración" v={DECLARACIONES.find((d) => d.id === c.declaracion)?.titulo ?? 'Sin elegir'} />
            <Dato k="Obligaciones" v={String(resumen.obligaciones)} />
            <Dato k="Saldo inicial" v={formatCurrency(resumen.saldoInicial)} />
            <Dato k="Saldo final" v={formatCurrency(resumen.saldoFinal)} />
            <Dato k="Disposiciones del mes" v={formatCurrency(resumen.disposiciones)} />
            <Dato k="Amortizaciones del mes" v={formatCurrency(resumen.amortizaciones)} />
            <Dato k="Intereses del mes" v={formatCurrency(resumen.intereses)} />
            <Dato k="Comisiones y otros" v={formatCurrency(resumen.comisiones)} />
          </dl>
          {resumen.conDiferencia > 0 && (
            <p className="mt-3 text-xs text-on-warning-container">{resumen.conDiferencia} obligación(es) con diferencia en el control orientativo (explicada para poder enviar).</p>
          )}
          {errores.length > 0 ? (
            <div className="mt-4">
              <InlineNotice tone="error">
                <strong>Antes de enviar:</strong>
                <ul className="mt-1 list-disc pl-4">
                  {errores.map((e, i) => (
                    <li key={i}>{e.mensaje}</li>
                  ))}
                </ul>
              </InlineNotice>
            </div>
          ) : (
            !enviado && <p className="mt-4 text-xs text-on-surface-variant">Todo listo. El envío es simulado: no se transmite a ningún servidor.</p>
          )}
          {!enviado && (
            <button
              type="button"
              disabled={errores.length > 0}
              onClick={() => setErrorEnvio(api.enviarCaptura(mesActivo, municipioActivo))}
              className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary disabled:opacity-50"
            >
              {observada ? 'Reenviar corrección (simulado)' : 'Enviar a SAFIN (simulado)'}
            </button>
          )}
          {errorEnvio && (
            <p role="alert" className="mt-2 text-xs text-error">
              {errorEnvio}
            </p>
          )}
        </Card>
      )}
    </div>
  )
}

function Siguiente({ onClick }: { onClick: () => void }) {
  return (
    <div className="mt-4">
      <button type="button" onClick={onClick} className="rounded-md border border-outline-variant bg-tile px-4 py-2 text-sm font-medium text-on-surface hover:bg-surface-container-low">
        Siguiente →
      </button>
    </div>
  )
}

function Dato({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-[10px] font-medium uppercase tracking-wide text-on-surface-variant">{k}</dt>
      <dd className="tabular-nums text-on-surface">{v}</dd>
    </div>
  )
}
