/**
 * Pantallas del modo de pruebas (fuera del armazón de la aplicación):
 *  /pruebas            panel del facilitador (enlaces, bitácora, exportación, limpieza)
 *  /pruebas/fin        cierre cuando no hay destino de retorno configurado
 *  /pruebas/:tareaId   preparación breve de una tarea (?pid=P01&retorno=cuestionario)
 */
import { useEffect, useMemo, useState } from 'react'
import { Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, Dialog, Icon, Tag, Text, TextField, Tile } from '@ds/index'
import { InlineNotice } from '@/components/ui/States'
import { bitacoraCSV, bitacoraJSON, borrarBitacora, descargar, leerBitacora } from './bitacora'
import { claveRetornoValida, destinos } from './destinos'
import { cargadoCon, clavesDeEspacios, espacioActivo, fijarEspacio, PREFIJO_ESPACIOS, type EspacioActivo } from './espacio'
import { codigoValido, comenzar, corridaPara, fijarRetorno, participante, prepararTarea, type Preparacion } from './sesion'
import { TAREAS, tareaPorId } from './tareas'

export default function PaginaPruebas() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Routes>
        <Route index element={<PanelFacilitador />} />
        <Route path="fin" element={<Fin />} />
        <Route path=":tareaId" element={<PrepararTarea />} />
      </Routes>
    </main>
  )
}

function Encabezado({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <header className="flex flex-col gap-1">
      <Text variant="label-large" color="on-surface-variant" as="p" className="flex items-center gap-2">
        <Icon name="science" size={18} /> Deuda Pública · prueba de usabilidad
      </Text>
      <Text variant="headline-medium" as="h1">
        {titulo}
      </Text>
      {subtitulo && (
        <Text variant="body-medium" color="on-surface-variant" as="p">
          {subtitulo}
        </Text>
      )}
    </header>
  )
}

// ---------- Preparación de una tarea ----------

type Fase = { tipo: 'preparando' } | { tipo: 'error'; mensaje: string } | { tipo: 'lista'; prep: Preparacion; esp: EspacioActivo }

