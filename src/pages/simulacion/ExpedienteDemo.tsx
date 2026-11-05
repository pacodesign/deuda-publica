import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Button, Chip, Icon, Tag, Text, TextField, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { EmptyState, InlineNotice } from '@/components/ui/States'
import { hrefExplorador } from '@/navegacion/contexto'
import { contarDias } from '@/data/operacion/calculo/dias'
import { generarPeriodos, mesDePeriodo } from '@/data/operacion/calculo/amortizacion'
import { importeCanonico } from '@/data/operacion/calculo/normalizacion'
import { importeMXN } from '@/utils/insumos'
import { configuracionInicial, resolverSobretasaDemo, resolverTasaDemo, tasaValida, tramosConVigencia, validarConfiguracion, type ProblemaConfiguracion } from '@/data/simulacion/contrato'
import { configuracionDemoPara, tiieDemoPara } from '@/data/simulacion/escenario'
import { estadoConfiguracion, impactoCambio, nombreMes, saldosPrevistos, ultimaVersion } from '@/data/simulacion/operacion'
import {
  ETIQUETA_CONVENCION,
  ETIQUETA_DOCUMENTO,
  ETIQUETA_ESQUEMA,
  ETIQUETA_ESTADO_CONFIGURACION,
  ETIQUETA_PLANTILLA,
  ETIQUETA_POLITICA,
  FUENTE_TIIE_SIMULADA,
  type ConfiguracionDemo,
  type CreditoDemo,
  type DisposicionDemo,
  type DocumentoContrato,
  type VersionContratoDemo,
} from '@/data/simulacion/tipos'
import type { EstadoSimulacion } from '@/data/simulacion/almacen'
import { desplazable, AvisoAlmacen, Dato, EstadoPaso, MarcaDemo, documentoDe, fecha, fechaCorta, fechaLocal, hrefOperacionDemo, hrefReporteDemo, monto, td, th, useSimulacion } from './comun'

const SECCIONES = [
  { id: 'general', label: 'Información general', icon: 'info' },
  { id: 'condiciones', label: 'Condiciones financieras', icon: 'tune' },
  { id: 'disposiciones', label: 'Disposiciones y calendario', icon: 'calendar_month' },
  { id: 'tasas', label: 'Tasas de referencia (TIIE simuladas)', icon: 'percent' },
  { id: 'historial', label: 'Historial de condiciones', icon: 'history' },
  { id: 'documentos', label: 'Documentos', icon: 'description' },
] as const

