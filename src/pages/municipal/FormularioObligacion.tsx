import type { ReactNode } from 'react'
import { conciliar, type ErrorCaptura, type Observacion, type Obligacion } from '@/data/municipal'
import { etiquetaCampo } from './PanelRevision'
import { formatCurrency } from '@/utils/format'
import { IconFileText } from '@/components/icons'

const PROPUESTO = 'propuesto · por validar'

function Campo({ etiqueta, requerido, error, ayuda, children }: { etiqueta: string; requerido?: boolean; error?: string; ayuda?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-medium text-ink-600">
        {etiqueta}
        {requerido ? <span className="text-brand-800"> *</span> : <span className="font-normal text-ink-400"> (opcional)</span>}
      </span>
      {children}
      {ayuda && !error && <span className="text-[10.5px] text-ink-400">{ayuda}</span>}
      {error && (
        <span role="alert" className="text-[11px] text-red-700">
          {error}
        </span>
      )}
    </label>
  )
}

const claseInput = (error?: string) =>
  `w-full rounded-md border bg-white px-3 py-2 text-sm text-ink-800 outline-none focus:ring-1 ${
    error ? 'border-red-400 focus:border-red-500 focus:ring-red-500' : 'border-ink-200 focus:border-brand-500 focus:ring-brand-500'
  } disabled:bg-ink-50 disabled:text-ink-500`

function Monto({ valor, onCambio, error, deshabilitado }: { valor: number | null; onCambio: (v: number | null) => void; error?: string; deshabilitado?: boolean }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      min={0}
      step="0.01"
      value={valor ?? ''}
      disabled={deshabilitado}
      aria-invalid={Boolean(error)}
      onChange={(e) => onCambio(e.target.value === '' ? null : Number(e.target.value))}
      className={`${claseInput(error)} text-right tabular-nums`}
    />
  )
}

