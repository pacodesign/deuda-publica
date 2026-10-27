import { useMemo, useState } from 'react'
import { BentoGrid, Button, Icon, IconButton, Tag, Text, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { InlineNotice, LoadingState, SimulatedDataNotice } from '@/components/ui/States'
import { CORTES } from '@/data'
import { addMonths, monthLabel } from '@/utils/dates'

const ARCHIVOS_EJEMPLO = ['Crédito BBVA.xlsm', 'Crédito BX.xlsm', 'Crédito Santander.xlsm', 'Pagos Banobras.xlsx']

interface RevisionRegistro {
  id: string
  credito: string
  campo: string
  actual: string
  nuevo: string
  estado: 'pendiente' | 'aceptado' | 'en revisión'
}

const REVISION_MOCK: RevisionRegistro[] = [
  { id: 'r1', credito: 'BBVA 806', campo: 'Saldo · Disposición Segunda', actual: '$120,000.00', nuevo: '$118,000.00', estado: 'pendiente' },
  { id: 'r2', credito: 'Banamex BX 254', campo: 'TIIE aplicada', actual: '7.5000 %', nuevo: '7.2500 %', estado: 'pendiente' },
]

type Fase = 'captura' | 'procesando' | 'resultado'

export default function Cargas() {
  const ultimoCorte = CORTES[CORTES.length - 1]
  const siguientePeriodo = addMonths(ultimoCorte.id, 1)
  const cortesRecientes = CORTES.slice(-3)

  const [periodo, setPeriodo] = useState(siguientePeriodo)
  const [archivos, setArchivos] = useState<string[]>([])
  const [arrastrando, setArrastrando] = useState(false)
  const [fase, setFase] = useState<Fase>('captura')
  const [registros, setRegistros] = useState<RevisionRegistro[]>(REVISION_MOCK)
  const [cortesGenerados, setCortesGenerados] = useState<string[]>([])

  const periodoLabel = useMemo(() => monthLabel(periodo), [periodo])

  function agregarEjemplos() {
    setArchivos(ARCHIVOS_EJEMPLO.filter((a) => !archivos.includes(a)).length ? ARCHIVOS_EJEMPLO : archivos)
  }

  function quitarArchivo(nombre: string) {
    setArchivos((prev) => prev.filter((a) => a !== nombre))
  }

  function procesar() {
    setFase('procesando')
    window.setTimeout(() => {
      setFase('resultado')
    }, 1600)
  }

  function actualizarRegistro(id: string, estado: RevisionRegistro['estado']) {
    setRegistros((prev) => prev.map((r) => (r.id === id ? { ...r, estado } : r)))
  }

  function confirmarCorte() {
    setCortesGenerados((prev) => [...prev, periodoLabel])
  }

  function nuevaCarga() {
    setFase('captura')
    setArchivos([])
    setRegistros(REVISION_MOCK.map((r) => ({ ...r, estado: 'pendiente' })))
  }

  const corteYaGenerado = cortesGenerados.includes(periodoLabel)

  return (
    <div className="flex flex-col gap-6">
      <Text variant="body-medium" color="on-surface-variant" className="max-w-2xl">
        Incorpora la información de un nuevo periodo sin depender de una integración con SIACAM. Cada carga
        genera un corte histórico independiente: los cortes anteriores no se modifican.
      </Text>

      <BentoGrid>
      <Tile title="Cortes históricos" icon="history" subtitle="Fotografías generadas por cargas anteriores" variant="tonal">
        <div className="flex flex-wrap gap-2">
          {cortesRecientes.map((c) => (
            <Tag key={c.id} label={c.label} icon="check_circle" />
          ))}
          {cortesGenerados.map((label) => (
            <Tag key={label} label={`${label} (nuevo)`} icon="check_circle" tone="success" />
          ))}
        </div>
      </Tile>

      {fase === 'captura' && (
        <Tile title="Nueva carga" icon="upload_file">
          <div>
            <Select label="Periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
              <option value={siguientePeriodo}>{monthLabel(siguientePeriodo)}</option>
              <option value={ultimoCorte.id}>{ultimoCorte.label} (recarga)</option>
            </Select>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault()
              setArrastrando(true)
            }}
            onDragLeave={() => setArrastrando(false)}
            onDrop={(e) => {
              e.preventDefault()
              setArrastrando(false)
              agregarEjemplos()
            }}
            onClick={agregarEjemplos}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), agregarEjemplos())}
            className={`ds-state-layer flex cursor-pointer flex-col items-center justify-center gap-2 rounded-nested border-2 border-dashed px-6 py-10 text-center ${
              arrastrando ? 'border-primary bg-primary-container' : 'border-outline bg-surface-container-low'
            }`}
          >
            <Icon name="cloud_upload" size={40} className="text-primary" />
            <Text variant="title-small">Arrastra los archivos del periodo o haz clic para simular la selección</Text>
            <Text variant="body-small" color="on-surface-variant">
              Ejemplo: {ARCHIVOS_EJEMPLO.join(' · ')}
            </Text>
          </div>

          {archivos.length > 0 && (
            <ul className="divide-y divide-outline-variant rounded-nested border border-outline-variant">
              {archivos.map((a) => (
                <li key={a} className="flex items-center justify-between gap-2 py-1 pl-4 pr-1 text-sm">
                  <span className="flex items-center gap-2 text-on-surface">
                    <Icon name="description" size={20} className="text-on-surface-variant" />
                    {a}
                  </span>
                  <IconButton icon="close" size="small" label={`Quitar ${a}`} onClick={() => quitarArchivo(a)} />
                </li>
              ))}
            </ul>
          )}

          <div className="flex justify-end">
            <Button icon="play_arrow" onClick={procesar} disabled={archivos.length === 0}>
              Procesar archivos
            </Button>
          </div>
        </Tile>
      )}
      </BentoGrid>

      {fase === 'procesando' && <LoadingState label={`Procesando archivos de ${periodoLabel.toLowerCase()}…`} />}

      {fase === 'resultado' && (
        <>
          <BentoGrid>
          <Tile title="Resultado de la carga" icon="fact_check" subtitle={`Periodo: ${periodoLabel}`}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ResultadoStat valor="5" etiqueta="Créditos identificados" ok />
              <ResultadoStat valor="37" etiqueta="Disposiciones" ok />
              <ResultadoStat valor="42" etiqueta="Pagos incorporados" ok />
              <ResultadoStat valor="2" etiqueta="Requieren revisión" ok={false} />
            </div>
          </Tile>

          <Tile padding="none" title="Revisión de diferencias" icon="compare" subtitle="Compara el valor cargado previamente contra el nuevo valor detectado">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-outline-variant text-left text-sm font-medium text-on-surface-variant">
                    <th className="px-6 py-3">Campo</th>
                    <th className="px-3 py-2.5 text-right">Actual</th>
                    <th className="px-3 py-2.5 text-right">Nuevo</th>
                    <th className="px-3 py-2.5">Estado</th>
                    <th className="px-6 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {registros.map((r) => (
                    <tr key={r.id} className="border-b border-outline-variant last:border-0">
                      <td className="px-5 py-3">
                        <div className="font-medium text-on-surface">{r.credito}</div>
                        <div className="text-xs text-on-surface-variant">{r.campo}</div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-on-surface-variant">{r.actual}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-on-surface">{r.nuevo}</td>
                      <td className="px-3 py-3">
                        <EstadoRevisionBadge estado={r.estado} />
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-2">
                          <Button variant="outlined" size="small" onClick={() => actualizarRegistro(r.id, 'aceptado')}>
                            Aceptar
                          </Button>
                          <Button variant="text" size="small" onClick={() => actualizarRegistro(r.id, 'en revisión')}>
                            Revisar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Tile>
          </BentoGrid>

          {!corteYaGenerado ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="text" onClick={nuevaCarga}>
                Cancelar
              </Button>
              <Button icon="check" onClick={confirmarCorte}>
                Confirmar y generar corte de {periodoLabel}
              </Button>
            </div>
          ) : (
            <>
              <InlineNotice tone="success">
                Corte de {periodoLabel} generado. Los cortes anteriores permanecen sin cambios: {ultimoCorte.label} y
                periodos previos conservan la información con la que fueron consultados.
              </InlineNotice>
              <div>
                <Button variant="tonal" icon="add" onClick={nuevaCarga}>
                  Registrar otra carga
                </Button>
              </div>
            </>
          )}
        </>
      )}

      <SimulatedDataNotice />
    </div>
  )
}

function ResultadoStat({ valor, etiqueta, ok }: { valor: string; etiqueta: string; ok: boolean }) {
  return (
    <div className={`rounded-nested p-4 ${ok ? 'bg-success-container text-on-success-container' : 'bg-warning-container text-on-warning-container'}`}>
      <div className="flex items-center gap-2">
        <Icon name={ok ? 'check_circle' : 'warning'} size={20} filled />
        <Text variant="title-large" as="span" className="tabular-nums">
          {valor}
        </Text>
      </div>
      <Text variant="body-small" className="mt-1">
        {etiqueta}
        {!ok && <span className="ds-visually-hidden"> (requiere atención)</span>}
      </Text>
    </div>
  )
}

function EstadoRevisionBadge({ estado }: { estado: RevisionRegistro['estado'] }) {
  const t = {
    pendiente: { tone: 'warning', icon: 'schedule' },
    aceptado: { tone: 'success', icon: 'check_circle' },
    'en revisión': { tone: 'info', icon: 'manage_search' },
  } as const
  return <Tag label={estado} tone={t[estado].tone} icon={t[estado].icon} />
}
