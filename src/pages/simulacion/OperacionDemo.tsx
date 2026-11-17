import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Button, Icon, Tag, Text, TextField, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { HistorialRevisiones } from '@/components/operacion/HistorialRevisiones'
import { contarDias } from '@/data/operacion/calculo/dias'
import { mesDePeriodo } from '@/data/operacion/calculo/amortizacion'
import { compararCapital, compararIntereses, contextoFinanciero, huellaContexto } from '@/data/operacion/calculo/motor'
import { construirSnapshot } from '@/data/operacion/calculo/snapshot'
import type { Comparacion, ResultadoCalculo } from '@/data/operacion/calculo/tipos'
import { casoIdDe } from '@/data/operacion/historial/tipos'
import { importeCanonico } from '@/data/operacion/calculo/normalizacion'
import { validarFecha, validarImporte } from '@/utils/insumos'
import { calcularPeriodo, entradaSnapshot, evaluarPeriodo, eventoAplicacion, motivoNoAplicable, motivoNoReversible, nombreMes, type BloqueoSimulacion, type PeriodoEvaluado } from '@/data/simulacion/operacion'
import { ETIQUETA_PLANTILLA, type SolicitudBancariaDemo } from '@/data/simulacion/tipos'
import { desplazable, AvisoAlmacen, Dato, MarcaDemo, diferencia, documentoDe, fecha, fechaCorta, fechaLocal, hrefExpedienteDemo, hrefOperacionDemo, hrefReporteDemo, monto, td, th, useSimulacion } from './comun'
import { notificarPrueba } from '@/pruebas/espacio'

const DESTINO: Record<BloqueoSimulacion['donde']['destino'], string> = {
  'expediente-condiciones': 'condiciones',
  'expediente-disposiciones': 'disposiciones',
  'expediente-calendario': 'disposiciones',
  'expediente-tasas': 'tasas',
  'periodo-anterior': '',
  solicitud: '',
}

/**
 * Operación mensual de un crédito DEMO (IT07). El cálculo usa directamente la versión contractual DEMO
 * vigente: regla, sobretasa, TIIE simulada, calendario y saldo del escenario. Nada está precargado.
 */
