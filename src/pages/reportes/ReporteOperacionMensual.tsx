import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Checkbox, Tag, Text } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { Expandible } from '@/components/ui/Expandible'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { DocumentoImprimible } from '@/components/reportes/DocumentoImprimible'
import { AccionesReporte } from '@/components/reportes/AccionesReporte'
import { creditoPorId } from '@/data'
import { casosDocumentalesDe } from '@/data/operacion/calculo/documental'
import { repositorioLocal } from '@/data/operacion/historial/repositorio'
import { ETIQUETA_CORRESPONDENCIA, ETIQUETA_NIVEL, MATRIZ_CONCILIACION } from '@/data/reportes/operacion/conciliacion'
import {
  ETIQUETA_ELEGIBILIDAD,
  construirReporteOperacion,
  metadatosReporte,
  sujetosDisponibles,
  type FilaReporteOperacion,
  type ModeloReporteOperacion,
  type Naturaleza,
  type Subtotal,
} from '@/data/reportes/operacion/modelo'
import { MESES, etiquetaMesOperativo, hrefOperacionMensual, parseMesOperativo } from '@/navegacion/operacionMensual'
import { construirLibroOperacionMensual } from '@/utils/excel'
import { formatearDiferencia, formatearImporte } from '@/utils/insumos'
import { notificarPrueba } from '@/pruebas/espacio'

const th = 'py-2 pr-3 text-left text-[11px] font-medium text-on-surface-variant'
const td = 'py-2 pr-3 tabular-nums align-top'
const monto = (v: string | null) => (v === null ? 'No disponible' : formatearImporte(v))
const dif = (v: string | null) => (v === null ? 'No disponible' : formatearDiferencia(v))
const lista = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])

/**
 * Enlace al crédito del prototipo (solo naturaleza operación). Las versiones documentales NO enlazan al
 * crédito de demostración: su correspondencia no está confirmada (IT06, IT05-AUD-04); se consultan en línea.
 */
function hrefCredito(m: ModeloReporteOperacion, f: FilaReporteOperacion): string | null {
  if (m.naturaleza !== 'operacion' || !creditoPorId(m.sujeto.id)) return null
  const href = hrefOperacionMensual(m.sujeto.id, { mes: m.periodo.operativo, disposicion: f.disposicionId })
  return f.versionId ? `${href}&version=${encodeURIComponent(f.versionId)}` : href
}

/** Detalle de solo lectura de la versión documental usada, dentro del reporte. */
function VersionDocumental({ f }: { f: FilaReporteOperacion }) {
  if (!f.versionId) return <span className="text-[11px] text-on-surface-variant">Sin versión documental guardada.</span>
  return (
    <details className="text-[11px]">
      <summary className="cursor-pointer font-medium text-primary">Ver versión documental</summary>
      <dl className="mt-1 flex max-w-[22rem] flex-col gap-1 text-on-surface-variant">
        <div><dt className="inline font-medium">Versión: </dt><dd className="inline break-all">v{f.numeroVersion} · {f.versionId}</dd></div>
        <div><dt className="inline font-medium">Regla: </dt><dd className="inline">{f.regla ? `${f.regla.id} v${f.regla.version}` : '—'}</dd></div>
        <div><dt className="inline font-medium">Huella del cálculo: </dt><dd className="inline break-all font-mono">{f.huellaCalculo}</dd></div>
        <div><dt className="inline font-medium">Huella del comparativo: </dt><dd className="inline break-all font-mono">{f.huellaComparativo}</dd></div>
        <div><dt className="inline font-medium">Observaciones: </dt><dd className="inline">{f.observaciones}</dd></div>
        <div><dt className="font-medium">Evidencia:</dt><dd><ul className="list-disc pl-4">{f.evidencia.map((e) => <li key={e}>{e}</li>)}</ul></dd></div>
      </dl>
      <p className="mt-1">Referencia documental de prueba. No se enlaza al crédito de demostración: la correspondencia no está confirmada.</p>
    </details>
  )
}