/** Formulario de una obligación con su control orientativo de conciliación. */
export function FormularioObligacion({
  o,
  numero,
  errores,
  soloLectura,
  sinMovimientos,
  observaciones = [],
  onCambio,
  onEliminar,
}: {
  o: Obligacion
  numero: number
  errores: ErrorCaptura[]
  soloLectura: boolean
  sinMovimientos: boolean
  /** Observaciones pendientes de SAFIN sobre esta obligación. */
  observaciones?: Observacion[]
  onCambio: (o: Obligacion) => void
  onEliminar: () => void
}) {
  const err = (campo: string) => errores.find((e) => e.campo === campo)?.mensaje
  const set = <K extends keyof Obligacion>(k: K, v: Obligacion[K]) => onCambio({ ...o, [k]: v })
  const c = conciliar(o)

  return (
    <fieldset className="rounded-lg border border-ink-200 bg-white p-4" disabled={soloLectura}>
      <legend className="px-1 text-sm font-semibold text-ink-900">
        Obligación {numero}
        {o.acreedor && <span className="font-normal text-ink-500"> · {o.acreedor}</span>}
      </legend>
      {observaciones.length > 0 && (
        <ul className="mb-3 space-y-1 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-inset ring-amber-200">
          {observaciones.map((x) => (
            <li key={x.id}>
              <strong>Observación de SAFIN · {etiquetaCampo(x.campo)}:</strong> {x.texto}
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Campo etiqueta="Acreedor" requerido error={err('acreedor')}>
          <input value={o.acreedor} onChange={(e) => set('acreedor', e.target.value)} className={claseInput(err('acreedor'))} aria-invalid={Boolean(err('acreedor'))} />
        </Campo>
        <Campo etiqueta="Identificador o número de contrato" ayuda={PROPUESTO}>
          <input value={o.identificador} onChange={(e) => set('identificador', e.target.value)} className={claseInput()} />
        </Campo>
        <Campo etiqueta="Clave de inscripción RPU" ayuda={`Si existe · ${PROPUESTO}`}>
          <input value={o.claveRpu} onChange={(e) => set('claveRpu', e.target.value)} className={claseInput()} />
        </Campo>
        <Campo etiqueta="Saldo inicial del mes (MXN)" requerido error={err('saldoInicial')}>
          <Monto valor={o.saldoInicial} onCambio={(v) => set('saldoInicial', v)} error={err('saldoInicial')} />
        </Campo>
        <Campo etiqueta="Disposiciones del mes (MXN)" error={err('disposiciones')} ayuda={PROPUESTO}>
          <Monto valor={o.disposiciones} onCambio={(v) => set('disposiciones', v)} error={err('disposiciones')} deshabilitado={sinMovimientos} />
        </Campo>
        <Campo etiqueta="Amortizaciones del mes (MXN)" error={err('amortizaciones')} ayuda={PROPUESTO}>
          <Monto valor={o.amortizaciones} onCambio={(v) => set('amortizaciones', v)} error={err('amortizaciones')} deshabilitado={sinMovimientos} />
        </Campo>
        <Campo etiqueta="Intereses del mes (MXN)" error={err('intereses')} ayuda={PROPUESTO}>
          <Monto valor={o.intereses} onCambio={(v) => set('intereses', v)} error={err('intereses')} deshabilitado={sinMovimientos} />
        </Campo>
        <Campo etiqueta="Comisiones y otros cargos (MXN)" error={err('comisiones')} ayuda={PROPUESTO}>
          <Monto valor={o.comisiones} onCambio={(v) => set('comisiones', v)} error={err('comisiones')} deshabilitado={sinMovimientos} />
        </Campo>
        <Campo etiqueta="Saldo final del mes (MXN)" requerido error={err('saldoFinal')}>
          <Monto valor={o.saldoFinal} onCambio={(v) => set('saldoFinal', v)} error={err('saldoFinal')} />
        </Campo>
        <Campo etiqueta="Fecha del último movimiento" error={err('fechaMovimiento')} ayuda={PROPUESTO}>
          <input type="date" value={o.fechaMovimiento} onChange={(e) => set('fechaMovimiento', e.target.value)} className={claseInput(err('fechaMovimiento'))} />
        </Campo>
        <Campo etiqueta="Evidencia (estado de cuenta, oficio)" ayuda="El prototipo solo registra el nombre del archivo; no lo sube.">
          <input
            type="file"
            multiple
            onChange={(e) => {
              set('evidencias', [...o.evidencias, ...Array.from(e.target.files ?? []).map((f) => f.name)])
              e.target.value = ''
            }}
            className="text-xs text-ink-600 file:mr-2 file:rounded-md file:border file:border-ink-200 file:bg-white file:px-2 file:py-1 file:text-xs"
          />
          {o.evidencias.length > 0 && (
            <ul className="mt-1 space-y-0.5 text-[11px] text-ink-600">
              {o.evidencias.map((n, i) => (
                <li key={`${n}-${i}`} className="flex items-center gap-2">
                  <IconFileText width={12} height={12} className="text-ink-400" aria-hidden />
                  {n}
                  {!soloLectura && (
                    <button type="button" className="text-ink-400 hover:text-red-700" onClick={() => set('evidencias', o.evidencias.filter((_, j) => j !== i))} aria-label={`Quitar ${n}`}>
                      ✕
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Campo>
      </div>

      {err('movimientos') && (
        <p role="alert" className="mt-3 text-xs text-red-700">
          {err('movimientos')}
        </p>
      )}

      <div className={`mt-4 rounded-md px-3 py-2.5 text-xs ${c.requiereExplicacion ? 'bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-200' : 'bg-ink-50 text-ink-700'}`}>
        <p className="font-medium">Control orientativo de saldo</p>
        {c.esperado === null ? (
          <p className="mt-0.5">Captura saldo inicial y saldo final para ver el control.</p>
        ) : (
          <p className="mt-0.5 tabular-nums">
            Saldo final esperado = saldo inicial + disposiciones − amortizaciones = {formatCurrency(c.esperado)}. Capturado:{' '}
            {formatCurrency(o.saldoFinal ?? 0)}. Diferencia: {formatCurrency(c.diferencia ?? 0)}
            {c.requiereExplicacion ? '.' : ' · cuadra (tolerancia $1).'}
          </p>
        )}
        <p className="mt-0.5 text-[11px] opacity-80">Intereses y comisiones son costos del mes: no cambian el saldo. El control no bloquea el envío.</p>
        {c.requiereExplicacion && (
          <label className="mt-2 flex flex-col gap-1">
            <span className="font-medium">Explica la diferencia (reestructura, ajuste, error de origen…)</span>
            <textarea
              rows={2}
              value={o.explicacionDiferencia}
              onChange={(e) => set('explicacionDiferencia', e.target.value)}
              className={claseInput(err('explicacionDiferencia'))}
              aria-invalid={Boolean(err('explicacionDiferencia'))}
            />
            {err('explicacionDiferencia') && <span className="text-[11px] text-red-700">{err('explicacionDiferencia')}</span>}
          </label>
        )}
      </div>

      {!soloLectura && (
        <div className="mt-3 text-right">
          <button type="button" onClick={onEliminar} className="text-xs font-medium text-ink-500 hover:text-red-700">
            Eliminar obligación
          </button>
        </div>
      )}
    </fieldset>
  )
}