export default function OperacionDemo() {
  const { demoId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { estado, repo, historial, refrescar } = useSimulacion()
  const credito = estado.creditos.find((c) => c.id === demoId)
  const mes = params.get('mes')
  const clave = params.get('disposicion')
  const p = useMemo(() => (credito ? evaluarPeriodo(estado, credito.id, clave, mes) : null), [estado, credito, clave, mes])
  const [calculo, setCalculo] = useState<{ clave: string; resultado: ResultadoCalculo } | null>(null)
  const [documento, setDocumento] = useState<ReturnType<typeof documentoDe>>(null)

  if (!credito || !p)
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState title="Crédito DEMO no encontrado" description="No existe un crédito DEMO con ese identificador en este navegador." />
        <Button variant="outlined" icon="add" href="/deuda/demo/nuevo">Nuevo crédito DEMO</Button>
      </div>
    )

  const version = p.version
  const disposiciones = version?.configuracion.disposiciones ?? []
  const elegir = (cambios: Record<string, string | null>) => {
    setCalculo(null)
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(cambios)) v ? next.set(k, v) : next.delete(k)
      next.delete('version')
      next.delete('comparar')
      return next
    })
  }
  // El resultado vale solo para este periodo y mientras los insumos no cambien (huella).
  const claveCaso = `${clave}|${mes}`
  const resultado = calculo && calculo.clave === claveCaso && p.contexto && calculo.resultado.huella === huellaContexto(p.contexto) ? calculo.resultado : null
  const desactualizado = !!calculo && calculo.clave === claveCaso && !resultado
  const entrada = resultado ? entradaSnapshot(p, resultado) : null
  const snapshot = entrada ? construirSnapshot(entrada) : null
  const caso = p.contexto ? casoIdDe(contextoFinanciero(p.contexto)) : null
  const guardada = snapshot && caso ? (historial.versionesDe(caso).find((v) => v.huellaComparativo === snapshot.huellaComparativo) ?? null) : null
  const periodos = p.disposicion?.periodos ?? []
  const idx = periodos.findIndex((x) => mesDePeriodo(x) === mes)
  const siguiente = idx >= 0 ? periodos[idx + 1] : undefined
  const anterior = idx > 0 ? periodos[idx - 1] : undefined
  const soloLectura = !!estado.bloqueado || estado.creditosBloqueados.includes(credito.id)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Button variant="text" size="small" icon="arrow_back" href={hrefExpedienteDemo(credito.id)} className="-ml-3 self-start">
            Expediente DEMO
          </Button>
          <Text variant="headline-medium" as="h2" className="flex flex-wrap items-center gap-2">
            <Icon name="event_repeat" className="text-primary" />
            {credito.nombre}
          </Text>
          <Text variant="body-small" color="on-surface-variant">
            {credito.id} · Operación mensual · contrato DEMO {version ? `v${version.version}` : 'sin versión'}
          </Text>
        </div>
        {version && (
          <Button variant="outlined" size="small" icon="summarize" href={hrefReporteDemo(credito.id)}>
            Ver consolidado
          </Button>
        )}
      </div>
      <MarcaDemo />
      <AvisoAlmacen estado={estado} />

      {!version ? (
        <Bloqueos bloqueos={p.bloqueos} creditoId={credito.id} />
      ) : (
        <>
          {/* 1. Contexto */}
          <Tile as="section" aria-label="Contexto de la operación" title="1. Contexto" icon="tune" subtitle="Elige la disposición y el periodo contractual. Ambos quedan en la URL.">
            <div className="flex flex-wrap items-end gap-3">
              <Select label="Disposición" value={clave ?? ''} onChange={(e) => elegir({ disposicion: e.target.value || null })}>
                <option value="">Elige una disposición</option>
                {disposiciones.map((d) => (
                  <option key={d.clave} value={d.clave}>
                    {d.clave} · {monto(d.monto)} · desde {fechaCorta(d.fecha)}
                  </option>
                ))}
              </Select>
              <Select label="Periodo operativo" value={mes ?? ''} onChange={(e) => elegir({ mes: e.target.value || null })} disabled={!p.disposicion?.periodos}>
                <option value="">Elige un periodo</option>
                {periodos.map((x) => (
                  <option key={x.numero} value={mesDePeriodo(x)}>
                    Periodo {x.numero} · {nombreMes(mesDePeriodo(x))} ({fechaCorta(x.inicio)} – {fechaCorta(x.fin)})
                  </option>
                ))}
              </Select>
              {anterior && (
                <Button variant="text" size="small" icon="chevron_left" onClick={() => elegir({ mes: mesDePeriodo(anterior) })}>
                  Mensualidad anterior
                </Button>
              )}
            </div>
          </Tile>

          {p.bloqueos.length > 0 && <Bloqueos bloqueos={p.bloqueos} creditoId={credito.id} alPeriodoAnterior={anterior ? () => elegir({ mes: mesDePeriodo(anterior) }) : undefined} />}

          {p.periodo && p.contexto && (
            <>
              <Condiciones p={p} />
              <Solicitud
                key={claveCaso}
                p={p}
                soloLectura={soloLectura}
                documento={documento}
                alElegirDocumento={setDocumento}
                alRegistrar={(s, motivo) => {
                  const r = repo.registrarSolicitud(s, motivo)
                  refrescar()
                  return r.ok ? null : r.motivo
                }}
              />

              {/* 4–5. Cálculo y comparación */}
              <Tile as="section" aria-label="Cálculo y comparación" title="4. Cálculo del Estado y 5. Comparación con el banco" icon="calculate">
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="filled" icon="calculate" onClick={() => {
                        const r = calcularPeriodo(p)!
                        setCalculo({ clave: claveCaso, resultado: r })
                        const cmp = compararIntereses(r.estado === 'calculado' ? r : null, p.bancoIntereses, true)
                        notificarPrueba('calculo-ejecutado', { casoId: caso, estado: r.estado, comparacion: cmp.estado, diferencia: cmp.diferencia })
                      }}>
                      Calcular intereses y capital
                    </Button>
                    <Text variant="body-small" color="on-surface-variant">
                      El motor usa la regla, la sobretasa, la TIIE simulada, el calendario y el saldo de esta versión contractual DEMO. Nada se precarga.
                    </Text>
                  </div>
                  {desactualizado && <InlineNotice tone="warning">Las condiciones cambiaron después del cálculo: vuelve a calcular.</InlineNotice>}
                  {resultado && <Resultado p={p} resultado={resultado} />}
                </div>
              </Tile>

              {/* 6–7. Revisión e historial */}
              <Tile as="section" aria-label="Revisión técnica" title="6. Observaciones y 7. Versión técnica" icon="history">
                <HistorialRevisiones
                  repositorio={historial}
                  contexto={contextoFinanciero(p.contexto)}
                  entrada={entrada}
                  documento={documento}
                  sinResultado="Calcula intereses y capital para poder guardar una versión técnica de esta mensualidad."
                  onCambio={refrescar}
                />
              </Tile>

              {/* 8. Continuidad */}
              <Continuidad
                key={`cont-${claveCaso}`}
                p={p}
                resultadoVigente={!!resultado}
                versionGuardadaId={guardada?.id ?? null}
                huella={snapshot?.huellaCalculo ?? null}
                soloLectura={soloLectura}
                alAplicar={(origen) => {
                  const r = repo.registrarEvento(eventoAplicacion(p, origen, guardada!.id, snapshot!.huellaCalculo))
                  refrescar()
                  return r.ok ? null : r.motivo
                }}
                alRevertir={(motivo) => {
                  const a = p.aplicacion!
                  const no = motivoNoReversible(estado, a, motivo)
                  if (no) return no
                  const r = repo.registrarEvento({ tipo: 'reversion', creditoId: a.creditoId, disposicion: a.disposicion, periodo: a.periodo, numeroPeriodo: a.numeroPeriodo, capitalAplicado: null, origenCapital: null, saldoAnterior: null, saldoPosterior: null, versionTecnicaId: null, huellaCalculo: null, versionContrato: null, aplicacionRevertidaId: a.id, motivo: motivo.trim() })
                  refrescar()
                  return r.ok ? null : r.motivo
                }}
                siguiente={siguiente ? { etiqueta: nombreMes(mesDePeriodo(siguiente)), ir: () => elegir({ mes: mesDePeriodo(siguiente) }) } : null}
              />
            </>
          )}
          {!p.periodo && p.disposicion?.periodos && <InlineNotice tone="info">Elige un periodo del calendario para operar la mensualidad.</InlineNotice>}
          {!p.disposicion && <InlineNotice tone="info">Elige una disposición.</InlineNotice>}
        </>
      )}
    </div>
  )
}

