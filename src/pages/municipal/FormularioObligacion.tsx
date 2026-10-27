import { Alert, Button, Icon, IconButton, Text, TextField } from '@ds/index'
import { conciliar, type ErrorCaptura, type Observacion, type Obligacion } from '@/data/municipal'
import { etiquetaCampo } from './PanelRevision'
import { formatCurrency } from '@/utils/format'

const PROPUESTO = 'Propuesto · por validar'

/** Campo de monto (MXN) con la anatomía de TextField del design system. */
function Monto({
  etiqueta,
  valor,
  onCambio,
  error,
  ayuda,
  requerido,
  deshabilitado,
}: {
  etiqueta: string
  valor: number | null
  onCambio: (v: number | null) => void
  error?: string
  ayuda?: string
  requerido?: boolean
  deshabilitado?: boolean
}) {
  return (
    <TextField
      label={etiqueta}
      type="number"
      inputMode="decimal"
      min={0}
      step="0.01"
      prefixText="$"
      suffixText="MXN"
      fullWidth
      required={requerido}
      value={valor ?? ''}
      disabled={deshabilitado}
      errorText={error}
      supportingText={ayuda ?? (requerido ? undefined : 'Opcional')}
      onChange={(e) => onCambio(e.target.value === '' ? null : Number(e.target.value))}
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
    <fieldset className="m-0 flex flex-col gap-4 rounded-tile border-0 bg-tile p-6 max-sm:p-4" disabled={soloLectura}>
      <legend className="float-left w-full p-0">
        <Text variant="title-medium" as="span">
          Obligación {numero}
        </Text>
        {o.acreedor && (
          <Text variant="body-medium" color="on-surface-variant" as="span">
            {' '}
            · {o.acreedor}
          </Text>
        )}
      </legend>
      {observaciones.length > 0 && (
        <Alert tone="warning" title="Observaciones de SAFIN">
          <ul className="list-disc space-y-1 pl-4">
            {observaciones.map((x) => (
              <li key={x.id}>
                <strong>{etiquetaCampo(x.campo)}:</strong> {x.texto}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 [&>*]:min-w-0">
        <TextField label="Acreedor" required fullWidth value={o.acreedor} onChange={(e) => set('acreedor', e.target.value)} errorText={err('acreedor')} />
        <TextField label="Identificador o número de contrato" fullWidth value={o.identificador} onChange={(e) => set('identificador', e.target.value)} supportingText={PROPUESTO} />
        <TextField label="Clave de inscripción RPU" fullWidth value={o.claveRpu} onChange={(e) => set('claveRpu', e.target.value)} supportingText={`Si existe · ${PROPUESTO}`} />
        <Monto etiqueta="Saldo inicial del mes" requerido valor={o.saldoInicial} onCambio={(v) => set('saldoInicial', v)} error={err('saldoInicial')} />
        <Monto etiqueta="Disposiciones del mes" valor={o.disposiciones} onCambio={(v) => set('disposiciones', v)} error={err('disposiciones')} ayuda={PROPUESTO} deshabilitado={sinMovimientos} />
        <Monto etiqueta="Amortizaciones del mes" valor={o.amortizaciones} onCambio={(v) => set('amortizaciones', v)} error={err('amortizaciones')} ayuda={PROPUESTO} deshabilitado={sinMovimientos} />
        <Monto etiqueta="Intereses del mes" valor={o.intereses} onCambio={(v) => set('intereses', v)} error={err('intereses')} ayuda={PROPUESTO} deshabilitado={sinMovimientos} />
        <Monto etiqueta="Comisiones y otros cargos" valor={o.comisiones} onCambio={(v) => set('comisiones', v)} error={err('comisiones')} ayuda={PROPUESTO} deshabilitado={sinMovimientos} />
        <Monto etiqueta="Saldo final del mes" requerido valor={o.saldoFinal} onCambio={(v) => set('saldoFinal', v)} error={err('saldoFinal')} />
        <TextField
          label="Fecha del último movimiento"
          type="date"
          fullWidth
          value={o.fechaMovimiento}
          onChange={(e) => set('fechaMovimiento', e.target.value)}
          errorText={err('fechaMovimiento')}
          supportingText={PROPUESTO}
        />
        <div className="flex flex-col gap-1 sm:col-span-2">
          <label htmlFor={`evidencia-${o.id}`} className="text-sm font-medium text-on-surface-variant">
            Evidencia (estado de cuenta, oficio)
          </label>
          <input
            id={`evidencia-${o.id}`}
            type="file"
            multiple
            onChange={(e) => {
              set('evidencias', [...o.evidencias, ...Array.from(e.target.files ?? []).map((f) => f.name)])
              e.target.value = ''
            }}
            className="text-sm text-on-surface-variant file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border file:border-solid file:border-outline file:bg-transparent file:px-4 file:text-sm file:font-medium file:text-primary"
          />
          <Text variant="body-small" color="on-surface-variant">
            El prototipo solo registra el nombre del archivo; no lo sube.
          </Text>
          {o.evidencias.length > 0 && (
            <ul className="space-y-0.5 text-[13px] text-on-surface">
              {o.evidencias.map((n, i) => (
                <li key={`${n}-${i}`} className="flex items-center gap-2">
                  <Icon name="attach_file" size={18} className="text-on-surface-variant" />
                  {n}
                  {!soloLectura && <IconButton icon="close" size="small" label={`Quitar ${n}`} onClick={() => set('evidencias', o.evidencias.filter((_, j) => j !== i))} />}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {err('movimientos') && <Alert tone="error">{err('movimientos')}</Alert>}

      <Alert tone={c.requiereExplicacion ? 'warning' : 'info'} title="Control orientativo de saldo">
        {c.esperado === null ? (
          <p>Captura saldo inicial y saldo final para ver el control.</p>
        ) : (
          <p className="tabular-nums">
            Saldo final esperado = saldo inicial + disposiciones − amortizaciones = {formatCurrency(c.esperado)}. Capturado:{' '}
            {formatCurrency(o.saldoFinal ?? 0)}. Diferencia: {formatCurrency(c.diferencia ?? 0)}
            {c.requiereExplicacion ? '.' : ' · cuadra (tolerancia $1).'}
          </p>
        )}
        <p className="mt-1 text-xs">Intereses y comisiones son costos del mes: no cambian el saldo. El control no bloquea el envío.</p>
      </Alert>
      {c.requiereExplicacion && (
        <TextField
          multiline
          rows={2}
          fullWidth
          label="Explica la diferencia (reestructura, ajuste, error de origen…)"
          value={o.explicacionDiferencia}
          onChange={(e) => set('explicacionDiferencia', e.target.value)}
          errorText={err('explicacionDiferencia')}
        />
      )}

      {!soloLectura && (
        <div className="flex justify-end">
          <Button variant="text" color="error" size="small" icon="delete" onClick={onEliminar}>
            Eliminar obligación
          </Button>
        </div>
      )}
    </fieldset>
  )
}
