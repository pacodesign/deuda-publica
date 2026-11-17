import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Button, Tag, Text, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { DocumentoImprimible } from '@/components/reportes/DocumentoImprimible'
import { mesDePeriodo } from '@/data/operacion/calculo/amortizacion'
import { construirReporteDemo, ETIQUETA_ELEGIBILIDAD, ETIQUETA_ESTADO_REPORTE, ETIQUETA_EXCEPCION, rangoPorOmision } from '@/data/simulacion/reporte'
import { nombreMes, ultimaVersion } from '@/data/simulacion/operacion'
import { LEYENDA_SIMULACION } from '@/data/simulacion/tipos'
import { construirLibroSimulacion, descargarLibro, type MetadatosReporte } from '@/utils/excel'
import { desplazable, AvisoAlmacen, MarcaDemo, diferencia, fechaCorta, hrefExpedienteDemo, hrefOperacionDemo, monto, td, th, useSimulacion } from './comun'
import { notificarPrueba } from '@/pruebas/espacio'

const generadoHoy = () => new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' })

/**
 * Reporte de simulación DEMO (IT07): reporte mensual por disposición, consolidado de periodos y resumen de
 * excepciones. Pantalla, PDF y Excel salen del mismo modelo (construirReporteDemo); nada se recalcula aquí.
 */