function Bloqueos({ bloqueos, creditoId, alPeriodoAnterior }: { bloqueos: BloqueoSimulacion[]; creditoId: string; alPeriodoAnterior?: () => void }) {
  return (
    <InlineNotice tone="warning" title="Cálculo bloqueado">
      <ul className="flex flex-col gap-2">
        {bloqueos.map((b) => (
          <li key={b.id}>
            <strong className="font-medium">{b.mensaje}</strong>
            <span className="block text-[13px]">Por qué importa: {b.porQue}</span>
            {b.donde.destino === 'periodo-anterior' ? (
              alPeriodoAnterior && (
                <Button variant="text" size="small" icon="chevron_left" onClick={alPeriodoAnterior}>
                  {b.donde.etiqueta}
                </Button>
              )
            ) : (
              <Link className="text-[13px] font-medium text-primary underline" to={hrefExpedienteDemo(creditoId, DESTINO[b.donde.destino])}>
                {b.donde.etiqueta}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </InlineNotice>
  )
}

/** 2. Condiciones aplicables: todo sale del contrato DEMO vigente y del escenario. */
function Condiciones({ p }: { p: PeriodoEvaluado }) {
  const c = p.version!.configuracion.condiciones
  const per = p.periodo!
  return (
    <Tile as="section" aria-label="Condiciones aplicables" title={`2. Condiciones aplicables · periodo ${per.numero} (${nombreMes(mesDePeriodo(per))})`} icon="rule">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Dato k="Periodo contractual" nota={`Pago previsto: ${fecha(per.fechaPago)}`}>{fecha(per.inicio)} – {fecha(per.fin)}</Dato>
        <Dato k="Días del periodo" nota={c.convencionDias === 'fin-menos-inicio-mas-uno' ? 'Inicio y fin incluidos' : 'Sin incluir el inicio'}>{contarDias(per.inicio, per.fin, c.convencionDias)}</Dato>
        <Dato k="Regla" nota={`Simulada para demostración · contrato v${p.version!.procedencia.reglaIntereses}`}>{ETIQUETA_PLANTILLA[c.plantilla]}</Dato>
        <Dato k="Saldo inicial" nota={p.saldo.estado === 'disponible' ? (p.saldo.origen === 'monto-dispuesto' ? 'Monto dispuesto' : `Aplicación simulada ${p.saldo.aplicacionId}`) : 'No disponible'}>{monto(p.saldo.valor)}</Dato>
        {c.tipoTasa === 'variable' ? (
          <>
            <Dato k="Fecha de referencia de la TIIE">{fecha(per.fechaReferenciaTasa)}</Dato>
            <Dato k="TIIE 28 simulada" nota={p.tasa.estado === 'encontrada' ? `${p.tasa.tasa.fuente} (${p.tasa.tasa.id})` : undefined}>{p.tasa.estado === 'encontrada' ? `${p.tasa.tasa.valor} %` : 'Faltante'}</Dato>
            <Dato k="Sobretasa vigente" nota={p.sobretasa.estado === 'encontrada' ? `${p.sobretasa.criterio} Desde ${fechaCorta(p.sobretasa.tramo.vigenteDesde)} (v${p.sobretasa.tramo.registradoEnVersion}).` : undefined}>
              {p.sobretasa.estado === 'encontrada' ? `${p.sobretasa.valor} pp` : p.sobretasa.estado === 'cruza' ? 'Por definir (el periodo cruza un cambio)' : 'Sin vigencia'}
            </Dato>
          </>
        ) : (
          <Dato k="Tasa fija">{c.tasaFija} % anual</Dato>
        )}
        <Dato k="Capital previsto (calendario DEMO)" nota={c.esquema === 'lineal' ? 'Capital lineal' : 'Bullet'}>{monto(p.capitalPrevisto)}</Dato>
        <Dato k="Saldo proyectado" nota="Bajo el supuesto de aplicar la amortización prevista.">{monto(p.saldoProyectado)}</Dato>
      </dl>
    </Tile>
  )
}

type CamposSolicitud = Record<'fechaSolicitud' | 'fechaPrevistaPago' | 'intereses' | 'capital' | 'saldoInformado' | 'inicioInformado' | 'finInformado' | 'referencia' | 'observaciones', string>

/** 3. Solicitud bancaria simulada. Registrar una solicitud no implica pago. */
function Solicitud({ p, soloLectura, documento, alElegirDocumento, alRegistrar }: {
  p: PeriodoEvaluado
  soloLectura: boolean
  documento: ReturnType<typeof documentoDe>
  alElegirDocumento: (d: ReturnType<typeof documentoDe>) => void
  alRegistrar: (s: Omit<SolicitudBancariaDemo, 'id' | 'version' | 'capturadaEn' | 'motivo'>, motivo: string | null) => string | null
}) {
  const s = p.solicitud
  const [editando, setEditando] = useState(!s)
  const [f, setF] = useState<CamposSolicitud>({
    fechaSolicitud: s?.fechaSolicitud ?? '',
    fechaPrevistaPago: s?.fechaPrevistaPago ?? p.periodo!.fechaPago,
    intereses: s?.intereses ?? '',
    capital: s?.capital ?? '',
    saldoInformado: s?.saldoInformado ?? '',
    inicioInformado: s?.inicioInformado ?? '',
    finInformado: s?.finInformado ?? '',
    referencia: s?.referencia ?? '',
    observaciones: s?.observaciones ?? '',
  })
  const [motivo, setMotivo] = useState('')
  const [aviso, setAviso] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null)
  const errImp = (k: 'intereses' | 'capital' | 'saldoInformado') => {
    const v = validarImporte(f[k])
    return v.estado === 'invalido' ? v.error : undefined
  }
  const errFecha = (k: 'fechaSolicitud' | 'fechaPrevistaPago' | 'inicioInformado' | 'finInformado') => (validarFecha(f[k]).estado === 'invalido' ? 'Fecha no válida.' : undefined)
  const prop = (k: keyof CamposSolicitud) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value })) })
  const estadoSolicitud = !s ? 'Solicitud no capturada' : s.intereses === null || s.capital === null ? 'Solicitud incompleta' : 'Solicitud capturada'

  function registrar(ev: React.FormEvent) {
    ev.preventDefault()
    if (errImp('intereses') || errImp('capital') || errImp('saldoInformado')) return setAviso({ tono: 'error', texto: 'Corrige los importes marcados (no se redondea).' })
    const imp = (x: string) => (x.trim() ? importeCanonico(x.replace(/,/g, '')) : null)
    const fch = (x: string) => (x.trim() ? x : null)
    const r = alRegistrar(
      {
        creditoId: p.credito.id,
        disposicion: p.disposicion!.clave,
        periodo: mesDePeriodo(p.periodo!),
        fechaSolicitud: fch(f.fechaSolicitud),
        fechaPrevistaPago: fch(f.fechaPrevistaPago),
        intereses: imp(f.intereses),
        capital: imp(f.capital),
        saldoInformado: imp(f.saldoInformado),
        inicioInformado: fch(f.inicioInformado),
        finInformado: fch(f.finInformado),
        referencia: f.referencia.trim(),
        documento,
        observaciones: f.observaciones.trim(),
      },
      s ? motivo : null,
    )
    if (r) setAviso({ tono: 'error', texto: r })
    else {
      setAviso({ tono: 'ok', texto: 'Solicitud bancaria simulada registrada. No implica que el Estado haya realizado el pago.' })
      setEditando(false)
    }
  }

  return (
    <Tile as="section" aria-label="Solicitud bancaria" title="3. Solicitud bancaria simulada" icon="mark_email_unread" actions={<Tag label={estadoSolicitud} tone={s ? 'info' : 'warning'} />}>
      <div className="flex flex-col gap-4">
        {s && !editando && (
          <>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <Dato k="Intereses solicitados">{monto(s.intereses)}</Dato>
              <Dato k="Capital solicitado">{monto(s.capital)}</Dato>
              <Dato k="Saldo informado por el banco">{s.saldoInformado ? monto(s.saldoInformado) : 'No informado'}</Dato>
              <Dato k="Fecha prevista de pago">{fecha(s.fechaPrevistaPago)}</Dato>
              <Dato k="Fecha de solicitud">{fecha(s.fechaSolicitud)}</Dato>
              <Dato k="Referencia documental">{s.referencia || '—'}</Dato>
              <Dato k="Documento" nota={s.documento ? 'Referencia documental local. El archivo original no está almacenado.' : undefined}>{s.documento ? `${s.documento.nombre} (${s.documento.kb} KB)` : 'Sin documento'}</Dato>
              <Dato k="Registro" nota={s.motivo ? `Motivo: ${s.motivo}` : undefined}>Versión {s.version} · {fechaLocal(s.capturadaEn)}</Dato>
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outlined" size="small" icon="edit" onClick={() => setEditando(true)} disabled={soloLectura}>
                Modificar solicitud
              </Button>
              <Text variant="body-small" color="on-surface-variant">Una solicitud del banco no es un pago: el saldo solo cambia con la aplicación simulada (paso 8).</Text>
            </div>
          </>
        )}
        {editando && (
          <form className="flex flex-col gap-4" onSubmit={registrar} aria-label="Registrar solicitud bancaria">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              <TextField label="Intereses solicitados (MXN)" inputMode="decimal" errorText={errImp('intereses')} {...prop('intereses')} />
              <TextField label="Capital solicitado (MXN)" inputMode="decimal" errorText={errImp('capital')} {...prop('capital')} />
              <TextField label="Fecha de solicitud" type="date" placeholder="aaaa-mm-dd" errorText={errFecha('fechaSolicitud')} {...prop('fechaSolicitud')} />
              <TextField label="Fecha prevista de pago" type="date" placeholder="aaaa-mm-dd" errorText={errFecha('fechaPrevistaPago')} {...prop('fechaPrevistaPago')} />
              <TextField label="Saldo informado por el banco (opcional)" inputMode="decimal" errorText={errImp('saldoInformado')} {...prop('saldoInformado')} />
              <TextField label="Inicio informado (opcional)" type="date" placeholder="aaaa-mm-dd" {...prop('inicioInformado')} />
              <TextField label="Fin informado (opcional)" type="date" placeholder="aaaa-mm-dd" {...prop('finInformado')} />
              <TextField label="Referencia documental" {...prop('referencia')} />
            </div>
            <TextField label="Observaciones de la solicitud" multiline rows={2} fullWidth {...prop('observaciones')} />
            <label className="flex flex-col gap-1 text-[13px]">
              Documento bancario (PDF local, opcional)
              <input type="file" accept="application/pdf" onChange={(e) => alElegirDocumento(documentoDe(e.target.files?.[0]))} />
              {documento && <span className="text-on-surface-variant">{documento.nombre} · {documento.tipo} · {documento.kb} KB — Referencia documental local. El archivo original no está almacenado.</span>}
            </label>
            {s && <TextField label={`Motivo del cambio respecto de la versión ${s.version}`} required fullWidth value={motivo} onChange={(e) => setMotivo(e.target.value)} supportingText="La solicitud anterior se conserva." />}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="filled" icon="save" disabled={soloLectura}>
                Registrar solicitud bancaria
              </Button>
              {s && (
                <Button variant="text" onClick={() => setEditando(false)}>
                  Cancelar
                </Button>
              )}
            </div>
          </form>
        )}
        {aviso && (
          <Text variant="body-small" role="status" className={aviso.tono === 'error' ? 'text-error' : ''}>
            {aviso.texto}
          </Text>
        )}
      </div>
    </Tile>
  )
}

