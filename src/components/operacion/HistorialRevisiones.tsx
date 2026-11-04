import { useId, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, Icon, Tag, Text, TextField } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { InlineNotice } from '@/components/ui/States'
import { construirSnapshot, type EntradaSnapshot } from '@/data/operacion/calculo/snapshot'
import type { ContextoFinanciero } from '@/data/operacion/calculo/tipos'
import { compararVersiones } from '@/data/operacion/historial/comparar'
import { motivoNoGuardable, repositorioLocal, type EvidenciasVersion, type RepositorioHistorial, type ResultadoGuardado } from '@/data/operacion/historial/repositorio'
import { AUTOR_LOCAL, ETIQUETA_OBSERVACION, casoIdDe, claveEvidencia, type EventoRevision, type ReferenciaEvidencia, type TipoObservacion, type VersionTecnica } from '@/data/operacion/historial/tipos'
import { etiquetaFecha, formatearDiferencia, formatearImporte } from '@/utils/insumos'

export interface DocumentoSeleccionado {
  nombre: string
  tipo: string
  kb: number
}

const PARAM_VERSION = 'version'
const PARAM_COMPARAR = 'comparar'
const fechaLocal = (iso: string) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
const monto = (v: string | null) => (v === null ? '—' : formatearImporte(v))
const th = 'py-2 pr-3 text-xs font-medium text-on-surface-variant'
const td = 'py-2 pr-3 tabular-nums'

const ETIQUETA_EVENTO: Record<EventoRevision['tipo'], string> = {
  'version-guardada': 'Versión técnica guardada',
  'nueva-version': 'Nueva versión (corrección)',
  observacion: 'Observación',
  'seguimiento-sin-calculo': 'Seguimiento de caso sin cálculo',
  'evidencia-referenciada': 'Referencia de evidencia agregada',
}

const textoEvidencia = (e: ReferenciaEvidencia) =>
  `${e.descripcion}${e.nombre ? `: ${e.nombre}` : ''}${e.tipoArchivo ? ` · ${e.tipoArchivo}` : ''}${e.tamanoKb !== null ? ` · ${e.tamanoKb} KB` : ''}${e.estado === 'archivo-no-almacenado' ? ' — Referencia al documento, archivo no almacenado.' : ''}`

/** Referencia de evidencia posterior: solo metadatos; no cambia la versión ni sus huellas. */
function FormularioEvidencia({ documento, onRegistrar }: { documento: DocumentoSeleccionado | null; onRegistrar: (e: ReferenciaEvidencia) => ResultadoGuardado }) {
  const [descripcion, setDescripcion] = useState('')
  const [nombre, setNombre] = useState('')
  const [usarDocumento, setUsarDocumento] = useState(false)
  const [aviso, setAviso] = useState<{ tono: 'success' | 'error'; texto: string } | null>(null)
  const id = useId()
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(ev) => {
        ev.preventDefault()
        const e: ReferenciaEvidencia =
          usarDocumento && documento
            ? { tipo: 'documento-local', descripcion: descripcion.trim(), nombre: documento.nombre, tipoArchivo: documento.tipo, tamanoKb: documento.kb, estado: 'archivo-no-almacenado' }
            : { tipo: 'referencia-documental', descripcion: descripcion.trim(), nombre: nombre.trim() || null, tipoArchivo: null, tamanoKb: null, estado: 'referencia' }
        const r = onRegistrar(e)
        if (r.estado === 'evento-registrado') {
          setDescripcion('')
          setNombre('')
          setAviso({ tono: 'success', texto: 'Se agregó una referencia documental a esta versión. El cálculo y su huella financiera no se modificaron.' })
        } else if (r.estado === 'evidencia-duplicada') setAviso({ tono: 'error', texto: 'Esa referencia ya está registrada en esta versión.' })
        else setAviso({ tono: 'error', texto: 'motivo' in r ? r.motivo : 'No se registró.' })
      }}
    >
      <TextField label="Descripción de la evidencia" fullWidth required value={descripcion} onChange={(e) => setDescripcion(e.target.value)} supportingText="Se guarda solo una referencia local (3 a 300 caracteres); no se sube ningún archivo." />
      {!usarDocumento && <TextField label="Nombre o ubicación del documento (opcional)" fullWidth value={nombre} onChange={(e) => setNombre(e.target.value)} />}
      {documento && (
        <label htmlFor={id} className="flex items-center gap-2 text-[13px]">
          <input id={id} type="checkbox" checked={usarDocumento} onChange={(e) => setUsarDocumento(e.target.checked)} />
          Usar el documento seleccionado en «Documento bancario»: {documento.nombre} (archivo no almacenado)
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="tonal" size="small" icon="attach_file">
          Agregar referencia de evidencia
        </Button>
        {aviso && (
          <Text variant="body-small" role="status" className={aviso.tono === 'error' ? 'text-error' : 'text-on-surface-variant'}>
            {aviso.texto}
          </Text>
        )}
      </div>
    </form>
  )
}