export default function ReporteDemo() {
  const { demoId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { estado, historial } = useSimulacion()
  const [aviso, setAviso] = useState<string | null>(null)
  const credito = estado.creditos.find((c) => c.id === demoId)
  const version = ultimaVersion(estado, demoId)
  const meses = useMemo(() => [...new Set((version?.configuracion.disposiciones ?? []).flatMap((d) => (d.periodos ?? []).map(mesDePeriodo)))].sort(), [version])
  const omision = credito ? rangoPorOmision(estado, historial, credito.id) : null
  const desde = meses.includes(params.get('desde') ?? '') ? params.get('desde')! : omision?.desde
  const hasta = meses.includes(params.get('hasta') ?? '') ? params.get('hasta')! : omision?.hasta
  const m = useMemo(() => (credito && desde && hasta && desde <= hasta ? construirReporteDemo(estado, historial, credito.id, desde, hasta) : null), [estado, historial, credito, desde, hasta])

  // Modo de pruebas: consolidado DEMO construido, con su estado y excepciones (la interpretación va en Typeform).
  useEffect(() => {
    if (!m) return
    notificarPrueba('reporte-demo-consultado', {
      creditoId: m.credito.id,
      desde: desde ?? null,
      hasta: hasta ?? null,
      estado: m.estado,
      excepciones: m.excepciones.length,
      desactualizadas: m.excepciones.filter((e) => e.tipo === 'historial-desactualizado' || e.tipo === 'proyeccion-desactualizada').length,
    })
  }, [m, desde, hasta])

  if (!credito)
    return <EmptyState title="Crédito DEMO no encontrado" description="No existe un crédito DEMO con ese identificador en este navegador." />
  if (!version || !desde || !hasta)
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState title="Sin contrato DEMO" description="Configura y confirma el contrato DEMO con su calendario para consultar el consolidado." />
        <Button variant="outlined" icon="tune" href={hrefExpedienteDemo(credito.id, 'condiciones')}>Configurar condiciones</Button>
      </div>
    )

  const cambiar = (k: 'desde' | 'hasta', v: string) => setParams((prev) => {
    const n = new URLSearchParams(prev)
    n.set(k, v)
    return n
  })
  const meta: MetadatosReporte = {
    titulo: `${LEYENDA_SIMULACION} · ${m ? `${ETIQUETA_ESTADO_REPORTE[m.estado]} · ` : ''}Consolidado de periodos ${credito.id}`,
    periodo: `${nombreMes(desde)} a ${nombreMes(hasta)}`,
    corte: `No aplica (simulación) · contrato DEMO v${version.version}`,
    generado: generadoHoy(),
    fuente: 'Historial técnico local de la simulación DEMO · aplicaciones simuladas · contrato DEMO',
    estado: `Simulación: sin validación institucional${m ? ` · ${ETIQUETA_ESTADO_REPORTE[m.estado]}` : ''}`,
    advertencias: m?.advertencias ?? [LEYENDA_SIMULACION],
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="ds-no-print flex flex-col gap-3" data-no-imprimir>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Button variant="text" size="small" icon="arrow_back" href={hrefExpedienteDemo(credito.id)} className="-ml-3 self-start">
              Expediente DEMO
            </Button>
            <Text variant="headline-medium" as="h2">Consolidado de la simulación · {credito.id}</Text>
          </div>
          <Button variant="outlined" size="small" icon="event_repeat" href={hrefOperacionDemo(credito.id, { disposicion: version.configuracion.disposiciones[0]?.clave, mes: hasta })}>
            Operación mensual
          </Button>
        </div>
        <MarcaDemo />
        <AvisoAlmacen estado={estado} />
        <Tile as="section" aria-label="Filtros del reporte DEMO" variant="tonal">
          <div className="flex flex-wrap items-end gap-3">
            <Select label="Desde" value={desde} onChange={(e) => cambiar('desde', e.target.value)}>
              {meses.map((x) => <option key={x} value={x}>{nombreMes(x)}</option>)}
            </Select>
            <Select label="Hasta" value={hasta} onChange={(e) => cambiar('hasta', e.target.value)}>
              {meses.map((x) => <option key={x} value={x}>{nombreMes(x)}</option>)}
            </Select>
            <Button
              variant="filled"
              icon="download"
              disabled={!m || m.exportabilidad.nivel === 'diagnostico'}
              onClick={async () => {
                try {
                  const parcial = m!.exportabilidad.nivel === 'parcial'
                  await descargarLibro(await construirLibroSimulacion(m!, meta.generado), `simulacion-${credito.id}-${desde}-a-${hasta}${parcial ? '-PARCIAL' : ''}`)
                  setAviso(parcial ? 'Reporte parcial exportado: solo consolida revisiones vigentes e identifica las exclusiones.' : 'Excel descargado. Contiene la leyenda de simulación en cada hoja.')
                } catch (e) {
                  setAviso(`No se generó el Excel. ${e instanceof Error ? e.message : ''}`)
                }
              }}
            >
              {m?.exportabilidad.nivel === 'parcial' ? 'Exportar reporte parcial (Excel)' : 'Descargar Excel'}
            </Button>
            <Button variant="outlined" icon="print" disabled={!m || m.exportabilidad.nivel === 'diagnostico'} onClick={() => window.print()}>
              {m?.exportabilidad.nivel === 'parcial' ? 'Imprimir reporte parcial / PDF' : 'Imprimir / guardar PDF'}
            </Button>
          </div>
          {m && m.exportabilidad.nivel !== 'completa' && (
            <InlineNotice tone="warning" title={ETIQUETA_ESTADO_REPORTE[m.estado]}>
              {m.exportabilidad.motivo}
              {m.exportabilidad.nivel === 'diagnostico' ? ' La exportación financiera está deshabilitada.' : ' La exportación se identifica como parcial.'}
            </InlineNotice>
          )}
          {desde > hasta && <InlineNotice tone="warning">El mes inicial es posterior al final.</InlineNotice>}
          {aviso && <Text variant="body-small" role="status">{aviso}</Text>}
        </Tile>
      </div>

      {m && (
        <DocumentoImprimible meta={meta} orientacion="horizontal" simulacion>
          <section aria-labelledby="demo-resumen" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="demo-resumen" className="text-sm font-semibold">Resumen · {m.credito.nombre}</h2>
              <Tag label={m.estado === 'vigente-completo' ? 'Reporte DEMO vigente completo · universo DEMO conocido' : ETIQUETA_ESTADO_REPORTE[m.estado]} icon={m.estado === 'vigente-completo' ? 'task_alt' : 'warning'} tone={m.estado === 'vigente-completo' ? 'info' : 'warning'} />
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[12px] md:grid-cols-4" aria-label="Cobertura del reporte">
              {[
                ['Revisiones históricas', `${m.cobertura.historicas} de ${m.cobertura.total}`],
                ['Revisiones vigentes', `${m.cobertura.vigentes} de ${m.cobertura.total}`],
                ['Comparaciones disponibles', `${m.cobertura.comparablesIntereses} de ${m.cobertura.total} (intereses) · ${m.cobertura.comparablesCapital} de ${m.cobertura.total} (capital)`],
                ['Excluidas de los totales vigentes', String(m.cobertura.excluidas)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] text-on-surface-variant">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[11px] text-on-surface-variant">Los totales siguientes incluyen solo revisiones vigentes (elegibles). «No disponible» significa que no hay datos elegibles, no cero.</p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[13px] md:grid-cols-4">
              {[
                ['Intereses Estado · revisiones vigentes', monto(m.total.interesesEstado)],
                ['Intereses Estado · periodos comparables', monto(m.total.interesesEstadoComparables)],
                ['Intereses Banco · periodos comparables', monto(m.total.interesesBanco)],
                ['Diferencia Estado − Banco (intereses)', diferencia(m.total.diferenciaIntereses)],
                ['Capital previsto', monto(m.total.capitalPrevisto)],
                ['Capital solicitado (comparable)', monto(m.total.capitalBanco)],
                ['Diferencia Estado − Banco (capital)', diferencia(m.total.diferenciaCapital)],
                ['Capital aplicado en la simulación', monto(m.total.capitalAplicado)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] text-on-surface-variant">{k}</dt>
                  <dd className="font-medium tabular-nums">{v}</dd>
                </div>
              ))}
              <div>
                <dt className="text-[11px] text-on-surface-variant">Saldo vigente al final</dt>
                <dd className="font-medium tabular-nums">{monto(m.total.saldoFinalCredito)}</dd>
                <dd className="text-[11px] text-on-surface-variant">
                  {m.total.saldoFinal
                    .map((s) => `${s.disposicion}: ${s.origen === 'escenario' ? 'escenario (amortizaciones aplicadas)' : s.origen === 'proyectado' ? 'proyectado (supuesto)' : 'no disponible'}${s.ultimoHistorico && s.valor === null ? ` · último saldo histórico registrado: ${monto(s.ultimoHistorico)} — escenario desactualizado` : ''}`)
                    .join(' · ')}
                  . No es una suma entre meses.
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="demo-mensual" className="flex flex-col gap-2">
            <h2 id="demo-mensual" className="text-sm font-semibold">A. Reporte mensual por disposición</h2>
            <div {...desplazable('Reporte mensual por disposición')}>
              <table className="w-full min-w-[72rem] border-collapse text-[12px]">
                <caption className="ds-visually-hidden">Reporte mensual por disposición</caption>
                <thead>
                  <tr className="border-b border-divider-tabla">
                    {['Disposición', 'Mes', 'Periodo', 'Regla · contrato', 'Tasa integrada', 'Saldo inicial', 'Intereses Estado', 'Intereses banco', 'Dif. intereses', 'Capital previsto', 'Capital banco', 'Dif. capital', 'Elegibilidad'].map((h, i) => (
                      <th key={h} scope="col" className={`${th} ${i >= 5 && i <= 11 ? 'text-right' : ''}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {m.filas.map((f) => (
                    <tr key={`${f.disposicion}-${f.mes}`} className="border-b border-divider-tabla">
                      <th scope="row" className={`${td} text-left font-medium`}>{f.disposicion}</th>
                      <td className={td}>{nombreMes(f.mes)}</td>
                      <td className={td}>{f.numero} · {fechaCorta(f.inicio)} – {fechaCorta(f.fin)}</td>
                      <td className={td}>{f.regla ?? '—'}{f.versionContrato ? ` · contrato v${f.versionContrato}` : ''}</td>
                      <td className={td}>{f.tasaIntegrada ?? '—'}</td>
                      <td className={`${td} text-right`}>{monto(f.saldoInicial)}</td>
                      <td className={`${td} text-right`}>{monto(f.interesesEstado)}</td>
                      <td className={`${td} text-right`}>{monto(f.interesesBanco)}</td>
                      <td className={`${td} text-right`}>{diferencia(f.diferenciaIntereses)}</td>
                      <td className={`${td} text-right`}>{monto(f.capitalPrevisto)}</td>
                      <td className={`${td} text-right`}>{monto(f.capitalBanco)}</td>
                      <td className={`${td} text-right`}>{diferencia(f.diferenciaCapital)}</td>
                      <td className={td}>
                        <strong className="font-medium">{ETIQUETA_ELEGIBILIDAD[f.elegibilidad.estado]}</strong>
                        {f.versionId ? ` · ${f.versionId.split('#')[1]}` : ''}
                        {f.observaciones ? ` · ${f.observaciones} observación(es)` : ''}
                        {!f.elegibilidad.elegible && f.historico && (
                          <span className="block text-[11px] text-on-surface-variant">
                            Histórico (no suma): intereses {monto(f.historico.interesesEstado)}, diferencia {diferencia(f.historico.diferenciaIntereses)}, capital {monto(f.historico.capitalPrevisto)}. No participa en los totales vigentes.
                          </span>
                        )}
                        {!f.elegibilidad.elegible && f.elegibilidad.estado !== 'sin-revision' && (
                          <Link className="ds-no-print block text-[11px] font-medium text-primary underline" to={hrefOperacionDemo(credito.id, { disposicion: f.disposicion, mes: f.mes })}>
                            Revisar periodo
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="demo-periodos" className="flex flex-col gap-2">
            <h2 id="demo-periodos" className="text-sm font-semibold">B. Consolidado de periodos</h2>
            <div {...desplazable('Consolidado de periodos')}>
              <table className="w-full min-w-[60rem] border-collapse text-[12px]">
                <caption className="ds-visually-hidden">Consolidado de periodos</caption>
                <thead>
                  <tr className="border-b border-divider-tabla">
                    {['Mes', 'Vigentes', 'Saldo inicial', 'Capital previsto', 'Capital aplicado', 'Intereses Estado', 'Intereses banco', 'Diferencia', 'Saldo posterior', 'Tasas'].map((h) => (
                      <th key={h} scope="col" className={`${th} ${h === 'Mes' || h === 'Tasas' || h === 'Vigentes' ? '' : 'text-right'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {m.periodos.map((p) => (
                    <tr key={p.mes} className="border-b border-divider-tabla">
                      <th scope="row" className={`${td} text-left font-medium`}>{nombreMes(p.mes)}</th>
                      <td className={td}>{p.vigentes} de {p.filas}{p.historicas !== p.vigentes ? ` (históricas: ${p.historicas})` : ''}</td>
                      <td className={`${td} text-right`}>{monto(p.saldoInicial)}</td>
                      <td className={`${td} text-right`}>{monto(p.capitalPrevisto)}</td>
                      <td className={`${td} text-right`}>{monto(p.capitalAplicado)}</td>
                      <td className={`${td} text-right`}>{monto(p.interesesEstado)}</td>
                      <td className={`${td} text-right`}>{monto(p.interesesBanco)}</td>
                      <td className={`${td} text-right`}>{diferencia(p.diferenciaIntereses)}</td>
                      <td className={`${td} text-right`}>{monto(p.saldoPosterior)}</td>
                      <td className={td}>{p.tasas}</td>
                    </tr>
                  ))}
                  <tr className="font-medium">
                    <th scope="row" className={`${td} text-left`}>Consolidado (flujos)</th>
                    <td className={td}>{m.cobertura.vigentes} de {m.cobertura.total}</td>
                    <td className={`${td} text-right text-on-surface-variant`}>No se suma</td>
                    <td className={`${td} text-right`}>{monto(m.total.capitalPrevisto)}</td>
                    <td className={`${td} text-right`}>{monto(m.total.capitalAplicado)}</td>
                    <td className={`${td} text-right`}>{monto(m.total.interesesEstado)}</td>
                    <td className={`${td} text-right`}>{monto(m.total.interesesBanco)}</td>
                    <td className={`${td} text-right`}>{diferencia(m.total.diferenciaIntereses)}</td>
                    <td className={`${td} text-right`}>{monto(m.total.saldoFinalCredito)}</td>
                    <td className={td}>—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {m.excluidas.length > 0 && (
            <section aria-labelledby="demo-excluidas" className="flex flex-col gap-2">
              <h2 id="demo-excluidas" className="text-sm font-semibold">Mensualidades excluidas de los totales vigentes</h2>
              <ul className="list-disc pl-5 text-[12px]">
                {m.excluidas.map((x) => (
                  <li key={`${x.disposicion}-${x.mes}`}>
                    <strong className="font-medium">{x.disposicion} · {nombreMes(x.mes)}</strong> — {ETIQUETA_ELEGIBILIDAD[x.estado]}
                    {x.versionId ? ` (revisión histórica ${x.versionId.split('#')[1]} conservada)` : ''}: {x.motivos.join(' ')}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="demo-excepciones" className="flex flex-col gap-2">
            <h2 id="demo-excepciones" className="text-sm font-semibold">C. Resumen de excepciones</h2>
            {m.excepciones.length === 0 ? (
              <p className="text-[12px]">Sin excepciones en el rango.</p>
            ) : (
              <ul className="list-disc pl-5 text-[12px]">
                {m.excepciones.map((x, i) => (
                  <li key={i}>
                    <strong className="font-medium">{ETIQUETA_EXCEPCION[x.tipo]}</strong> · {x.disposicion}
                    {x.mes ? ` · ${nombreMes(x.mes)}` : ''}: {x.detalle}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </DocumentoImprimible>
      )}
    </div>
  )
}