function Cifra({ etiqueta, s, formato = monto }: { etiqueta: string; s: Subtotal; formato?: (v: string | null) => string }) {
  return (
    <div className="min-w-0 rounded-nested bg-surface-container-high px-3 py-2">
      <dt className="text-[11px] text-on-surface-variant">{etiqueta}</dt>
      <dd className="text-base font-semibold tabular-nums">{formato(s.suma)}</dd>
      <dd className="text-[11px] text-on-surface-variant">
        {s.filas} de {s.de} disposición(es)
      </dd>
    </div>
  )
}

/** Contenido del reporte: el mismo para pantalla y PDF (impresión). */
function ContenidoReporte({ m, onElegir }: { m: ModeloReporteOperacion; onElegir: (casoId: string, versionId: string | null) => void }) {
  const c = m.consolidado
  const k = m.cobertura
  return (
    <>
      <section aria-labelledby="rep-cobertura" className="no-cortar flex flex-col gap-2">
        <h2 id="rep-cobertura" className="text-sm font-semibold">Cobertura del reporte</h2>
        <dl className="grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Disposiciones identificadas', String(k.casosIdentificados)],
            ['Calculadas', String(k.casosCalculados)],
            ['Comparaciones disponibles', String(k.casosComparables)],
            ['Pendientes', String(k.casosPendientes)],
            ['Historial inconsistente', String(k.casosConHistorialIncompleto)],
            ['Cobertura', k.porcentajeCobertura ?? 'Indeterminada'],
          ].map(([a, b]) => (
            <div key={a} className="rounded-nested bg-surface-container-high px-3 py-2">
              <dt className="text-[11px] text-on-surface-variant">{a}</dt>
              <dd className="font-semibold tabular-nums">{b}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[11px] text-on-surface-variant">
          Universo: {k.universo.fuente}. {k.universo.confirmado ? 'Universo confirmado en el archivo.' : 'Universo total pendiente de confirmar.'} {k.observaciones.join(' ')}
        </p>
      </section>

      <section aria-labelledby="rep-consolidado" className="no-cortar flex flex-col gap-2">
        <h2 id="rep-consolidado" className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          Consolidado
          {c && <Tag label={c.alcance === 'completo' ? 'Cobertura completa en universo conocido' : c.alcance === 'indeterminado' ? 'Cobertura indeterminada' : c.alcance === 'parcial' ? 'Consolidado parcial' : 'Sin datos'} tone={c.alcance === 'completo' ? 'info' : 'warning'} />}
        </h2>
        {c ? (
          <>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="Intereses">
              <Cifra etiqueta="Intereses Estado · todas las calculadas" s={c.interesesEstado} />
              <Cifra etiqueta="Intereses Estado · disposiciones comparables" s={c.interesesEstadoComparables} />
              <Cifra etiqueta="Intereses Banco · disposiciones comparables" s={c.interesesBanco} />
              <Cifra etiqueta="Diferencia Estado − Banco · disposiciones comparables" s={c.diferencia} formato={dif} />
            </dl>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="Capital">
              <Cifra etiqueta="Capital solicitado por el banco (sin validación independiente)" s={c.capitalBanco} />
            </dl>
            <ul className="list-disc pl-5 text-[11px] text-on-surface-variant">
              {c.criterio.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="text-[11px] text-on-surface-variant">
              Una diferencia es aritmética: no confirma un error del banco, ni concilia el capital, ni autoriza el pago, ni equivale a un registro contable.
            </p>
          </>
        ) : (
          <p className="text-[13px]">Consolidado no disponible: {m.exportabilidad.motivos.join(' ')} Solo se muestra el diagnóstico por disposición.</p>
        )}
      </section>

      <section aria-labelledby="rep-detalle" className="flex flex-col gap-2">
        <h2 id="rep-detalle" className="text-sm font-semibold">Detalle por disposición</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] border-collapse text-[12px]">
            <caption className="ds-visually-hidden">Detalle por disposición del reporte técnico</caption>
            <thead>
              <tr className="border-b border-divider-tabla">
                <th scope="col" className={th}>Disposición</th>
                <th scope="col" className={th}>Versión</th>
                <th scope="col" className={th}>Elegibilidad</th>
                <th scope="col" className={`${th} text-right`}>Intereses Estado</th>
                <th scope="col" className={`${th} text-right`}>Intereses banco</th>
                <th scope="col" className={`${th} text-right`}>Diferencia</th>
                <th scope="col" className={`${th} text-right`}>Capital banco</th>
                <th scope="col" className={th}>Fuente</th>
                <th scope="col" className={`${th} ds-no-print`} data-no-imprimir>Acción</th>
              </tr>
            </thead>
            <tbody>
              {m.filas.map((f) => {
                const href = hrefCredito(m, f)
                return (
                  <tr key={f.id} className="border-b border-divider-tabla">
                    <th scope="row" className={`${td} text-left font-medium`}>{f.etiquetaDisposicion}</th>
                    <td className={td}>
                      {f.numeroVersion === null ? '—' : `v${f.numeroVersion}`}
                      {f.seleccionManual && <span className="block text-[11px] text-on-surface-variant">elegida; no es la última</span>}
                      {f.fechaGuardadoLocal && <span className="block text-[11px] text-on-surface-variant">{new Date(f.fechaGuardadoLocal).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}</span>}
                    </td>
                    <td className={td}>
                      {ETIQUETA_ELEGIBILIDAD[f.estadoElegibilidad]}
                      {[...f.bloqueos, ...f.advertencias].map((t) => (
                        <span key={t} className="block text-[11px] text-on-surface-variant">{t}</span>
                      ))}
                    </td>
                    <td className={`${td} text-right`}>{monto(f.importeEstado)}</td>
                    <td className={`${td} text-right`}>{monto(f.importeBanco)}</td>
                    <td className={`${td} text-right font-semibold`}>{dif(f.diferencia)}</td>
                    <td className={`${td} text-right`}>{monto(f.capitalBanco)}</td>
                    <td className={`${td} max-w-[16rem] break-words text-[11px] text-on-surface-variant`}>
                      {f.fuenteEstado ?? '—'}
                      {f.fuenteBanco && <span className="block">Banco: {f.fuenteBanco}</span>}
                    </td>
                    <td className={`${td} ds-no-print`} data-no-imprimir>
                      <div className="flex flex-col items-start gap-1">
                        {m.naturaleza === 'documental' ? (
                          <VersionDocumental f={f} />
                        ) : (
                          href && (
                            <Button variant="text" size="small" href={href} aria-label={`Abrir crédito del prototipo para ${f.etiquetaDisposicion}`}>
                              Abrir crédito del prototipo
                            </Button>
                          )
                        )}
                        {f.versionesVerificables.length > 1 && f.estadoElegibilidad !== 'bloqueado-integridad' && (
                          <Select
                            label="Versión usada"
                            value={f.versionId ?? ''}
                            onChange={(e) => onElegir(f.id, e.target.value === f.versionesVerificables.at(-1)!.id ? null : e.target.value)}
                          >
                            {f.versionesVerificables.map((v, i, a) => (
                              <option key={v.id} value={v.id}>
                                v{v.numero}
                                {i === a.length - 1 ? ' (última)' : ''}
                              </option>
                            ))}
                          </Select>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="rep-pendientes" className="no-cortar flex flex-col gap-1">
        <h2 id="rep-pendientes" className="text-sm font-semibold">Pendientes</h2>
        <ul className="list-disc pl-5 text-[12px]">
          {m.pendientes.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="rep-conciliacion" className="flex flex-col gap-2">
        <h2 id="rep-conciliacion" className="text-sm font-semibold">Conciliación institucional</h2>
        <dl className="grid grid-cols-1 gap-2 text-[12px] sm:grid-cols-3">
          {[
            ['Maestro mensual', m.conciliacionInstitucional.maestro],
            ['Contabilidad', m.conciliacionInstitucional.contabilidad],
            ['Validación SAFIN', m.conciliacionInstitucional.validacionSafin],
          ].map(([a, b]) => (
            <div key={a}>
              <dt className="text-[11px] font-medium text-on-surface-variant">{a}</dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
        <Expandible etiquetaAbrir="Ver matriz de correspondencia" etiquetaCerrar="Ocultar matriz de correspondencia">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] border-collapse text-[11px]">
              <caption className="ds-visually-hidden">Matriz de correspondencia con fuentes institucionales</caption>
              <thead>
                <tr className="border-b border-divider-tabla">
                  {['Concepto', 'Fuente documental', 'Maestro mensual', 'Contabilidad', 'Formato 01', 'Formato 02', 'Estado', 'Limitación'].map((h) => (
                    <th key={h} scope="col" className={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {MATRIZ_CONCILIACION.map((x) => (
                  <tr key={x.concepto} className="border-b border-divider-tabla align-top">
                    <th scope="row" className={`${td} text-left font-medium`}>{x.concepto}</th>
                    <td className={td}>{x.fuenteDocumental}</td>
                    <td className={td}>{x.maestro}</td>
                    <td className={td}>{x.contable}</td>
                    <td className={td}>{x.formato01}</td>
                    <td className={td}>{x.formato02}</td>
                    <td className={td}>
                      {ETIQUETA_CORRESPONDENCIA[x.estado]}
                      <span className="block text-on-surface-variant">{ETIQUETA_NIVEL[x.nivel]}</span>
                    </td>
                    <td className={`${td} text-on-surface-variant`}>{x.limitacion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Expandible>
      </section>
    </>
  )
}

/**
 * Reporte técnico de operación mensual (IT05). Consume el historial técnico vía el repositorio de IT04 (solo
 * lectura) y un único modelo para pantalla, PDF y Excel. No es un formato oficial ni está validado por SAFIN.
 */
export default function ReporteOperacionMensual() {
  const [params, setParams] = useSearchParams()
  const naturaleza: Naturaleza = params.get('naturaleza') === 'operacion' ? 'operacion' : 'documental'
  const sujetos = sujetosDisponibles(naturaleza)
  const sujetoId = sujetos.some((s) => s.id === params.get('sujeto')) ? params.get('sujeto')! : null
  const repo = repositorioLocal()
  const estado = repo.estado()
  const meses = useMemo(() => {
    if (!sujetoId) return []
    const deVersiones = estado.versiones
      .filter((v) => (naturaleza === 'documental' ? v.contexto.identidadDocumentalId === sujetoId : v.contexto.naturaleza === 'operacion' && v.contexto.creditoId === sujetoId))
      .map((v) => v.contexto.periodoOperativo)
    const documentales = naturaleza === 'documental' ? casosDocumentalesDe(sujetoId, '2026-06').map((c) => c.periodoOperativo) : []
    return [...new Set([...deVersiones, ...documentales])].sort().reverse()
  }, [estado.versiones, naturaleza, sujetoId])
  // Cualquier mes válido se puede consultar, tenga o no versiones (IT06, IT05-AUD-02).
  const mes = parseMesOperativo(params.get('mes'))
  const disposiciones = lista(params.get('disp'))
  const usar = lista(params.get('usar'))

  const modelo = useMemo(() => {
    if (!sujetoId || !mes) return null
    const versionesElegidas = Object.fromEntries(
      usar.map((id) => [id.split('#v')[0], id]).filter(([caso]) => caso),
    )
    return construirReporteOperacion(repo, { naturaleza, sujetoId, periodo: mes, disposiciones, versionesElegidas }, new Date())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naturaleza, sujetoId, mes, params.get('disp'), params.get('usar')])

  // Modo de pruebas: reporte efectivamente construido con su cobertura (no basta con abrir la pantalla).
  useEffect(() => {
    if (!modelo) return
    const k = modelo.cobertura
    notificarPrueba('reporte-tecnico-consultado', {
      naturaleza,
      sujeto: sujetoId,
      mes,
      disposicionesUniverso: k.universo.disposiciones.length,
      casosCalculados: k.casosCalculados,
      casosComparables: k.casosComparables,
      coberturaDeterminable: k.coberturaDeterminable,
      cobertura: k.porcentajeCobertura,
    })
  }, [modelo, naturaleza, sujetoId, mes])

  function cambiar(c: Record<string, string | null>) {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(c)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      return next
    })
  }

  const universoDisp = modelo?.cobertura.universo.disposiciones ?? []
  const meta = modelo ? metadatosReporte(modelo) : null

  return (
    <div className="flex flex-col gap-6">
      <div className="ds-no-print flex flex-col gap-1" data-no-imprimir>
        <div className="flex flex-wrap gap-2">
          <Tag label="Borrador técnico · No oficial" icon="edit_note" tone="warning" />
          <Tag label="Reporte del prototipo · sin formato oficial" icon="dashboard_customize" tone="neutral" />
        </div>
        <Text variant="body-small" color="on-surface-variant">
          Usa las versiones técnicas guardadas en Operación mensual. Información técnica local del prototipo; no validada por SAFIN y sin integración contable.
        </Text>
      </div>

      <section aria-label="Filtros del reporte" className="ds-no-print flex flex-wrap items-end gap-3" data-no-imprimir>
        <Select label="Naturaleza" value={naturaleza} onChange={(e) => cambiar({ naturaleza: e.target.value, sujeto: null, mes: null, disp: null, usar: null })}>
          <option value="documental">Referencia documental</option>
          <option value="operacion">Operación del prototipo (demostración)</option>
        </Select>
        <Select label={naturaleza === 'documental' ? 'Financiamiento documental' : 'Crédito del prototipo'} value={sujetoId ?? ''} onChange={(e) => cambiar({ sujeto: e.target.value, mes: null, disp: null, usar: null })}>
          <option value="" disabled>
            Selecciona
          </option>
          {sujetos.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </Select>
        <PeriodoReporte key={mes ?? 'sin-mes'} mes={mes} deshabilitado={!sujetoId} onCambiar={(m) => cambiar({ mes: m, disp: null, usar: null })} />
      </section>
      {sujetoId && (
        <div className="ds-no-print flex flex-wrap items-center gap-2 text-[13px]" data-no-imprimir>
          <span className="text-on-surface-variant">{meses.length ? 'Meses con versiones técnicas:' : 'Sin versiones técnicas guardadas para este sujeto.'}</span>
          {meses.map((x) => (
            <Button key={x} variant="text" size="small" onClick={() => cambiar({ mes: x, disp: null, usar: null })} aria-pressed={x === mes}>
              {etiquetaMesOperativo(x)}
            </Button>
          ))}
        </div>
      )}

      {modelo && universoDisp.length > 1 && (
        <fieldset className="ds-no-print flex flex-wrap items-center gap-4" data-no-imprimir>
          <legend className="mb-1 text-[13px] font-medium text-on-surface-variant">Disposiciones</legend>
          {universoDisp.map((d) => {
            const marcada = disposiciones.length === 0 || disposiciones.includes(d)
            return (
              <Checkbox
                key={d}
                label={modelo.filas.find((f) => f.disposicionId === d)?.etiquetaDisposicion ?? d}
                checked={marcada}
                onChange={() => {
                  const actual = disposiciones.length ? disposiciones : universoDisp
                  const siguiente = marcada ? actual.filter((x) => x !== d) : [...actual, d]
                  cambiar({ disp: siguiente.length === universoDisp.length || siguiente.length === 0 ? null : siguiente.join(',') })
                }}
              />
            )
          })}
        </fieldset>
      )}

      {!sujetoId ? (
        <EmptyState title="Selecciona un financiamiento o crédito" description="Elige la naturaleza y el sujeto del reporte." icon="fact_check" />
      ) : !mes ? (
        <EmptyState
          title="Selecciona el periodo operativo"
          description={
            meses.length
              ? 'Elige mes y año, o uno de los meses con versiones técnicas.'
              : naturaleza === 'operacion'
                ? 'Sin registros disponibles: este crédito no tiene versiones técnicas porque su cálculo está bloqueado en Operación mensual. Puedes consultar un mes para ver sus pendientes.'
                : 'Sin registros disponibles: no hay versiones técnicas guardadas. Puedes consultar un mes para ver su cobertura y pendientes.'
          }
          icon="calendar_month"
        />
      ) : !modelo || !meta ? (
        <EmptyState title="No se pudo construir el reporte" description="Revisa la selección." />
      ) : (
        <>
          <div className="ds-no-print flex flex-col gap-3" data-no-imprimir>
          {modelo.historial.problemas > 0 && (
            <InlineNotice tone="warning" title="Historial con registros no verificables">
              {modelo.historial.problemas} registro(s) del historial local no se pudieron verificar y no se usan. La cobertura puede ser incompleta; no se repara ni se infiere nada.
            </InlineNotice>
          )}
          <InlineNotice
            tone={modelo.exportabilidad.nivel === 'restringida' ? 'error' : modelo.exportabilidad.nivel === 'parcial' ? 'warning' : 'info'}
            title={modelo.exportabilidad.nivel === 'restringida' ? 'Exportación restringida' : modelo.exportabilidad.nivel === 'parcial' ? 'Exportación técnica parcial' : 'Exportación técnica completa'}
          >
            {modelo.exportabilidad.motivos.join(' ')} Siempre sale como BORRADOR / NO OFICIAL.
          </InlineNotice>
          </div>
          <AccionesReporte
            nombreArchivo={`reporte-operacion-mensual-${modelo.sujeto.id}-${modelo.periodo.operativo}`}
            construirExcel={() => construirLibroOperacionMensual(meta, modelo, MATRIZ_CONCILIACION)}
            deshabilitado={modelo.exportabilidad.nivel === 'restringida'}
          />
          <DocumentoImprimible meta={meta} orientacion="horizontal">
            <ContenidoReporte m={modelo} onElegir={(casoId, versionId) => cambiar({ usar: [...usar.filter((u) => !u.startsWith(`${casoId}#v`)), ...(versionId ? [versionId] : [])].join(',') || null })} />
          </DocumentoImprimible>
        </>
      )}
    </div>
  )
}

/** Mes y año del reporte. Cualquier mes válido; solo se aplica con ambos elegidos. No crea versiones ni infiere datos. */
function PeriodoReporte({ mes, deshabilitado, onCambiar }: { mes: string | null; deshabilitado: boolean; onCambiar: (mes: string) => void }) {
  const [anio, setAnio] = useState(mes?.slice(0, 4) ?? '')
  const [m, setM] = useState(mes ? String(Number(mes.slice(5, 7))) : '')
  const aplicar = (a: string, x: string) => a && x && onCambiar(`${a}-${x.padStart(2, '0')}`)
  return (
    <>
      <Select label="Mes" value={m} disabled={deshabilitado} onChange={(e) => (setM(e.target.value), aplicar(anio, e.target.value))}>
        <option value="" disabled>
          Mes
        </option>
        {MESES.map((x, i) => (
          <option key={x} value={i + 1}>
            {x}
          </option>
        ))}
      </Select>
      <Select label="Año" value={anio} disabled={deshabilitado} onChange={(e) => (setAnio(e.target.value), aplicar(e.target.value, m))}>
        <option value="" disabled>
          Año
        </option>
        {ANIOS.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </Select>
    </>
  )
}

/** Ventana de consulta (no implica que existan obligaciones en esos años). */
const ANIOS = Array.from({ length: 2035 - 2014 + 1 }, (_, i) => String(2035 - i))