const ir = (id: string) => document.getElementById(`seccion-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

/** Expediente contractual de un crédito DEMO: configuración versionada que alimenta al motor. */
export default function ExpedienteDemo() {
  const { demoId = '' } = useParams()
  const [params] = useSearchParams()
  const { estado, repo, historial, refrescar } = useSimulacion()
  const credito = estado.creditos.find((c) => c.id === demoId)
  const version = ultimaVersion(estado, demoId)
  const borrador = estado.borradores.find((b) => b.creditoId === demoId) ?? null
  const seccion = params.get('seccion')
  useEffect(() => {
    if (seccion) window.setTimeout(() => ir(seccion), 50)
  }, [seccion])

  if (!credito)
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState title="Crédito DEMO no encontrado" description="No existe un crédito DEMO con ese identificador en este navegador. Los créditos DEMO se guardan solo localmente." />
        <Button variant="outlined" icon="add" href="/deuda/demo/nuevo">
          Nuevo crédito DEMO
        </Button>
      </div>
    )

  const soloLectura = !!estado.bloqueado || estado.creditosBloqueados.includes(credito.id)
  const ec = estadoConfiguracion(estado, credito.id)
  const cfgVista = borrador?.configuracion ?? version?.configuracion ?? null
  const fechasRequeridas = [...new Set((cfgVista?.disposiciones ?? []).flatMap((d) => (d.periodos ?? []).map((p) => p.fechaReferenciaTasa)))].sort()
  const tasasDisponibles = cfgVista ? fechasRequeridas.filter((f) => resolverTasaDemo(estado.tasas, cfgVista.condiciones, f).estado === 'encontrada').length : 0
  const primerMes = version?.configuracion.disposiciones[0]?.periodos?.[0]
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Button variant="text" size="small" icon="arrow_back" href={`${hrefExplorador()}#creditos-demo`} className="-ml-3 self-start">
            Créditos DEMO
          </Button>
          <Text variant="headline-medium" as="h2" className="flex flex-wrap items-center gap-2">
            <Icon name="science" className="text-primary" />
            {credito.nombre}
          </Text>
          <div className="flex flex-wrap items-center gap-2">
            <Tag label="DEMO" icon="science" tone="warning" />
            <Tag label={ETIQUETA_ESTADO_CONFIGURACION[ec]} icon={ec === 'configurado' || ec === 'actualizado' ? 'task_alt' : 'edit_note'} tone={ec === 'configurado' || ec === 'actualizado' ? 'info' : 'warning'} />
            <Text variant="body-small" color="on-surface-variant">
              {credito.id} · {credito.acreedor} · contrato DEMO {version ? `v${version.version}` : 'sin versión'}
            </Text>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="filled" icon="event_repeat" href={version ? hrefOperacionDemo(credito.id, { disposicion: version.configuracion.disposiciones[0]?.clave, mes: primerMes ? mesDePeriodo(primerMes) : null }) : undefined} disabled={!version}>
            Operación mensual
          </Button>
          <Button variant="outlined" icon="summarize" href={version ? hrefReporteDemo(credito.id) : undefined} disabled={!version}>
            Ver consolidado
          </Button>
        </div>
      </div>
      <MarcaDemo />
      <AvisoAlmacen estado={estado} />

      {!version && !soloLectura && (
        <InlineNotice tone="info" title="Contrato DEMO sin confirmar">
          Puedes terminar la configuración aquí o retomarla en el alta guiada, etapa por etapa.{' '}
          <Button variant="text" size="small" trailingIcon="arrow_forward" href={`/deuda/demo/nuevo?credito=${encodeURIComponent(credito.id)}`}>
            Continuar el alta paso a paso
          </Button>
        </InlineNotice>
      )}
      <Tile as="section" variant="tonal" title="Estado de configuración" icon="checklist" aria-label="Estado de configuración">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <li><EstadoPaso ok texto="Datos generales registrados" /></li>
          <li><EstadoPaso ok={cfgVista?.condiciones.tipoTasa === 'fija' ? !!cfgVista.condiciones.tasaFija : (cfgVista?.condiciones.sobretasas.length ?? 0) > 0} texto="Condiciones financieras (regla, sobretasa o tasa fija)" /></li>
          <li><EstadoPaso ok={(cfgVista?.disposiciones.length ?? 0) === credito.numeroDisposiciones ? true : (cfgVista?.disposiciones.length ?? 0) > 0 ? 'parcial' : false} texto={`Disposiciones: ${cfgVista?.disposiciones.length ?? 0} de ${credito.numeroDisposiciones}`} /></li>
          <li><EstadoPaso ok={!!cfgVista?.disposiciones.length && cfgVista.disposiciones.every((d) => d.periodos) ? true : false} texto="Calendario DEMO generado" /></li>
          <li><EstadoPaso ok={fechasRequeridas.length > 0 && tasasDisponibles === fechasRequeridas.length ? true : tasasDisponibles > 0 ? 'parcial' : cfgVista?.condiciones.tipoTasa === 'fija'} texto={cfgVista?.condiciones.tipoTasa === 'fija' ? 'Tasas: no aplica (tasa fija)' : `TIIE simuladas: ${tasasDisponibles} de ${fechasRequeridas.length} fechas de referencia`} /></li>
          <li><EstadoPaso ok={!!version} texto={version ? `Contrato DEMO confirmado (v${version.version})` : 'Contrato DEMO sin confirmar'} /></li>
        </ul>
        <nav aria-label="Secciones del expediente DEMO" className="mt-4 flex flex-wrap gap-2">
          {SECCIONES.map((s) => (
            <Chip key={s.id} label={s.label} icon={s.icon} onClick={() => ir(s.id)} />
          ))}
        </nav>
      </Tile>

      <section id="seccion-general" aria-labelledby="t-general" className="scroll-mt-24">
        <Tile title={<span id="t-general">Información general</span>} icon="info">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <Dato k="Identificador local">{credito.id}</Dato>
            <Dato k="Acreedor (hipotético)">{credito.acreedor}</Dato>
            <Dato k="Tipo de financiamiento">{credito.tipoFinanciamiento}</Dato>
            <Dato k="Moneda">{credito.moneda}</Dato>
            <Dato k="Monto contratado">{monto(credito.montoContratado)}</Dato>
            <Dato k="Contratación">{fecha(credito.fechaContratacion)}</Dato>
            <Dato k="Vencimiento">{fecha(credito.fechaVencimiento)}</Dato>
            <Dato k="Primera disposición">{fecha(credito.fechaPrimeraDisposicion)}</Dato>
            <Dato k="Tipo de tasa">{credito.tipoTasa === 'variable' ? 'Variable' : 'Fija'}</Dato>
            <Dato k="Periodicidad">Mensual</Dato>
            <Dato k="Disposiciones">{credito.numeroDisposiciones}</Dato>
            <Dato k="Referencia contractual" nota="Simulada">{credito.referenciaContractual || '—'}</Dato>
            {credito.descripcion && <Dato k="Descripción" className="sm:col-span-2 lg:col-span-4">{credito.descripcion}</Dato>}
          </dl>
        </Tile>
      </section>

      {borrador || !version ? (
        <EditorContrato
          key={`base-${version?.version ?? 0}`}
          credito={credito}
          estado={estado}
          anterior={version}
          inicial={borrador?.configuracion ?? configuracionInicial(credito)}
          base={version?.configuracion ?? configuracionInicial(credito)}
          tieneBorrador={!!borrador}
          soloLectura={soloLectura}
          versionesGuardadas={new Set(historial.estado().versiones.map((v) => v.casoId))}
          alGuardar={(cfg) => {
            const r = repo.guardarBorrador(credito.id, cfg)
            refrescar()
            return r.ok ? null : r.motivo
          }}
          alConfirmar={(cfg, motivo) => {
            const g = repo.guardarBorrador(credito.id, cfg)
            if (!g.ok) return g.motivo
            const r = repo.confirmarVersion(credito.id, motivo)
            refrescar()
            return r.ok ? null : r.motivo
          }}
          alDescartar={() => {
            repo.descartarBorrador(credito.id)
            refrescar()
          }}
        />
      ) : (
        <VistaContrato
          credito={credito}
          version={version}
          estado={estado}
          soloLectura={soloLectura}
          alModificar={() => {
            repo.guardarBorrador(credito.id, structuredClone(version.configuracion))
            refrescar()
            window.setTimeout(() => ir('condiciones'), 50)
          }}
        />
      )}

      <CatalogoTasas
        estado={estado}
        cfg={cfgVista}
        fechasRequeridas={fechasRequeridas}
        soloLectura={!!estado.bloqueado}
        alRegistrar={(f, v, m) => {
          const r = repo.registrarTasa(f, v, m)
          refrescar()
          return r.ok ? null : r.motivo
        }}
      />

      <HistorialCondiciones credito={credito} versiones={estado.contratos.filter((v) => v.creditoId === credito.id).sort((a, b) => b.version - a.version)} />

      <Documentos
        documentos={estado.documentos.filter((d) => d.creditoId === credito.id)}
        soloLectura={soloLectura}
        alRegistrar={(d) => {
          const r = repo.registrarDocumento({ creditoId: credito.id, ...d })
          refrescar()
          return r.ok ? null : r.motivo
        }}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------------------------------------

export function ListaProblemas({ problemas }: { problemas: ProblemaConfiguracion[] }) {
  if (!problemas.length) return <InlineNotice tone="success">Configuración completa: se puede confirmar como versión contractual DEMO.</InlineNotice>
  const donde: Record<ProblemaConfiguracion['seccion'], string> = { condiciones: 'Condiciones financieras', sobretasas: 'Sobretasas', disposiciones: 'Disposiciones', calendario: 'Calendario' }
  return (
    <InlineNotice tone="warning" title="Configuración incompleta">
      <ul className="list-disc pl-5">
        {problemas.map((p, i) => (
          <li key={i}>
            {p.mensaje} <span className="text-on-surface-variant">(se corrige en: {donde[p.seccion]})</span>
          </li>
        ))}
      </ul>
    </InlineNotice>
  )
}

function siguienteIdTramo(cfg: ConfiguracionDemo, anterior: VersionContratoDemo | null) {
  const nums = [...cfg.condiciones.sobretasas, ...(anterior?.configuracion.condiciones.sobretasas ?? [])].map((t) => Number(/(\d+)$/.exec(t.id)?.[1] ?? 0))
  return `sobretasa-${Math.max(0, ...nums) + 1}`
}

/** Editor del borrador de configuración. Nada se convierte en versión hasta confirmarlo. */
function EditorContrato({ credito, estado, anterior, inicial, base, tieneBorrador, soloLectura, versionesGuardadas, alGuardar, alConfirmar, alDescartar }: {
  credito: CreditoDemo
  estado: EstadoSimulacion
  anterior: VersionContratoDemo | null
  inicial: ConfiguracionDemo
  /** Configuración a la que vuelve el editor al descartar el borrador. */
  base: ConfiguracionDemo
  tieneBorrador: boolean
  soloLectura: boolean
  versionesGuardadas: Set<string>
  alGuardar: (cfg: ConfiguracionDemo) => string | null
  alConfirmar: (cfg: ConfiguracionDemo, motivo: string | null) => string | null
  alDescartar: () => void
}) {
  const [cfg, setCfg] = useState<ConfiguracionDemo>(() => structuredClone(inicial))
  const [motivo, setMotivo] = useState('')
  const [aviso, setAviso] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null)
  const [tramo, setTramo] = useState({ valor: '', desde: '', motivo: '' })
  const [disp, setDisp] = useState({ fecha: credito.fechaPrimeraDisposicion, monto: '', inicio: '', corte: '25', periodos: '12' })
  const c = cfg.condiciones
  const problemas = useMemo(() => validarConfiguracion(credito, cfg), [credito, cfg])
  const impacto = useMemo(() => (anterior ? impactoCambio(estado, anterior, cfg, versionesGuardadas) : []), [estado, anterior, cfg, versionesGuardadas])
  const nuevaVersion = (anterior?.version ?? 0) + 1
  const cond = (cambios: Partial<ConfiguracionDemo['condiciones']>) => setCfg((x) => ({ ...x, condiciones: { ...x.condiciones, ...cambios } }))
  const setDisposicion = (clave: string, f: (d: DisposicionDemo) => DisposicionDemo) => setCfg((x) => ({ ...x, disposiciones: x.disposiciones.map((d) => (d.clave === clave ? f(d) : d)) }))

  function agregarTramo() {
    const v = tasaValida(tramo.valor)
    if (v === null) return setAviso({ tono: 'error', texto: 'Sobretasa no válida: puntos porcentuales con hasta 6 decimales (p. ej. 0.75).' })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tramo.desde)) return setAviso({ tono: 'error', texto: 'Indica desde qué fecha rige la sobretasa.' })
    if (c.sobretasas.some((t) => t.vigenteDesde === tramo.desde)) return setAviso({ tono: 'error', texto: 'Ya hay una sobretasa que inicia en esa fecha: las vigencias no pueden solaparse.' })
    if (tramo.motivo.trim().length < 3) return setAviso({ tono: 'error', texto: 'Indica el motivo o referencia (p. ej. «Contrato DEMO», «Convenio DEMO»).' })
    cond({ sobretasas: [...c.sobretasas, { id: siguienteIdTramo(cfg, anterior), valor: v, vigenteDesde: tramo.desde, motivo: tramo.motivo.trim(), registradoEnVersion: 0 }] })
    setTramo({ valor: '', desde: '', motivo: '' })
    setAviso(null)
  }

  function agregarDisposicion() {
    const m = importeMXN(disp.monto)
    if (!m) return setAviso({ tono: 'error', texto: 'Monto de la disposición no válido (positivo, máximo dos decimales; no se redondea).' })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(disp.fecha)) return setAviso({ tono: 'error', texto: 'Fecha de disposición no válida.' })
    const corte = Number(disp.corte)
    const n = Number(disp.periodos)
    if (!Number.isInteger(corte) || corte < 1 || corte > 28) return setAviso({ tono: 'error', texto: 'Día de corte entre 1 y 28 (evita meses cortos).' })
    if (!Number.isInteger(n) || n < 1 || n > 480) return setAviso({ tono: 'error', texto: 'Número de amortizaciones entre 1 y 480.' })
    const numero = cfg.disposiciones.length + 1
    setCfg((x) => ({ ...x, disposiciones: [...x.disposiciones, { clave: `D${numero}`, numero, fecha: disp.fecha, monto: importeCanonico(m)!, inicioCalendario: disp.inicio || disp.fecha, diaCorte: corte, numeroPeriodos: n, periodos: null }] }))
    setDisp({ fecha: '', monto: '', inicio: '', corte: '25', periodos: '12' })
    setAviso(null)
  }

  return (
    <section id="seccion-condiciones" aria-labelledby="t-condiciones" className="scroll-mt-24">
      <Tile
        title={<span id="t-condiciones">{anterior ? `Modificar condiciones · propuesta de v${nuevaVersion}` : 'Configurar condiciones del contrato DEMO'}</span>}
        icon="tune"
        actions={
          !anterior && (
            <Button
              variant="tonal"
              size="small"
              icon="auto_fix_high"
              disabled={soloLectura}
              onClick={() => {
                setCfg(configuracionDemoPara(credito))
                setAviso({ tono: 'ok', texto: 'Condiciones, sobretasa, disposiciones y calendario rellenados con datos DEMO. Revísalos y confirma el contrato; nada se guarda hasta entonces.' })
              }}
            >
              Rellenar con datos demo
            </Button>
          )
        }
        subtitle={anterior ? `Borrador basado en la v${anterior.version}. Al registrarlo se crea la v${nuevaVersion}; la v${anterior.version} y los cálculos guardados no cambian.` : 'Borrador de configuración: se confirma como contrato DEMO v1. Las fórmulas son plantillas seguras; no se escribe código.'}
      >
        <div className="flex flex-col gap-6">
          <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" disabled={soloLectura}>
            <legend className="mb-2 text-sm font-medium">Regla de intereses y amortización</legend>
            <Select label="Tipo de tasa" value={c.tipoTasa} onChange={(e) => cond({ tipoTasa: e.target.value as 'variable' | 'fija' })}>
              <option value="variable">Variable: TIIE 28 simulada + sobretasa</option>
              <option value="fija">Fija</option>
            </Select>
            {c.tipoTasa === 'fija' && <TextField label="Tasa fija anual (%)" inputMode="decimal" value={c.tasaFija ?? ''} onChange={(e) => cond({ tasaFija: e.target.value.trim() || null })} />}
            <Select label="Plantilla de intereses" value={c.plantilla} onChange={(e) => cond({ plantilla: e.target.value as typeof c.plantilla })}>
              {Object.entries(ETIQUETA_PLANTILLA).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
            <Select label="Convención de días" value={c.convencionDias} onChange={(e) => cond({ convencionDias: e.target.value as typeof c.convencionDias })}>
              {Object.entries(ETIQUETA_CONVENCION).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
            <Select label="Esquema de amortización" value={c.esquema} onChange={(e) => cond({ esquema: e.target.value as typeof c.esquema })}>
              {Object.entries(ETIQUETA_ESQUEMA).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
            <Select label="Si un periodo cruza un cambio de sobretasa" value={c.politicaVigencia} onChange={(e) => cond({ politicaVigencia: e.target.value as typeof c.politicaVigencia })}>
              {Object.entries(ETIQUETA_POLITICA).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
            <dl className="contents">
              <Dato k="Redondeo">Una sola vez al final, a dos decimales, mitad lejos de cero (ROUND).</Dato>
              <Dato k="Fórmula de la plantilla">Interés = Saldo inicial × (Tasa anual / 100) × Días / {c.plantilla === 'interes-simple-act-365' ? 365 : 360}</Dato>
            </dl>
          </fieldset>

          {c.tipoTasa === 'variable' && (
            <fieldset className="flex flex-col gap-3" disabled={soloLectura}>
              <legend className="mb-1 text-sm font-medium">Sobretasas y vigencias</legend>
              <TablaSobretasas tramos={c.sobretasas} alQuitar={(id) => cond({ sobretasas: c.sobretasas.filter((t) => t.id !== id) })} />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <TextField label="Sobretasa (puntos porcentuales)" inputMode="decimal" value={tramo.valor} onChange={(e) => setTramo((x) => ({ ...x, valor: e.target.value }))} />
                <TextField label="Vigente desde" type="date" placeholder="aaaa-mm-dd" value={tramo.desde} onChange={(e) => setTramo((x) => ({ ...x, desde: e.target.value }))} />
                <TextField label="Motivo o referencia" value={tramo.motivo} onChange={(e) => setTramo((x) => ({ ...x, motivo: e.target.value }))} />
                <Button variant="tonal" icon="add" onClick={agregarTramo} className="self-center">
                  Agregar sobretasa
                </Button>
              </div>
            </fieldset>
          )}

          <fieldset className="flex flex-col gap-3" disabled={soloLectura} id="seccion-disposiciones">
            <legend className="mb-1 text-sm font-medium">Disposiciones y calendario</legend>
            {cfg.disposiciones.map((d) => (
              <div key={d.clave} className="flex flex-col gap-2 rounded-nested border border-outline-variant p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Text variant="title-small" as="h4">
                    Disposición {d.clave} · {fecha(d.fecha)} · {monto(d.monto)} · {d.numeroPeriodos} amortizaciones · corte día {d.diaCorte}
                  </Text>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="tonal"
                      size="small"
                      icon="calendar_month"
                      onClick={() => setDisposicion(d.clave, (x) => ({ ...x, periodos: generarPeriodos(x.inicioCalendario, x.diaCorte, x.numeroPeriodos) }))}
                      aria-label={`${d.periodos ? 'Regenerar' : 'Generar'} calendario DEMO de ${d.clave}`}
                    >
                      {d.periodos ? 'Regenerar calendario DEMO' : 'Generar calendario DEMO'}
                    </Button>
                    {d.numero === cfg.disposiciones.length && (
                      <Button variant="text" size="small" icon="delete" onClick={() => setCfg((x) => ({ ...x, disposiciones: x.disposiciones.slice(0, -1) }))}>
                        Quitar
                      </Button>
                    )}
                  </div>
                </div>
                <Text variant="body-small" color="on-surface-variant">
                  Convención de generación: el primer periodo inicia el {fecha(d.inicioCalendario)}; cada periodo termina en la primera fecha con día {d.diaCorte} posterior a su inicio; pago = fin del periodo; fecha de referencia de la tasa = día natural anterior al inicio (ajustable por periodo). Sin ajustes por días inhábiles.
                </Text>
                {d.periodos ? (
                  <TablaCalendario cfg={cfg} d={d} tasas={estado.tasas} editable={!soloLectura} alCambiarReferencia={(n, f) => setDisposicion(d.clave, (x) => ({ ...x, periodos: x.periodos!.map((p) => (p.numero === n ? { ...p, fechaReferenciaTasa: f } : p)) }))} />
                ) : (
                  <InlineNotice tone="info">Disposición sin calendario: genera el calendario DEMO para ver periodos, fechas y amortizaciones previstas.</InlineNotice>
                )}
              </div>
            ))}
            {cfg.disposiciones.length < credito.numeroDisposiciones && (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
                <TextField label="Fecha de disposición" type="date" placeholder="aaaa-mm-dd" value={disp.fecha} onChange={(e) => setDisp((x) => ({ ...x, fecha: e.target.value }))} />
                <TextField label="Monto dispuesto (MXN)" inputMode="decimal" value={disp.monto} onChange={(e) => setDisp((x) => ({ ...x, monto: e.target.value }))} />
                <TextField label="Inicio del calendario" type="date" placeholder="aaaa-mm-dd" supportingText="Por omisión, la fecha de disposición." value={disp.inicio} onChange={(e) => setDisp((x) => ({ ...x, inicio: e.target.value }))} />
                <TextField label="Día de corte (1 a 28)" type="number" min={1} max={28} value={disp.corte} onChange={(e) => setDisp((x) => ({ ...x, corte: e.target.value }))} />
                <TextField label="Número de amortizaciones" type="number" min={1} max={480} value={disp.periodos} onChange={(e) => setDisp((x) => ({ ...x, periodos: e.target.value }))} />
                <Button variant="tonal" icon="add" onClick={agregarDisposicion} className="self-center">
                  Agregar disposición
                </Button>
              </div>
            )}
          </fieldset>

          <ListaProblemas problemas={problemas} />
          {anterior && impacto.length > 0 && (
            <InlineNotice tone="warning" title="Periodos que requieren recálculo si se registra esta versión">
              <ul className="list-disc pl-5">
                {impacto.slice(0, 24).map((x) => (
                  <li key={`${x.disposicion}-${x.mes}`}>
                    {x.disposicion} · {nombreMes(x.mes)}: {x.cambios.join(', ')}
                    {x.conRevision ? ' · tiene revisión guardada (quedará desactualizada, no se modifica)' : ''}
                    {x.conAplicacion ? ' · tiene amortización aplicada (la proyección posterior quedará desactualizada)' : ''}
                  </li>
                ))}
              </ul>
            </InlineNotice>
          )}
          {anterior && <TextField label={`Motivo del cambio respecto de v${anterior.version}`} required fullWidth value={motivo} onChange={(e) => setMotivo(e.target.value)} supportingText="Obligatorio: la versión anterior se conserva sin cambios." />}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="filled"
              icon="verified"
              disabled={soloLectura}
              onClick={() => {
                const r = alConfirmar(cfg, anterior ? motivo : null)
                setAviso(r ? { tono: 'error', texto: r } : { tono: 'ok', texto: `Contrato DEMO v${nuevaVersion} registrado.` })
              }}
            >
              {anterior ? `Registrar versión contractual v${nuevaVersion}` : 'Confirmar contrato DEMO v1'}
            </Button>
            <Button
              variant="outlined"
              icon="save"
              disabled={soloLectura}
              onClick={() => {
                const r = alGuardar(cfg)
                setAviso(r ? { tono: 'error', texto: r } : { tono: 'ok', texto: 'Borrador guardado en este navegador.' })
              }}
            >
              Guardar borrador
            </Button>
            {tieneBorrador && (
              <Button
                variant="text"
                icon="undo"
                disabled={soloLectura}
                onClick={() => {
                  alDescartar()
                  setCfg(structuredClone(base))
                  setAviso({ tono: 'ok', texto: 'Borrador descartado.' })
                }}
              >
                Descartar borrador
              </Button>
            )}
            {aviso && (
              <Text variant="body-small" role="status" className={aviso.tono === 'error' ? 'text-error' : ''}>
                {aviso.texto}
              </Text>
            )}
          </div>
        </div>
      </Tile>
    </section>
  )
}

export function TablaSobretasas({ tramos, alQuitar }: { tramos: ConfiguracionDemo['condiciones']['sobretasas']; alQuitar?: (id: string) => void }) {
  if (!tramos.length) return <InlineNotice tone="warning">Sin sobretasas: registra al menos la sobretasa inicial del contrato DEMO con su fecha de vigencia.</InlineNotice>
  return (
    <div {...desplazable('Sobretasas y vigencias')}>
      <table className="w-full min-w-[36rem] border-collapse text-[13px]">
        <caption className="ds-visually-hidden">Sobretasas y vigencias</caption>
        <thead>
          <tr className="border-b border-divider-tabla">
            <th scope="col" className={th}>Sobretasa</th>
            <th scope="col" className={th}>Vigente desde</th>
            <th scope="col" className={th}>Vigente hasta (derivado)</th>
            <th scope="col" className={th}>Motivo</th>
            <th scope="col" className={th}>Versión</th>
            {alQuitar && <th scope="col" className={th}><span className="ds-visually-hidden">Acción</span></th>}
          </tr>
        </thead>
        <tbody>
          {tramosConVigencia(tramos).map((t) => (
            <tr key={t.id} className="border-b border-divider-tabla">
              <th scope="row" className={`${td} text-left font-medium`}>{t.valor} pp</th>
              <td className={td}>{fecha(t.vigenteDesde)}</td>
              <td className={td}>{t.vigenteHasta ? fecha(t.vigenteHasta) : 'Sin término'}</td>
              <td className={td}>{t.motivo}</td>
              <td className={td}>{t.registradoEnVersion ? `v${t.registradoEnVersion}` : 'Borrador'}</td>
              {alQuitar && (
                <td className={td}>
                  <Button variant="text" size="small" icon="delete" onClick={() => alQuitar(t.id)} aria-label={`Quitar sobretasa desde ${t.vigenteDesde}`}>
                    Quitar
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Calendario de una disposición: fechas, días, tasa aplicable y amortización prevista. */
export function TablaCalendario({ cfg, d, tasas, editable, alCambiarReferencia }: {
  cfg: ConfiguracionDemo
  d: DisposicionDemo
  tasas: EstadoSimulacion['tasas']
  editable: boolean
  alCambiarReferencia?: (numero: number, fecha: string) => void
}) {
  const saldos = saldosPrevistos(cfg.condiciones, d)
  return (
    <div {...desplazable(`Calendario DEMO de la disposición ${d.clave}`)}>
      <table className="w-full min-w-[64rem] border-collapse text-[13px]">
        <caption className="ds-visually-hidden">Calendario DEMO de la disposición {d.clave}</caption>
        <thead>
          <tr className="border-b border-divider-tabla">
            <th scope="col" className={th}>Periodo</th>
            <th scope="col" className={th}>Mes operativo</th>
            <th scope="col" className={th}>Inicio</th>
            <th scope="col" className={th}>Fin</th>
            <th scope="col" className={th}>Días</th>
            <th scope="col" className={th}>Pago</th>
            <th scope="col" className={th}>Fecha de referencia de la tasa</th>
            <th scope="col" className={th}>Tasa aplicable</th>
            <th scope="col" className={`${th} text-right`}>Saldo inicial previsto</th>
            <th scope="col" className={`${th} text-right`}>Amortización prevista</th>
            <th scope="col" className={`${th} text-right`}>Saldo posterior previsto</th>
          </tr>
        </thead>
        <tbody>
          {d.periodos!.map((p) => {
            const t = resolverTasaDemo(tasas, cfg.condiciones, p.fechaReferenciaTasa)
            const s = resolverSobretasaDemo(cfg.condiciones, p)
            const tasa =
              cfg.condiciones.tipoTasa === 'fija'
                ? `Fija ${cfg.condiciones.tasaFija ?? '—'} %`
                : `${t.estado === 'encontrada' ? `TIIE ${t.tasa.valor} %` : 'TIIE faltante'} + ${s.estado === 'encontrada' ? `${s.valor} pp` : s.estado === 'cruza' ? 'sobretasa por definir (cruza cambio)' : 'sin sobretasa'}`
            return (
              <tr key={p.numero} className="border-b border-divider-tabla">
                <th scope="row" className={`${td} text-left font-medium`}>{p.numero}</th>
                <td className={td}>{nombreMes(mesDePeriodo(p))}</td>
                <td className={td}>{fechaCorta(p.inicio)}</td>
                <td className={td}>{fechaCorta(p.fin)}</td>
                <td className={td}>{contarDias(p.inicio, p.fin, cfg.condiciones.convencionDias)}</td>
                <td className={td}>{fechaCorta(p.fechaPago)}</td>
                <td className={td}>
                  {editable && alCambiarReferencia && cfg.condiciones.tipoTasa === 'variable' ? (
                    <input
                      type="date"
                      className="rounded border border-outline-variant bg-transparent px-1 py-0.5"
                      value={p.fechaReferenciaTasa}
                      aria-label={`Fecha de referencia de la tasa del periodo ${p.numero} de ${d.clave}`}
                      onChange={(e) => e.target.value && alCambiarReferencia(p.numero, e.target.value)}
                    />
                  ) : cfg.condiciones.tipoTasa === 'fija' ? (
                    'No aplica'
                  ) : (
                    fechaCorta(p.fechaReferenciaTasa)
                  )}
                </td>
                <td className={td}>{tasa}</td>
                <td className={`${td} text-right`}>{monto(saldos?.[p.numero - 1]?.inicial)}</td>
                <td className={`${td} text-right`}>{monto(saldos?.[p.numero - 1]?.capital)}</td>
                <td className={`${td} text-right`}>{monto(saldos?.[p.numero - 1]?.posterior)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <Text variant="body-small" color="on-surface-variant" className="pt-2">
        Saldos previstos bajo el supuesto de aplicar la amortización prevista de cada periodo. El saldo de operación de cada mes sale solo de las aplicaciones simuladas explícitas.
      </Text>
    </div>
  )
}

/** Contrato DEMO vigente (solo lectura) con acceso a «Modificar condiciones». */
function VistaContrato({ credito, version, estado, soloLectura, alModificar }: { credito: CreditoDemo; version: VersionContratoDemo; estado: EstadoSimulacion; soloLectura: boolean; alModificar: () => void }) {
  const c = version.configuracion.condiciones
  return (
    <>
      <section id="seccion-condiciones" aria-labelledby="t-condiciones" className="scroll-mt-24">
        <Tile
          title={<span id="t-condiciones">Condiciones financieras · contrato DEMO v{version.version}</span>}
          icon="tune"
          subtitle="Estas condiciones alimentan directamente el cálculo mensual. Cualquier cambio crea una nueva versión contractual; las anteriores y los cálculos guardados no se modifican."
          actions={
            <Button variant="tonal" size="small" icon="edit" onClick={alModificar} disabled={soloLectura}>
              Modificar condiciones
            </Button>
          }
        >
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <Dato k="Tasa de referencia">{c.tipoTasa === 'variable' ? 'TIIE 28 simulada (catálogo DEMO)' : `Tasa fija ${c.tasaFija} % anual`}</Dato>
            <Dato k="Regla de cálculo" nota={`Registrada en v${version.procedencia.reglaIntereses} · simulada para demostración`}>{ETIQUETA_PLANTILLA[c.plantilla]}</Dato>
            <Dato k="Convención de días">{ETIQUETA_CONVENCION[c.convencionDias]}</Dato>
            <Dato k="Base financiera">{c.plantilla === 'interes-simple-act-365' ? '365' : '360'} días</Dato>
            <Dato k="Redondeo">Una vez al final, 2 decimales, mitad lejos de cero</Dato>
            <Dato k="Esquema de amortización" nota={`Registrado en v${version.procedencia.amortizacion}`}>{ETIQUETA_ESQUEMA[c.esquema]}</Dato>
            <Dato k="Cambio de sobretasa dentro de un periodo">{ETIQUETA_POLITICA[c.politicaVigencia]}</Dato>
          </dl>
          {c.tipoTasa === 'variable' && (
            <div className="mt-4 flex flex-col gap-2">
              <Text variant="title-small" as="h4">Sobretasas y vigencias</Text>
              <TablaSobretasas tramos={c.sobretasas} />
            </div>
          )}
        </Tile>
      </section>
      <section id="seccion-disposiciones" aria-labelledby="t-disposiciones" className="scroll-mt-24">
        <Tile title={<span id="t-disposiciones">Disposiciones y calendario</span>} icon="calendar_month">
          <div className="flex flex-col gap-4">
            {version.configuracion.disposiciones.map((d) => (
              <div key={d.clave} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Text variant="title-small" as="h4">
                    Disposición {d.clave} · {fecha(d.fecha)} · {monto(d.monto)} · saldo inicial {monto(d.monto)} · {d.numeroPeriodos} periodos ({fecha(d.periodos?.[0]?.inicio)} a {fecha(d.periodos?.at(-1)?.fin)})
                  </Text>
                  <Button variant="text" size="small" icon="event_repeat" href={hrefOperacionDemo(credito.id, { disposicion: d.clave, mes: d.periodos?.[0] ? mesDePeriodo(d.periodos[0]) : null })}>
                    Operar {d.clave}
                  </Button>
                </div>
                {d.periodos ? <TablaCalendario cfg={version.configuracion} d={d} tasas={estado.tasas} editable={false} /> : <InlineNotice tone="warning">Disposición sin calendario.</InlineNotice>}
              </div>
            ))}
          </div>
        </Tile>
      </section>
    </>
  )
}

function CatalogoTasas({ estado, cfg, fechasRequeridas, soloLectura, alRegistrar }: {
  estado: EstadoSimulacion
  cfg: ConfiguracionDemo | null
  fechasRequeridas: string[]
  soloLectura: boolean
  alRegistrar: (fecha: string, valor: string, motivo: string | null) => string | null
}) {
  const [f, setF] = useState({ fecha: '', valor: '', motivo: '' })
  const [aviso, setAviso] = useState<{ tono: 'ok' | 'error'; texto: string } | null>(null)
  const existe = estado.tasas.some((t) => t.fecha === f.fecha)
  const faltantes = cfg?.condiciones.tipoTasa === 'variable' ? fechasRequeridas.filter((x) => resolverTasaDemo(estado.tasas, cfg.condiciones, x).estado !== 'encontrada') : []
  const tasas = [...estado.tasas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.version - b.version)
  return (
    <section id="seccion-tasas" aria-labelledby="t-tasas" className="scroll-mt-24">
      <Tile title={<span id="t-tasas">Tasas de referencia · TIIE simuladas</span>} icon="percent" subtitle={`${FUENTE_TIIE_SIMULADA} Catálogo compartido por los créditos DEMO de este navegador. No son valores de Banxico ni se consultan en línea.`}>
        <div className="flex flex-col gap-4">
          {cfg?.condiciones.tipoTasa === 'variable' && fechasRequeridas.length > 0 && (
            <div className="flex flex-col gap-1">
              <Text variant="title-small" as="h4">Fechas de referencia que pide el calendario</Text>
              <ul className="flex flex-wrap gap-2">
                {fechasRequeridas.slice(0, 36).map((x) => {
                  const ok = resolverTasaDemo(estado.tasas, cfg.condiciones, x).estado === 'encontrada'
                  return (
                    <li key={x}>
                      <Tag label={`${fechaCorta(x)} · ${ok ? 'configurada' : 'falta'}`} icon={ok ? 'check' : 'error'} tone={ok ? 'info' : 'warning'} />
                    </li>
                  )
                })}
              </ul>
              <Text variant="body-small" color="on-surface-variant">Si falta una fecha, el cálculo de ese periodo se bloquea: no se usa la TIIE de otro periodo, la última disponible ni un promedio.</Text>
            </div>
          )}
          <form
            className="grid grid-cols-1 gap-3 md:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault()
              const r = alRegistrar(f.fecha, f.valor, existe ? f.motivo : null)
              if (r) setAviso({ tono: 'error', texto: r })
              else {
                setAviso({ tono: 'ok', texto: `TIIE simulada del ${fechaCorta(f.fecha)} registrada.` })
                setF({ fecha: '', valor: '', motivo: '' })
              }
            }}
          >
            <TextField label="Fecha de referencia" type="date" placeholder="aaaa-mm-dd" value={f.fecha} onChange={(e) => setF((x) => ({ ...x, fecha: e.target.value }))} disabled={soloLectura} />
            <TextField label="TIIE 28 simulada (% anual)" inputMode="decimal" value={f.valor} onChange={(e) => setF((x) => ({ ...x, valor: e.target.value }))} disabled={soloLectura} />
            {existe && <TextField label="Motivo de la corrección" value={f.motivo} onChange={(e) => setF((x) => ({ ...x, motivo: e.target.value }))} supportingText="La versión anterior se conserva." />}
            <div className="flex flex-wrap items-center gap-2 self-center">
              <Button type="submit" variant="tonal" icon="add" disabled={soloLectura}>
                {existe ? 'Registrar corrección de la tasa' : 'Registrar TIIE simulada'}
              </Button>
              <Button
                variant="text"
                icon="auto_fix_high"
                disabled={soloLectura || faltantes.length === 0}
                onClick={() => {
                  const t = tiieDemoPara(faltantes)
                  if (!t) return
                  setF({ fecha: t.fecha, valor: t.valor, motivo: '' })
                  setAviso({ tono: 'ok', texto: `Rellenado con la siguiente fecha sin tasa (${fechaCorta(t.fecha)}) y un valor ficticio ${t.delEscenario ? 'del escenario DEMO' : 'sugerido'}. Pulsa «Registrar TIIE simulada» para guardarlo.` })
                }}
              >
                Rellenar con datos demo
              </Button>
            </div>
          </form>
          {aviso && (
            <Text variant="body-small" role="status" className={aviso.tono === 'error' ? 'text-error' : ''}>
              {aviso.texto}
            </Text>
          )}
          {tasas.length > 0 ? (
            <div {...desplazable('Catálogo de TIIE simuladas')}>
              <table className="w-full min-w-[40rem] border-collapse text-[13px]">
                <caption className="ds-visually-hidden">Catálogo de TIIE simuladas</caption>
                <thead>
                  <tr className="border-b border-divider-tabla">
                    <th scope="col" className={th}>Fecha de referencia</th>
                    <th scope="col" className={th}>TIIE 28 simulada</th>
                    <th scope="col" className={th}>Versión</th>
                    <th scope="col" className={th}>Fuente</th>
                    <th scope="col" className={th}>Capturada (hora local)</th>
                    <th scope="col" className={th}>Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {tasas.map((t) => (
                    <tr key={t.id} className="border-b border-divider-tabla">
                      <th scope="row" className={`${td} text-left font-medium`}>{fechaCorta(t.fecha)}</th>
                      <td className={td}>{t.valor} %</td>
                      <td className={td}>v{t.version}</td>
                      <td className={td}>{t.fuente}</td>
                      <td className={td}>{fechaLocal(t.capturadaEn)}</td>
                      <td className={td}>{t.motivo ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <InlineNotice tone="info">Catálogo vacío. Registra las TIIE simuladas para las fechas de referencia del calendario.</InlineNotice>
          )}
        </div>
      </Tile>
    </section>
  )
}

function HistorialCondiciones({ credito, versiones }: { credito: CreditoDemo; versiones: VersionContratoDemo[] }) {
  return (
    <section id="seccion-historial" aria-labelledby="t-historial" className="scroll-mt-24">
      <Tile title={<span id="t-historial">Historial de condiciones</span>} icon="history" subtitle="Versiones contractuales DEMO inmutables. Los cálculos guardados referencian la versión con la que se hicieron.">
        {versiones.length === 0 ? (
          <InlineNotice tone="info">Sin versiones: el contrato DEMO aún está en borrador.</InlineNotice>
        ) : (
          <div {...desplazable(`Versiones contractuales de ${credito.id}`)}>
            <table className="w-full min-w-[44rem] border-collapse text-[13px]">
              <caption className="ds-visually-hidden">Versiones contractuales de {credito.id}</caption>
              <thead>
                <tr className="border-b border-divider-tabla">
                  <th scope="col" className={th}>Versión</th>
                  <th scope="col" className={th}>Registrada (hora local)</th>
                  <th scope="col" className={th}>Motivo</th>
                  <th scope="col" className={th}>Sobretasas vigentes</th>
                  <th scope="col" className={th}>Procedencia</th>
                </tr>
              </thead>
              <tbody>
                {versiones.map((v) => (
                  <tr key={v.id} className="border-b border-divider-tabla">
                    <th scope="row" className={`${td} text-left font-medium`}>v{v.version}{v === versiones[0] ? ' (vigente)' : ''}</th>
                    <td className={td}>{fechaLocal(v.creadoEn)}</td>
                    <td className={td}>{v.motivo ?? 'Contrato DEMO inicial'}</td>
                    <td className={td}>
                      {v.configuracion.condiciones.tipoTasa === 'fija'
                        ? `Tasa fija ${v.configuracion.condiciones.tasaFija} %`
                        : tramosConVigencia(v.configuracion.condiciones.sobretasas)
                            .map((t) => `${t.valor} pp desde ${fechaCorta(t.vigenteDesde)}`)
                            .join(' · ')}
                    </td>
                    <td className={td}>
                      regla v{v.procedencia.reglaIntereses} · amortización v{v.procedencia.amortizacion} · {Object.entries(v.procedencia.disposiciones).map(([k, n]) => `${k} v${n}`).join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Tile>
    </section>
  )
}

function Documentos({ documentos, soloLectura, alRegistrar }: { documentos: DocumentoContrato[]; soloLectura: boolean; alRegistrar: (d: { tipo: DocumentoContrato['tipo']; descripcion: string; archivo: ReturnType<typeof documentoDe> }) => string | null }) {
  const [tipo, setTipo] = useState<DocumentoContrato['tipo']>('contrato')
  const [descripcion, setDescripcion] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  return (
    <section id="seccion-documentos" aria-labelledby="t-documentos" className="scroll-mt-24">
      <Tile title={<span id="t-documentos">Documentos</span>} icon="description" subtitle="Referencia documental local. El archivo original no está almacenado: solo se conservan nombre, tipo y tamaño.">
        <div className="flex flex-col gap-3">
          {documentos.length > 0 ? (
            <ul className="flex flex-col gap-1 text-[13px]">
              {documentos.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-2">
                  <Icon name="draft" size={18} className="text-on-surface-variant" />
                  <strong className="font-medium">{ETIQUETA_DOCUMENTO[d.tipo]}</strong> · {d.descripcion}
                  {d.archivo ? ` · ${d.archivo.nombre} (${d.archivo.tipo}, ${d.archivo.kb} KB) — archivo no almacenado` : ''} · registrado {fechaLocal(d.registradoEn)}
                </li>
              ))}
            </ul>
          ) : (
            <Text variant="body-small" color="on-surface-variant">Sin documentos referenciados.</Text>
          )}
          <form
            className="grid grid-cols-1 gap-3 md:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault()
              const r = alRegistrar({ tipo, descripcion, archivo: documentoDe(archivo) })
              setAviso(r ?? 'Referencia documental local registrada. El archivo original no está almacenado.')
              if (!r) setDescripcion('')
            }}
          >
            <Select label="Tipo de documento" value={tipo} onChange={(e) => setTipo(e.target.value as DocumentoContrato['tipo'])}>
              {Object.entries(ETIQUETA_DOCUMENTO).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
            <TextField label="Descripción del documento" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} disabled={soloLectura} />
            <label className="flex flex-col gap-1 text-[13px]">
              Archivo local (opcional, no se almacena)
              <input type="file" accept="application/pdf" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} disabled={soloLectura} />
            </label>
            <Button type="submit" variant="tonal" icon="attach_file" disabled={soloLectura} className="self-center">
              Registrar referencia
            </Button>
          </form>
          {aviso && <Text variant="body-small" role="status">{aviso}</Text>}
        </div>
      </Tile>
    </section>
  )
}