/** Formulario de observación técnica. No modifica el snapshot: solo agrega un evento. */
function FormularioObservacion({ onRegistrar, etiquetaBoton = 'Registrar observación' }: { onRegistrar: (o: { tipo: TipoObservacion; descripcion: string; referencia: string }) => ResultadoGuardado; etiquetaBoton?: string }) {
  const [tipo, setTipo] = useState<TipoObservacion>('observacion-general')
  const [descripcion, setDescripcion] = useState('')
  const [referencia, setReferencia] = useState('')
  const [aviso, setAviso] = useState<{ tono: 'success' | 'error'; texto: string } | null>(null)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        const r = onRegistrar({ tipo, descripcion, referencia })
        if (r.estado === 'evento-registrado') {
          setDescripcion('')
          setReferencia('')
          setAviso({ tono: 'success', texto: 'Observación registrada en el historial local.' })
        } else setAviso({ tono: 'error', texto: 'motivo' in r ? r.motivo : 'No se registró.' })
      }}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Select label="Tipo de observación" value={tipo} onChange={(e) => setTipo(e.target.value as TipoObservacion)} fullWidth>
          {Object.entries(ETIQUETA_OBSERVACION).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <TextField label="Referencia de evidencia (opcional)" fullWidth value={referencia} onChange={(e) => setReferencia(e.target.value)} supportingText="Texto libre; no adjunta archivos." />
      </div>
      <TextField
        label="Descripción"
        multiline
        rows={3}
        fullWidth
        required
        value={descripcion}
        onChange={(e) => setDescripcion(e.target.value)}
        supportingText={`Autor: ${AUTOR_LOCAL}.`}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="tonal" size="small" icon="add_comment">
          {etiquetaBoton}
        </Button>
        {aviso && (
          <Text variant="body-small" role="status" className={aviso.tono === 'error' ? 'text-error' : 'text-on-surface-variant'}>
            {aviso.texto}
          </Text>
        )}
      </div>
    </form>
  )
}

function Eventos({ eventos }: { eventos: EventoRevision[] }) {
  if (eventos.length === 0) return <Text variant="body-small" color="on-surface-variant">Sin eventos registrados.</Text>
  return (
    <ol className="flex flex-col gap-2 border-l border-outline-variant pl-4 text-[13px]" aria-label="Bitácora técnica local">
      {[...eventos].reverse().map((e) => (
        <li key={e.id}>
          <span className="font-medium">{ETIQUETA_EVENTO[e.tipo]}</span>
          {e.tipoObservacion && <span> · {ETIQUETA_OBSERVACION[e.tipoObservacion]}</span>}
          <span className="text-on-surface-variant"> · {fechaLocal(e.creadoEn)} · {e.autor}</span>
          <span className="block">{e.descripcion}</span>
          {e.referenciaEvidencia && <span className="block text-on-surface-variant">Referencia: {e.referenciaEvidencia} (archivo no almacenado)</span>}
          {e.evidencia && <span className="block text-on-surface-variant">{textoEvidencia(e.evidencia)}</span>}
        </li>
      ))}
    </ol>
  )
}