function FilaComparacion({ concepto, c }: { concepto: string; c: Comparacion }) {
  return (
    <tr className="border-b border-divider-tabla align-top">
      <th scope="row" className={`${td} text-left font-medium`}>{concepto}</th>
      <td className={`${td} text-right`}>{monto(c.estadoValor)}</td>
      <td className={`${td} text-right`}>{monto(c.bancoValor)}</td>
      <td className={`${td} text-right font-medium`}>{c.diferencia === null ? 'No disponible' : diferencia(c.diferencia)}</td>
      <td className={td}>{c.lectura}</td>
    </tr>
  )
}

function Resultado({ p, resultado }: { p: PeriodoEvaluado; resultado: ResultadoCalculo }) {
  const [detalle, setDetalle] = useState(false)
  if (resultado.estado !== 'calculado')
    return (
      <InlineNotice tone="warning" title="Cálculo bloqueado">
        {resultado.estado === 'bloqueado' ? (
          <ul className="list-disc pl-5">
            {resultado.requisitos.filter((q) => q.bloquea).map((q) => (
              <li key={q.id}>
                {q.etiqueta}: {q.motivo} <span className="text-on-surface-variant">(se corrige en: {q.fuenteEsperada})</span>
              </li>
            ))}
          </ul>
        ) : (
          resultado.mensaje
        )}
      </InlineNotice>
    )
  const ci = compararIntereses(resultado, p.bancoIntereses)
  const cc = compararCapital(p.capitalPrevisto, p.bancoCapital, contextoFinanciero(p.contexto!))
  return (
    <div className="flex flex-col gap-3">
      <div role="status" className="flex flex-col gap-1">
        <Text variant="title-medium" as="h4">Importes esperados del Estado (DEMO)</Text>
        <Text variant="body-medium">
          Intereses calculados: <strong className="tabular-nums">{monto(resultado.valor)}</strong> · Capital previsto: <strong className="tabular-nums">{monto(p.capitalPrevisto)}</strong> · Saldo proyectado:{' '}
          <strong className="tabular-nums">{monto(p.saldoProyectado)}</strong>
        </Text>
      </div>
      <div {...desplazable('Comparación Estado contra banco (simulación)')}>
        <table className="w-full min-w-[44rem] border-collapse text-[13px]">
          <caption className="ds-visually-hidden">Comparación Estado contra banco (simulación)</caption>
          <thead>
            <tr className="border-b border-divider-tabla">
              <th scope="col" className={th}>Concepto</th>
              <th scope="col" className={`${th} text-right`}>Estado (calculado)</th>
              <th scope="col" className={`${th} text-right`}>Banco (solicitado)</th>
              <th scope="col" className={`${th} text-right`}>Diferencia Estado − Banco</th>
              <th scope="col" className={th}>Lectura</th>
            </tr>
          </thead>
          <tbody>
            <FilaComparacion concepto="Intereses" c={ci} />
            <FilaComparacion concepto="Capital" c={cc} />
          </tbody>
        </table>
      </div>
      <Text variant="body-small" color="on-surface-variant">Sin tolerancias: la diferencia es aritmética al centavo. Una diferencia cero no implica autorización ni pago.</Text>
      <Button variant="text" size="small" icon={detalle ? 'expand_less' : 'expand_more'} onClick={() => setDetalle((x) => !x)} className="self-start">
        {detalle ? 'Ocultar el origen del cálculo' : 'Ver el origen del cálculo'}
      </Button>
      {detalle && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
          {resultado.pasos.map((x) => (
            <Dato key={x.etiqueta} k={x.etiqueta} nota={x.detalle}>{x.valor}</Dato>
          ))}
          <Dato k="Fórmula" nota={'formula' in resultado.regla ? resultado.regla.fuenteConfiguracion : undefined}>{'formula' in resultado.regla ? resultado.regla.formula : resultado.regla.formulaExcel}</Dato>
        </dl>
      )}
    </div>
  )
}

