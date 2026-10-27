import { useEffect, useState } from 'react'
import { BentoGrid, Button, Card, Checkbox, Icon, Text, Tile } from '@ds/index'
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
    <div className="flex flex-wrap gap-4">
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
      <BentoGrid>
        <Tile title="Acceso del Enlace municipal" icon="login" subtitle="Sin autenticación hasta la iteración D: el municipio se elige aquí.">
          {selectores}
        </Tile>
      </BentoGrid>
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
    <div className="flex flex-col gap-6">
      <BentoGrid>
      <Tile as="section" aria-label="Municipio y periodo de consulta">
        {selectores}
        <p className="text-xs text-on-surface-variant" aria-live="polite">
          {enviado
            ? `${etiquetaEstado(c.estado)} · último envío (simulado) el ${new Date(c.enviado!).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })} · versión ${c.versiones.length}`
            : !api.almacenDisponible
              ? 'Este navegador no permite guardar: los cambios se perderán al recargar.'
              : c.actualizado
                ? `Borrador guardado en este navegador · ${new Date(c.actualizado).toLocaleTimeString('es-MX', { timeStyle: 'short' })}. Puedes cerrar y retomarlo después en este mismo navegador.`
                : 'Al capturar, el borrador se guarda solo en este navegador (no es un servidor).'}
        </p>
      </Tile>
      </BentoGrid>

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

      <nav aria-label="Pasos">
        <ol className="flex flex-wrap gap-2">
          {PASOS.map((p, i) => {
            const omitido = i === 2 && c.declaracion === 'sin-deuda'
            const actual = pasoVisible === i
            return (
              <li key={p}>
                <button
                  type="button"
                  disabled={omitido}
                  aria-current={actual ? 'step' : undefined}
                  onClick={() => setPaso(i)}
                  className={`ds-state-layer flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm font-medium disabled:cursor-default ${
                    actual
                      ? 'border-transparent bg-primary-container text-on-primary-container'
                      : omitido
                        ? 'border-outline-variant text-on-surface-variant'
                        : 'border-outline text-on-surface'
                  }`}
                >
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${actual ? 'bg-primary text-on-primary' : 'ring-1 ring-inset ring-current'}`}>
                    {i + 1}
                  </span>
                  {p}
                  {omitido && ' (no aplica)'}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      {pasoVisible === 0 && (
        <BentoGrid>
        <Tile title="1. Confirma municipio y periodo" icon="task_alt">
          <Checkbox
            disabled={enviado}
            checked={c.confirmado}
            onChange={(e) => actualizar((x) => ({ ...x, confirmado: e.target.checked }))}
            label={
              <>
                Confirmo que reporto por el municipio de <strong>{municipioActivo}</strong> el periodo <strong>{etiquetaMes}</strong>.
              </>
            }
          />
          <Siguiente onClick={() => setPaso(1)} />
        </Tile>
        </BentoGrid>
      )}

      {pasoVisible === 1 && (
        <BentoGrid>
        <Tile title="2. Declaración del mes" icon="fact_check">
          <div role="radiogroup" aria-label="Declaración" className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {DECLARACIONES.map((d) => (
              <Card
                key={d.id}
                as="button"
                interactive
                variant={c.declaracion === d.id ? 'filled' : 'outlined'}
                role="radio"
                aria-checked={c.declaracion === d.id}
                {...({ disabled: enviado } as object)}
                onClick={() =>
                  actualizar((x) => ({
                    ...x,
                    declaracion: d.id,
                    obligaciones: d.id !== 'sin-deuda' && x.obligaciones.length === 0 ? [nuevaObligacion(crypto.randomUUID())] : x.obligaciones,
                  }))
                }
                className={`text-left ${c.declaracion === d.id ? '!bg-primary-container !text-on-primary-container' : ''}`}
              >
                <span className="flex items-center gap-2">
                  <Icon name={c.declaracion === d.id ? 'radio_button_checked' : 'radio_button_unchecked'} size={20} />
                  <Text variant="title-small" as="span">
                    {d.titulo}
                  </Text>
                </span>
                <Text variant="body-small" as="span" className="mt-1 block opacity-90">
                  {d.detalle}
                </Text>
              </Card>
            ))}
          </div>
          {c.declaracion === 'sin-deuda' && c.obligaciones.length > 0 && (
            <div>
              <InlineNotice tone="warning">
                Hay {c.obligaciones.length} obligación(es) capturada(s). Con "sin deuda" no se envían.{' '}
                <Button variant="text" size="small" color="error" icon="delete" onClick={() => actualizar((x) => ({ ...x, obligaciones: [] }))}>
                  Eliminarlas
                </Button>
              </InlineNotice>
            </div>
          )}
          <Siguiente onClick={() => setPaso(c.declaracion === 'sin-deuda' ? 3 : 2)} />
        </Tile>
        </BentoGrid>
      )}

      {pasoVisible === 2 && (
        <div className="flex flex-col gap-4">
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
            <div>
              <Button variant="outlined" icon="add" onClick={() => actualizar((x) => ({ ...x, obligaciones: [...x.obligaciones, nuevaObligacion(crypto.randomUUID())] }))}>
                Agregar obligación
              </Button>
            </div>
          )}
          <div className="flex justify-end">
            <Siguiente onClick={() => setPaso(3)} />
          </div>
        </div>
      )}

      {pasoVisible === 3 && (
        <BentoGrid>
        <Tile title="4. Revisión y envío" icon="send" subtitle={`${municipioActivo} · ${etiquetaMes}`}>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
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
            <p className="text-[13px] text-on-surface-variant">{resumen.conDiferencia} obligación(es) con diferencia en el control orientativo (explicada para poder enviar).</p>
          )}
          {errores.length > 0 ? (
            <div>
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
            !enviado && <p className="text-[13px] text-on-surface-variant">Todo listo. El envío es simulado: no se transmite a ningún servidor.</p>
          )}
          {!enviado && (
            <div className="flex justify-end">
              <Button icon="send" disabled={errores.length > 0} onClick={() => setErrorEnvio(api.enviarCaptura(mesActivo, municipioActivo))}>
                {observada ? 'Reenviar corrección (simulado)' : 'Enviar a SAFIN (simulado)'}
              </Button>
            </div>
          )}
          {errorEnvio && <InlineNotice tone="error">{errorEnvio}</InlineNotice>}
        </Tile>
        </BentoGrid>
      )}
    </div>
  )
}

function Siguiente({ onClick }: { onClick: () => void }) {
  return (
    <div className="flex justify-end">
      <Button variant="tonal" trailingIcon="arrow_forward" onClick={onClick}>
        Siguiente
      </Button>
    </div>
  )
}

function Dato({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-on-surface-variant">{k}</dt>
      <dd className="text-[15px] font-medium tabular-nums text-on-surface">{v}</dd>
    </div>
  )
}