function Dato({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-on-surface-variant">{k}</dt>
      <dd className="break-words tabular-nums">{v}</dd>
    </div>
  )
}

const valorInsumo = (valor: string | null, unidad: string) =>
  valor === null ? '—' : unidad === 'MXN' ? formatearImporte(valor) : unidad === 'fecha' ? etiquetaFecha(valor) : unidad === 'porcentaje-anual' ? `${valor} %` : unidad === 'puntos-porcentuales' ? `${valor} pp` : `${valor} días`

/** Detalle de una versión guardada: solo lectura. */
function DetalleVersion({ v, versiones, eventos, evidencias, documento, onCerrar, onComparar, onObservar, onEvidencia }: {
  v: VersionTecnica
  versiones: VersionTecnica[]
  eventos: EventoRevision[]
  onCerrar: () => void
  onComparar: (otraId: string) => void
  onObservar: (o: { tipo: TipoObservacion; descripcion: string; referencia: string }) => ResultadoGuardado
  evidencias: EvidenciasVersion | null
  documento: DocumentoSeleccionado | null
  onEvidencia: (e: ReferenciaEvidencia) => ResultadoGuardado
}) {
  const s = v.snapshot
  const r = s.regla
  const otras = versiones.filter((x) => x.id !== v.id)
  const [otra, setOtra] = useState(otras.at(-1)?.id ?? '')
  const tituloId = useId()
  return (
    <section aria-labelledby={tituloId} className="flex flex-col gap-4 rounded-nested border border-outline-variant p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Text variant="title-medium" as="h4" id={tituloId}>
            Versión v{v.version} · solo lectura
          </Text>
          <Text variant="body-small" color="on-surface-variant">
            {s.naturaleza === 'documental' ? 'Referencia documental de prueba — no validada institucionalmente' : s.naturaleza === 'simulacion' ? 'Simulación DEMO — datos hipotéticos, no oficial' : 'Operación del prototipo'} ·{' '}
            {s.contexto.disposicion} · {s.contexto.periodoOperativo} · guardada localmente el {fechaLocal(v.creadoEn)}
          </Text>
        </div>
        <Button variant="text" size="small" icon="close" onClick={onCerrar}>
          Cerrar detalle
        </Button>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[13px] lg:grid-cols-4">
        <Dato k="Intereses Estado" v={monto(s.resultadoEstado.valor)} />
        <Dato k="Intereses banco" v={s.insumosBanco.intereses.disponibilidad === 'disponible' ? monto(s.insumosBanco.intereses.valor) : `No disponible (${s.insumosBanco.intereses.disponibilidad})`} />
        <Dato k="Diferencia (Estado − Banco)" v={s.comparacion.diferencia ? formatearDiferencia(s.comparacion.diferencia) : `Comparación no disponible (${s.comparacion.motivo})`} />
        <Dato k="Capital banco" v={<>{monto(s.insumosBanco.capital.valor)}{!s.simulacion && <span className="block text-[11px] text-on-surface-variant">Sin validación independiente</span>}</>} />
        {s.simulacion && (
          <>
            <Dato k="Capital previsto (calendario DEMO)" v={monto(s.simulacion.capitalPrevisto)} />
            <Dato k="Diferencia de capital (Estado − Banco)" v={s.simulacion.comparacionCapital.diferencia ? formatearDiferencia(s.simulacion.comparacionCapital.diferencia) : `Comparación no disponible (${s.simulacion.comparacionCapital.motivo})`} />
            <Dato k="Saldo inicial del periodo" v={<>{monto(s.simulacion.saldoInicial.valor)}<span className="block text-[11px] text-on-surface-variant">{s.simulacion.saldoInicial.origen === 'monto-dispuesto' ? 'Monto dispuesto' : s.simulacion.saldoInicial.origen === 'aplicacion-simulada' ? `Aplicación simulada ${s.simulacion.saldoInicial.aplicacionId}` : 'No disponible'}</span></>} />
            <Dato k="Saldo proyectado" v={<>{monto(s.simulacion.saldoProyectado)}<span className="block text-[11px] text-on-surface-variant">Supuesto: aplicar la amortización prevista</span></>} />
            <Dato k="Versión contractual DEMO" v={`v${s.simulacion.versionContrato} (regla v${s.simulacion.procedencia.reglaIntereses}, sobretasa ${s.simulacion.procedencia.sobretasa === null ? 'no aplica' : `v${s.simulacion.procedencia.sobretasa}`}, calendario v${s.simulacion.procedencia.calendario}, amortización v${s.simulacion.procedencia.amortizacion})`} />
            <Dato k="Periodo contractual" v={`${s.simulacion.periodo.numero} · ${etiquetaFecha(s.simulacion.periodo.inicio)} – ${etiquetaFecha(s.simulacion.periodo.fin)}`} />
          </>
        )}
      </dl>

      <div className="flex flex-col gap-1">
        <Text variant="title-small" as="h5">Datos utilizados</Text>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2 lg:grid-cols-3">
          {s.insumosEstado.map((i) => (
            <Dato
              key={i.id}
              k={i.id}
              v={
                <>
                  {valorInsumo(i.valor, i.unidad)}
                  {i.fechaReferencia && <span className="block text-[11px] text-on-surface-variant">Fecha de referencia: {etiquetaFecha(i.fechaReferencia)}</span>}
                  <span className="block text-[11px] text-on-surface-variant">{i.referencia ?? i.fuente}</span>
                </>
              }
            />
          ))}
          {s.resultadoArchivo && <Dato k="Resultado del archivo" v={<>{monto(s.resultadoArchivo.valor)}<span className="block text-[11px] text-on-surface-variant">{s.resultadoArchivo.referencia}</span></>} />}
        </dl>
      </div>

      {r && (
        <div className="flex flex-col gap-1 text-[13px]">
          <Text variant="title-small" as="h5">Regla y trazabilidad</Text>
          <span>
            {r.id} · versión {r.version} · base {r.baseDias} · días {r.convencionDias}
          </span>
          <code className="block overflow-x-auto rounded-nested bg-surface-container-high px-3 py-2 text-xs">{'formulaExcel' in r ? r.formulaExcel : r.formula}</code>
          {'fuenteConfiguracion' in r && <span>Configuración: {r.fuenteConfiguracion} · estado: simulada para demostración (no verificada en contrato real)</span>}
          <span>Redondeo: {r.redondeo.funcion}(…, {r.redondeo.decimales}), {r.redondeo.modo}. {r.redondeo.momento}</span>
          <span className="text-on-surface-variant">Evidencia: {r.evidencia.join(' · ')}</span>
          {s.contexto.ubicacionDocumental && (
            <span className="text-on-surface-variant">
              Ubicación: {s.contexto.ubicacionDocumental.archivo} / {s.contexto.ubicacionDocumental.hoja} / fila {s.contexto.ubicacionDocumental.fila}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1 text-[13px]">
        <Text variant="title-small" as="h5">Evidencias</Text>
        <span className="text-xs font-medium text-on-surface-variant">Registradas al crear la versión</span>
        <ul className="list-disc pl-5 text-on-surface-variant">
          {v.referenciasEvidencia.length === 0 && <li>Sin referencias.</li>}
          {v.referenciasEvidencia.map((e, i) => (
            <li key={i}>{textoEvidencia(e)}</li>
          ))}
        </ul>
        <span className="text-xs font-medium text-on-surface-variant">Incorporadas después</span>
        <ul className="list-disc pl-5 text-on-surface-variant">
          {(evidencias?.posteriores.length ?? 0) === 0 && <li>Ninguna.</li>}
          {evidencias?.posteriores.map((p) => (
            <li key={p.evento.id}>
              {textoEvidencia(p.evidencia)} <span className="whitespace-nowrap">(agregada localmente el {fechaLocal(p.evento.creadoEn)}; no verificada por SAFIN)</span>
            </li>
          ))}
        </ul>
        <FormularioEvidencia documento={documento} onRegistrar={onEvidencia} />
        <Text variant="title-small" as="h5" className="pt-2">Limitaciones</Text>
        <ul className="list-disc pl-5 text-on-surface-variant">
          {s.limitaciones.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        {v.motivoCambio && <span>Motivo del cambio respecto de la versión anterior: {v.motivoCambio}</span>}
      </div>

      <dl className="grid grid-cols-1 gap-2 text-[11px] text-on-surface-variant sm:grid-cols-3">
        <Dato k="Huella del cálculo" v={<span className="font-mono">{v.huellaCalculo}</span>} />
        <Dato k="Huella del comparativo" v={<span className="font-mono">{v.huellaComparativo}</span>} />
        <Dato k="Esquema · consistencia" v={`Snapshot ${s.schemaVersion} · contenido verificado al cargar (huella funcional, no firma)`} />
      </dl>

      <div className="flex flex-col gap-2">
        <Text variant="title-small" as="h5">Observaciones y bitácora</Text>
        <Eventos eventos={eventos.filter((e) => e.versionId === v.id)} />
        <FormularioObservacion onRegistrar={onObservar} />
      </div>

      {otras.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <Select label="Comparar con" value={otra} onChange={(e) => setOtra(e.target.value)}>
            {otras.map((x) => (
              <option key={x.id} value={x.id}>
                v{x.version}
              </option>
            ))}
          </Select>
          <Button variant="outlined" size="small" icon="compare_arrows" onClick={() => otra && onComparar(otra)}>
            Comparar versiones
          </Button>
        </div>
      )}
    </section>
  )
}

function ComparadorVersiones({ a, b, onCerrar }: { a: VersionTecnica; b: VersionTecnica; onCerrar: () => void }) {
  const c = compararVersiones(a, b)
  return (
    <section aria-label="Comparación de versiones" className="flex flex-col gap-3 rounded-nested border border-outline-variant p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Text variant="title-medium" as="h4">
          {c.estado === 'compatible' ? `v${c.anterior.version} contra v${c.nueva.version}` : 'Comparación no disponible'}
        </Text>
        <Button variant="text" size="small" icon="arrow_back" onClick={onCerrar}>
          Regresar al historial
        </Button>
      </div>
      {c.estado === 'incompatible' ? (
        <InlineNotice tone="warning">{c.motivo}</InlineNotice>
      ) : (
        <>
          <Text variant="body-small">
            {c.cambios.length} campo(s) cambiaron. {c.motivo ? `Motivo registrado en v${c.nueva.version}: ${c.motivo}` : 'Sin motivo registrado.'}
          </Text>
          {c.cambios.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse text-[13px]">
                <caption className="ds-visually-hidden">Campos que cambiaron entre v{c.anterior.version} y v{c.nueva.version}</caption>
                <thead>
                  <tr className="border-b border-divider-tabla text-left">
                    <th scope="col" className={th}>Campo</th>
                    <th scope="col" className={`${th} text-right`}>v{c.anterior.version} (anterior)</th>
                    <th scope="col" className={`${th} text-right`}>v{c.nueva.version} (nueva)</th>
                    <th scope="col" className={th}>Lectura</th>
                  </tr>
                </thead>
                <tbody>
                  {c.cambios.map((x) => (
                    <tr key={x.campo} className="border-b border-divider-tabla align-top">
                      <th scope="row" className={`${td} text-left font-medium`}>{x.etiqueta}</th>
                      <td className={`${td} text-right`}>{x.anterior}</td>
                      <td className={`${td} text-right`}>{x.nuevo}</td>
                      <td className={`${td} text-on-surface-variant`}>{x.impacto}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {c.sinCambios.length > 0 && <Text variant="body-small" color="on-surface-variant">Sin cambios: {c.sinCambios.join(' · ')}.</Text>}
        </>
      )}
    </section>
  )
}

/**
 * Historial y revisiones de un caso (IT04): guardar versión técnica, listar versiones, detalle de solo
 * lectura, observaciones, bitácora y comparación. Todo vive en el almacenamiento local del navegador.
 * Ninguna acción aprueba, autoriza ni valida institucionalmente.
 */
export function HistorialRevisiones({ contexto, entrada, documento, sinResultado, repositorio, onCambio }: {
  /** Contexto financiero del caso (identifica el historial aunque no haya cálculo). */
  contexto: ContextoFinanciero
  /** Entrada del snapshot actual, o null si todavía no se calculó. */
  entrada: EntradaSnapshot | null
  documento: DocumentoSeleccionado | null
  /** Texto cuando no hay entrada (p. ej. "Calcula intereses para poder guardar una versión técnica."). */
  sinResultado?: string
  /** Repositorio del historial; por omisión, el técnico local (documental y operación). La simulación DEMO usa el suyo. */
  repositorio?: RepositorioHistorial
  /** Aviso a la página tras guardar una versión, observación o evidencia (para refrescar lo que dependa del historial). */
  onCambio?: () => void
}) {
  const repo = repositorio ?? repositorioLocal()
  const [, setTick] = useState(0)
  const refrescar = () => {
    setTick((t) => t + 1)
    onCambio?.()
  }
  const [params, setParams] = useSearchParams()
  const [motivo, setMotivo] = useState('')
  const [aviso, setAviso] = useState<{ tono: 'success' | 'error' | 'info'; texto: string } | null>(null)
  const casoId = casoIdDe(contexto)
  const snapshot = useMemo(() => (entrada ? construirSnapshot(entrada) : null), [entrada])
  const estado = repo.estado()
  const versiones = estado.versiones.filter((v) => v.casoId === casoId).sort((a, b) => a.version - b.version)
  const eventos = estado.eventos.filter((e) => e.casoId === casoId)
  const ultima = versiones.at(-1) ?? null
  const seleccion = versiones.find((v) => v.id === params.get(PARAM_VERSION)) ?? null
  const contraste = seleccion ? (versiones.find((v) => v.id === params.get(PARAM_COMPARAR)) ?? null) : null
  const noGuardable = snapshot ? motivoNoGuardable(snapshot) : null
  const existente = snapshot && !noGuardable ? versiones.find((v) => v.huellaComparativo === snapshot.huellaComparativo) : undefined
  const bloqueadoCalculo = snapshot?.resultadoEstado.estado === 'bloqueado'
  const bloqueoCaso = repo.bloqueoVersiones(casoId)
  const problemasCaso = estado.problemas.filter((p) => p.casoId === casoId)
  const documentoComoEvidencia = (): ReferenciaEvidencia | null =>
    documento ? { tipo: 'documento-local', descripcion: 'Aviso bancario seleccionado en el navegador', nombre: documento.nombre, tipoArchivo: documento.tipo, tamanoKb: documento.kb, estado: 'archivo-no-almacenado' } : null
  const docPendienteEn = (v: VersionTecnica) => {
    const d = documentoComoEvidencia()
    if (!d) return false
    const ev = repo.evidenciasDe(v.id)
    return !!ev && ![...ev.iniciales, ...ev.posteriores.map((p) => p.evidencia)].some((x) => claveEvidencia(x) === claveEvidencia(d))
  }

  function navegar(cambios: Record<string, string | null>) {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(cambios)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      return next
    })
  }

  function guardar() {
    if (!snapshot) return
    const d = documentoComoEvidencia()
    const evidencias: ReferenciaEvidencia[] = [
      ...snapshot.fuentes.map((f): ReferenciaEvidencia => ({ tipo: 'referencia-documental', descripcion: f, nombre: null, tipoArchivo: null, tamanoKb: null, estado: 'referencia' })),
      ...(d ? [d] : []),
    ]
    const r = repo.guardarVersion(snapshot, { motivo, referenciasEvidencia: evidencias })
    if (r.estado === 'creada') {
      setMotivo('')
      setAviso({ tono: 'success', texto: `Versión v${r.version.version} guardada en el historial local del navegador.${estado.persistente ? '' : ' Atención: el almacenamiento local no está disponible; se perderá al recargar.'}` })
    } else if (r.estado === 'duplicada')
      setAviso({
        tono: 'info',
        texto: `Esta previsualización ya está guardada como v${r.version.version}; no se creó otra versión.${r.evidenciasRegistradas ? ` Se registró ${r.evidenciasRegistradas} referencia(s) de evidencia nueva(s) en v${r.version.version}; el cálculo y su huella no cambiaron.` : ''}`,
      })
    else setAviso({ tono: 'error', texto: 'motivo' in r ? r.motivo : 'No se guardó.' })
    refrescar()
  }

  const observar = (versionId: string | null) => (o: { tipo: TipoObservacion; descripcion: string; referencia: string }) => {
    const r = repo.registrarObservacion({ casoId, versionId, tipo: o.tipo, descripcion: o.descripcion, referenciaEvidencia: o.referencia })
    refrescar()
    return r
  }

  return (
    <section aria-label="Historial y revisiones" className="flex flex-col gap-3 border-t border-outline-variant pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text variant="title-small" as="h3" className="flex items-center gap-2">
          <Icon name="history" size={20} className="text-on-surface-variant" />
          Historial y revisiones
        </Text>
        <Tag label="Validación institucional: no disponible en esta versión" icon="block" tone="neutral" className="!whitespace-normal" />
      </div>
      <Text variant="body-small" color="on-surface-variant">
        {versiones.length === 0
          ? 'No hay versiones técnicas guardadas para este crédito, disposición y periodo.'
          : bloqueoCaso
            ? `${versiones.length} versión(es) verificable(s); el historial de este caso está incompleto y no se indica cuál es la última.`
            : `${versiones.length} versión(es) · última v${ultima!.version} (guardada localmente el ${fechaLocal(ultima!.creadoEn)}).`}{' '}
        Los registros se conservan localmente en este navegador. No representan validación institucional.
      </Text>
      {!estado.persistente && <InlineNotice tone="warning">El almacenamiento local no está disponible: el historial vive en memoria y se perderá al recargar.</InlineNotice>}
      {estado.bloqueado && <InlineNotice tone="error" title="Historial local no disponible">{estado.bloqueado}</InlineNotice>}
      {bloqueoCaso && !estado.bloqueado && (
        <InlineNotice tone="warning" title="Historial incompleto en este caso">
          {bloqueoCaso} Las versiones mostradas son solo las que se pudieron verificar
          {problemasCaso.length ? ` (${problemasCaso.length} registro(s) de este caso no verificados, conservados sin cambios)` : ''}; la secuencia puede tener huecos. No se reparó ni
          reescribió nada.
        </InlineNotice>
      )}
      {estado.problemas.length > 0 && !estado.bloqueado && (
        <InlineNotice tone="warning">
          {estado.problemas.length} registro(s) del historial local no se pudieron verificar (dañados o de esquema desconocido) y no se muestran. No se modificaron.
        </InlineNotice>
      )}

      {/* Guardado */}
      {!snapshot ? (
        <Text variant="body-small" color="on-surface-variant">{sinResultado ?? 'Calcula intereses para poder guardar una versión técnica.'}</Text>
      ) : noGuardable ? (
        <Text variant="body-small" color="on-surface-variant">{noGuardable}</Text>
      ) : existente ? (
        <div className="flex flex-wrap items-center gap-2">
          <Text variant="body-small">Esta previsualización ya está guardada como v{existente.version}.</Text>
          <Button variant="text" size="small" icon="visibility" onClick={() => navegar({ [PARAM_VERSION]: existente.id, [PARAM_COMPARAR]: null })}>
            Ver v{existente.version}
          </Button>
          {docPendienteEn(existente) && (
            <Button variant="outlined" size="small" icon="attach_file" onClick={guardar}>
              Registrar el documento seleccionado en v{existente.version}
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {ultima && (
            <TextField
              label={`Motivo del cambio respecto de v${ultima.version}`}
              fullWidth
              required
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              supportingText="Obligatorio: la nueva versión no reemplaza a la anterior."
            />
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="filled" size="small" icon="save" onClick={guardar} disabled={!!estado.bloqueado || !!bloqueoCaso}>
              Guardar versión técnica
            </Button>
            <Text variant="body-small" color="on-surface-variant">
              Se guardará una versión de esta previsualización en el historial local del prototipo. No constituye un registro o autorización institucional.
            </Text>
          </div>
        </div>
      )}
      {aviso && (
        <Text variant="body-small" role="status" className={aviso.tono === 'error' ? 'text-error' : ''}>
          {aviso.texto}
        </Text>
      )}

      {/* Versiones */}
      {versiones.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-[13px]">
            <caption className="ds-visually-hidden">Versiones técnicas guardadas</caption>
            <thead>
              <tr className="border-b border-divider-tabla text-left">
                <th scope="col" className={th}>Versión</th>
                <th scope="col" className={th}>Guardada (hora local)</th>
                <th scope="col" className={`${th} text-right`}>Intereses Estado</th>
                <th scope="col" className={`${th} text-right`}>Intereses banco</th>
                <th scope="col" className={`${th} text-right`}>Diferencia</th>
                <th scope="col" className={th}>Estado técnico</th>
                <th scope="col" className={th}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {[...versiones].reverse().map((v) => {
                const obs = eventos.filter((e) => e.versionId === v.id && e.tipo === 'observacion').length
                return (
                  <tr key={v.id} className="border-b border-divider-tabla">
                    <th scope="row" className={`${td} text-left font-medium`}>
                      v{v.version}
                      {v === ultima && !bloqueoCaso && <span className="ml-1 text-xs font-normal text-on-surface-variant">(última)</span>}
                    </th>
                    <td className={td}>{fechaLocal(v.creadoEn)}</td>
                    <td className={`${td} text-right`}>{monto(v.snapshot.resultadoEstado.valor)}</td>
                    <td className={`${td} text-right`}>{monto(v.snapshot.insumosBanco.intereses.valor)}</td>
                    <td className={`${td} text-right`}>{v.snapshot.comparacion.diferencia ? formatearDiferencia(v.snapshot.comparacion.diferencia) : 'No disponible'}</td>
                    <td className={td}>{obs ? `Con observaciones (${obs})` : v.version === 1 ? 'Versión inicial' : 'Versión técnica guardada'}</td>
                    <td className={td}>
                      <Button variant="text" size="small" onClick={() => navegar({ [PARAM_VERSION]: v.id, [PARAM_COMPARAR]: null })} aria-label={`Ver detalle de v${v.version}`}>
                        Ver detalle
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {seleccion && contraste ? (
        <ComparadorVersiones a={seleccion} b={contraste} onCerrar={() => navegar({ [PARAM_COMPARAR]: null })} />
      ) : seleccion ? (
        <DetalleVersion
          v={seleccion}
          versiones={versiones}
          eventos={eventos}
          onCerrar={() => navegar({ [PARAM_VERSION]: null, [PARAM_COMPARAR]: null })}
          onComparar={(id) => navegar({ [PARAM_COMPARAR]: id })}
          onObservar={observar(seleccion.id)}
          evidencias={repo.evidenciasDe(seleccion.id)}
          documento={documento}
          onEvidencia={(e) => {
            const r = repo.registrarEvidencia({ casoId, versionId: seleccion.id, evidencia: e })
            refrescar()
            return r
          }}
        />
      ) : null}

      {/* Seguimiento sin cálculo (casos bloqueados) */}
      {(bloqueadoCalculo || eventos.some((e) => e.tipo === 'seguimiento-sin-calculo')) && (
        <div className="flex flex-col gap-2">
          <Text variant="title-small" as="h4">Seguimiento de caso sin cálculo</Text>
          <Text variant="body-small" color="on-surface-variant">
            Notas de pendientes del caso. No contienen importes calculados ni cuentan como cálculo revisado.
          </Text>
          <Eventos eventos={eventos.filter((e) => e.tipo === 'seguimiento-sin-calculo')} />
          {bloqueadoCalculo && <FormularioObservacion onRegistrar={observar(null)} etiquetaBoton="Registrar seguimiento" />}
        </div>
      )}
    </section>
  )
}