function PrepararTarea() {
  const { tareaId } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const tarea = tareaPorId(tareaId)
  const [fase, setFase] = useState<Fase>({ tipo: 'preparando' })

  useEffect(() => {
    if (!tarea) return setFase({ tipo: 'error', mensaje: `La tarea «${tareaId}» no existe. Revisa el enlace del cuestionario.` })
    const sesion = participante(params.get('pid'))
    if (!sesion) return setFase({ tipo: 'error', mensaje: 'El código de participante del enlace no es válido (usa letras, números o guiones, p. ej. P01).' })
    const retorno = params.get('retorno')
    if (claveRetornoValida(retorno)) fijarRetorno(retorno)
    const { corrida } = corridaPara(sesion, tarea)
    const esp: EspacioActivo = { sesion, tarea: tarea.id, corrida }
    if (!cargadoCon(esp)) {
      // Los repositorios fijan su clave al cargar: se recarga una vez con el espacio de la tarea.
      if (params.get('_e') === corrida) return setFase({ tipo: 'error', mensaje: 'Este navegador no permite aislar el escenario (almacenamiento de sesión no disponible).' })
      fijarEspacio(esp)
      const q = new URLSearchParams(params)
      q.set('_e', corrida)
      window.location.replace(`${window.location.pathname}#/pruebas/${tarea.id}?${q.toString()}`)
      window.location.reload()
      return
    }
    const prep = prepararTarea(tarea, esp)
    // Tras un reinicio la tarea ya estaba en curso: se vuelve directo a la pantalla de inicio.
    if (params.get('reinicio') === '1' && prep.estado === 'listo' && prep.corrida.iniciadaEn) return navigate(tarea.inicio, { replace: true })
    setFase({ tipo: 'lista', prep, esp })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tareaId])

  if (fase.tipo === 'preparando')
    return (
      <div role="status" className="flex items-center gap-3">
        <Icon name="hourglass_top" /> <Text variant="body-large">Preparando el escenario…</Text>
      </div>
    )
  if (fase.tipo === 'error' || !tarea)
    return (
      <>
        <Encabezado titulo="No se pudo preparar la tarea" />
        <InlineNotice tone="error">{fase.tipo === 'error' ? fase.mensaje : 'Tarea no encontrada.'}</InlineNotice>
      </>
    )

  const { prep } = fase
  const enCurso = !!prep.corrida.iniciadaEn
  const iniciar = () => {
    comenzar(prep.corrida.id)
    navigate(tarea.inicio, { replace: true })
  }
  return (
    <>
      <Encabezado titulo={`Tarea ${tarea.id}`} subtitulo="Sigue la consigna del cuestionario. Cuando termines, o si decides no continuar, usa «Terminar y volver al cuestionario» en la barra inferior." />
      {prep.estado === 'con-problemas' ? (
        <InlineNotice tone="error" title="El escenario no quedó listo. Avisa al facilitador.">
          <ul className="list-disc pl-5">
            {prep.problemas.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </InlineNotice>
      ) : (
        <InlineNotice tone="success">Escenario listo. Los datos de esta tarea están aislados y no afectan a otras tareas.</InlineNotice>
      )}
      <div className="flex flex-wrap gap-3">
        <Button variant="filled" icon={enCurso ? 'play_arrow' : 'flag'} onClick={iniciar} disabled={prep.estado !== 'listo'}>
          {enCurso ? 'Continuar la tarea' : 'Comenzar la tarea'}
        </Button>
      </div>
      <Text variant="body-small" color="on-surface-variant" as="p">
        Participante {fase.esp.sesion} · escenario v{tarea.version}. Los datos son de prueba y no se envían a ningún servidor.
      </Text>
    </>
  )
}

// ---------- Fin sin destino de retorno ----------

function Fin() {
  const [params] = useSearchParams()
  return (
    <>
      <Encabezado titulo="Tarea terminada" />
      <InlineNotice tone="info">Regresa a la pestaña del cuestionario para continuar. {params.get('tarea') ? `(${params.get('tarea')})` : ''}</InlineNotice>
    </>
  )
}

// ---------- Panel del facilitador ----------

const fmtSeg = (ms: number | null) => (ms === null ? '—' : `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')}`)

function PanelFacilitador() {
  const [pid, setPid] = useState('P01')
  const [tick, setTick] = useState(0)
  const [confirmar, setConfirmar] = useState<null | 'espacios' | 'bitacora'>(null)
  const bitacora = useMemo(() => leerBitacora(), [tick])
  const espacios = useMemo(() => clavesDeEspacios().length, [tick])
  const retornos = Object.keys(destinos())
  const [retorno, setRetorno] = useState(retornos[0] ?? '')
  const base = `${window.location.origin}${window.location.pathname}#/pruebas/`
  const enlace = (id: string) => `${base}${id}?pid=${encodeURIComponent(pid)}${retorno ? `&retorno=${encodeURIComponent(retorno)}` : ''}`
  const activo = espacioActivo()

  return (
    <>
      <Encabezado titulo="Panel del facilitador" subtitulo="Enlaces por tarea, resultados de las sesiones y exportación de la bitácora local de este navegador." />
      {activo && (
        <InlineNotice tone="warning" title={`Esta pestaña sigue en modo de evaluación (${activo.tarea}).`}>
          <Button
            variant="text"
            size="small"
            className="!h-auto !whitespace-normal text-left"
            onClick={() => {
              fijarEspacio(null)
              window.location.reload()
            }}
          >
            Salir del modo de evaluación en esta pestaña
          </Button>
        </InlineNotice>
      )}

      <Tile title="Enlaces de las tareas" icon="link" subtitle="Pégalos en Typeform (un enlace por tarea). Usa códigos pseudónimos, nunca nombres.">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <TextField label="Código de participante" value={pid} onChange={(e) => setPid(e.target.value.trim())} errorText={codigoValido(pid) ? undefined : 'Letras, números, guion o guion bajo (máx. 24)'} />
            <TextField
              label="Destino de retorno"
              value={retorno}
              onChange={(e) => setRetorno(e.target.value.trim())}
              supportingText={retornos.length ? `Autorizados: ${retornos.join(', ')}` : 'Sin destinos configurados: al terminar se mostrará «Regresa al cuestionario».'}
              errorText={retorno && !retornos.includes(retorno) ? 'No está en la lista autorizada (src/pruebas/destinos.ts)' : undefined}
            />
          </div>
          <ul className="flex flex-col gap-3">
            {TAREAS.map((t) => (
              <li key={t.id} className="flex flex-col gap-1 rounded-xl bg-surface-container-low p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Text variant="title-small" as="span">
                    {t.id} · {t.titulo}
                  </Text>
                  <Tag label={t.universo === 'demo' ? 'DEMO' : 'Documental'} tone={t.universo === 'demo' ? 'warning' : 'neutral'} />
                </div>
                <Text variant="body-small" color="on-surface-variant" as="p">
                  Estado inicial: {t.estadoInicial}
                </Text>
                <code className="break-all text-[12px]">{enlace(t.id)}</code>
              </li>
            ))}
          </ul>
        </div>
      </Tile>

      <Tile title="Resultados" icon="fact_check" subtitle={`${bitacora.corridas.length} corrida(s) en este navegador · ${espacios} clave(s) de escenarios de prueba`}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <Button variant="filled" icon="download" onClick={() => descargar(`bitacora-pruebas-${new Date().toISOString().slice(0, 10)}.json`, bitacoraJSON(), 'application/json')}>
              Exportar JSON
            </Button>
            <Button variant="outlined" icon="table_view" onClick={() => descargar(`bitacora-pruebas-${new Date().toISOString().slice(0, 10)}.csv`, bitacoraCSV(), 'text/csv;charset=utf-8')}>
              Exportar CSV
            </Button>
            <Button variant="text" icon="refresh" onClick={() => setTick((x) => x + 1)}>
              Actualizar
            </Button>
          </div>
          {bitacora.corridas.length === 0 ? (
            <Text variant="body-medium" color="on-surface-variant" as="p">
              Aún no hay corridas registradas.
            </Text>
          ) : (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Corridas registradas">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-outline-variant">
                    {['Participante', 'Tarea', 'Inicio', 'Duración', 'Cumplimiento', 'Criterios', 'Reinicios', 'Errores', 'Cierre'].map((h) => (
                      <th key={h} scope="col" className="px-2 py-1 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...bitacora.corridas].reverse().map((c) => (
                    <tr key={c.id} className="border-b border-outline-variant/50">
                      <td className="px-2 py-1">{c.sesion}</td>
                      <td className="px-2 py-1">{c.tarea}</td>
                      <td className="px-2 py-1">{c.iniciadaEn ? new Date(c.iniciadaEn).toLocaleString('es-MX') : 'Sin iniciar'}</td>
                      <td className="px-2 py-1 tabular-nums">{fmtSeg(c.duracionMs)}</td>
                      <td className="px-2 py-1">{c.terminadaEn ? c.cumplimiento : `${c.cumplimiento} (en curso)`}</td>
                      <td className="px-2 py-1">
                        {c.criterios.filter((x) => x.ok).length}/{c.criterios.length}
                      </td>
                      <td className="px-2 py-1">{c.reinicios}</td>
                      <td className="px-2 py-1">{c.errores}</td>
                      <td className="px-2 py-1">{c.cierre ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap gap-3 border-t border-outline-variant pt-3">
            <Button variant="outlined" icon="cleaning_services" onClick={() => setConfirmar('espacios')} disabled={espacios === 0}>
              Borrar escenarios de prueba
            </Button>
            <Button variant="text" icon="delete" onClick={() => setConfirmar('bitacora')} disabled={bitacora.corridas.length === 0}>
              Borrar bitácora
            </Button>
          </div>
        </div>
      </Tile>

      <Dialog
        open={confirmar !== null}
        onClose={() => setConfirmar(null)}
        icon="warning"
        headline={confirmar === 'bitacora' ? '¿Borrar la bitácora?' : '¿Borrar los escenarios de prueba?'}
        actions={
          <>
            <Button variant="text" onClick={() => setConfirmar(null)}>
              Cancelar
            </Button>
            <Button
              variant="filled"
              onClick={() => {
                if (confirmar === 'bitacora') borrarBitacora()
                else for (const k of clavesDeEspacios()) localStorage.removeItem(k)
                setConfirmar(null)
                setTick((x) => x + 1)
              }}
            >
              Borrar
            </Button>
          </>
        }
      >
        {confirmar === 'bitacora'
          ? 'Se eliminan todas las corridas registradas en este navegador. Exporta antes el JSON si necesitas conservarlas.'
          : `Se eliminan solo las claves que empiezan con «${PREFIJO_ESPACIOS}». Los datos del prototipo fuera del modo de pruebas y la bitácora no se tocan.`}
      </Dialog>
    </>
  )
}