/** 8. Continuidad: aplicación simulada explícita de la amortización y paso a la siguiente mensualidad. */
function Continuidad({ p, resultadoVigente, versionGuardadaId, huella, soloLectura, alAplicar, alRevertir, siguiente }: {
  p: PeriodoEvaluado
  resultadoVigente: boolean
  versionGuardadaId: string | null
  huella: string | null
  soloLectura: boolean
  alAplicar: (origen: 'previsto' | 'banco') => string | null
  alRevertir: (motivo: string) => string | null
  siguiente: { etiqueta: string; ir: () => void } | null
}) {
  const [origen, setOrigen] = useState<'previsto' | 'banco'>('previsto')
  const [motivo, setMotivo] = useState('')
  const [aviso, setAviso] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null)
  const a = p.aplicacion
  const no = motivoNoAplicable(p, { origen, resultadoVigente, versionGuardadaId })
  return (
    <Tile as="section" aria-label="Continuidad" title="8. Continuidad · aplicación simulada de la amortización" icon="trending_down" subtitle="Solo existe en la simulación DEMO: no representa un pago institucional. Aplica el capital al saldo del escenario para continuar con la siguiente mensualidad.">
      <div className="flex flex-col gap-4">
        {a ? (
          <InlineNotice tone="success" title="Amortización simulada aplicada">
            Capital aplicado {monto(a.capitalAplicado)} ({a.origenCapital === 'previsto' ? 'previsto por el calendario DEMO' : 'solicitado por el banco'}) · saldo {monto(a.saldoAnterior)} → {monto(a.saldoPosterior)} · evento {a.id} · revisión {a.versionTecnicaId} · {fechaLocal(a.creadoEn)}.
          </InlineNotice>
        ) : (
          <>
            <Text variant="body-medium">
              {p.saldo.valor !== null && p.saldoProyectado !== null
                ? `Saldo proyectado bajo el supuesto de aplicar la amortización prevista: ${monto(p.saldoProyectado)}. No es definitivo hasta aplicar la amortización simulada.`
                : 'Sin saldo proyectado.'}
            </Text>
            <div className="flex flex-wrap items-end gap-3">
              <Select label="Capital a aplicar" value={origen} onChange={(e) => setOrigen(e.target.value as 'previsto' | 'banco')}>
                <option value="previsto">Capital previsto por el calendario DEMO ({monto(p.capitalPrevisto)})</option>
                <option value="banco">Capital solicitado por el banco ({monto(p.solicitud?.capital)})</option>
              </Select>
              <Button
                variant="filled"
                icon="playlist_add_check"
                disabled={!!no || soloLectura || !huella}
                onClick={() => {
                  const r = alAplicar(origen)
                  setAviso(r ? { tono: 'error', texto: r } : { tono: 'ok', texto: 'Amortización simulada aplicada al escenario DEMO.' })
                }}
              >
                Aplicar al escenario DEMO
              </Button>
            </div>
            {no && <Text variant="body-small" color="on-surface-variant">{no}</Text>}
          </>
        )}
        {a && (
          <details className="text-[13px]">
            <summary className="cursor-pointer font-medium">Revertir esta aplicación (reconstrucción controlada)</summary>
            <div className="mt-2 flex flex-wrap items-end gap-3">
              <TextField label="Motivo de la reversión" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              <Button
                variant="outlined"
                size="small"
                icon="undo"
                disabled={soloLectura}
                onClick={() => {
                  const r = alRevertir(motivo)
                  setAviso(r ? { tono: 'error', texto: r } : { tono: 'ok', texto: 'Aplicación revertida (queda registrada como evento; nada se borra).' })
                }}
              >
                Revertir aplicación
              </Button>
            </div>
          </details>
        )}
        {aviso && (
          <Text variant="body-small" role="status" className={aviso.tono === 'error' ? 'text-error' : ''}>
            {aviso.texto}
          </Text>
        )}
        <div className="flex flex-wrap gap-3">
          {siguiente && (
            <Button variant={a ? 'filled' : 'outlined'} icon="arrow_forward" onClick={siguiente.ir}>
              Siguiente mensualidad ({siguiente.etiqueta})
            </Button>
          )}
          <Button variant="outlined" icon="summarize" href={hrefReporteDemo(p.credito.id)}>
            Ver consolidado
          </Button>
          <Button variant="text" icon="event_repeat" href={hrefOperacionDemo(p.credito.id, { disposicion: p.disposicion?.clave })}>
            Cambiar de periodo
          </Button>
        </div>
      </div>
    </Tile>
  )
}
