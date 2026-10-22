import { useMemo, useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { InlineNotice, LoadingState, SimulatedDataNotice } from '@/components/ui/States'
import { IconUpload, IconFileText, IconX, IconCheck, IconAlert } from '@/components/icons'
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
    <div className="space-y-6">
      <p className="max-w-2xl text-xs text-ink-500">
        Incorpora la información de un nuevo periodo sin depender de una integración con SIACAM. Cada carga
        genera un corte histórico independiente: los cortes anteriores no se modifican.
      </p>

      <Card>
        <CardHeader title="Cortes históricos" subtitle="Fotografías generadas por cargas anteriores" />
        <div className="flex flex-wrap gap-2">
          {cortesRecientes.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-ink-100 px-3 py-1 text-xs font-medium text-ink-600">
              <IconCheck width={13} height={13} className="text-accent-green" />
              {c.label}
            </span>
          ))}
          {cortesGenerados.map((label) => (
            <span key={label} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
              <IconCheck width={13} height={13} />
              {label} (nuevo)
            </span>
          ))}
        </div>
      </Card>

      {fase === 'captura' && (
        <Card>
          <CardHeader title="Nueva carga" />
          <div className="max-w-xs">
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
            className={`mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
              arrastrando ? 'border-brand-400 bg-brand-50' : 'border-ink-200 bg-ink-50/50 hover:border-brand-300'
            }`}
          >
            <IconUpload width={26} height={26} className="text-ink-400" />
            <div className="text-sm font-medium text-ink-700">Arrastra los archivos del periodo o haz clic para simular la selección</div>
            <div className="text-xs text-ink-400">Ejemplo: {ARCHIVOS_EJEMPLO.join(' · ')}</div>
          </div>

          {archivos.length > 0 && (
            <ul className="mt-4 divide-y divide-ink-100 rounded-md border border-ink-200">
              {archivos.map((a) => (
                <li key={a} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <span className="flex items-center gap-2 text-ink-700">
                    <IconFileText width={15} height={15} className="text-ink-400" />
                    {a}
                  </span>
                  <button onClick={() => quitarArchivo(a)} className="text-ink-400 hover:text-ink-700">
                    <IconX width={14} height={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <button
            onClick={procesar}
            disabled={archivos.length === 0}
            className="mt-5 rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-400"
          >
            Procesar archivos
          </button>
        </Card>
      )}

      {fase === 'procesando' && <LoadingState label={`Procesando archivos de ${periodoLabel.toLowerCase()}…`} />}

      {fase === 'resultado' && (
        <>
          <Card>
            <CardHeader title="Resultado de la carga" subtitle={`Periodo: ${periodoLabel}`} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ResultadoStat valor="5" etiqueta="Créditos identificados" ok />
              <ResultadoStat valor="37" etiqueta="Disposiciones" ok />
              <ResultadoStat valor="42" etiqueta="Pagos incorporados" ok />
              <ResultadoStat valor="2" etiqueta="Requieren revisión" ok={false} />
            </div>
          </Card>

          <Card padded={false}>
            <div className="p-5 pb-0">
              <CardHeader title="Revisión de diferencias" subtitle="Compara el valor cargado previamente contra el nuevo valor detectado" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-ink-200 text-left text-[11px] uppercase tracking-wide text-ink-500">
                    <th className="px-5 py-2.5">Campo</th>
                    <th className="px-3 py-2.5 text-right">Actual</th>
                    <th className="px-3 py-2.5 text-right">Nuevo</th>
                    <th className="px-3 py-2.5">Estado</th>
                    <th className="px-5 py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {registros.map((r) => (
                    <tr key={r.id} className="border-b border-ink-100 last:border-0">
                      <td className="px-5 py-3">
                        <div className="font-medium text-ink-800">{r.credito}</div>
                        <div className="text-xs text-ink-500">{r.campo}</div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink-500">{r.actual}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink-900">{r.nuevo}</td>
                      <td className="px-3 py-3">
                        <EstadoRevisionBadge estado={r.estado} />
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => actualizarRegistro(r.id, 'aceptado')}
                            className="rounded-md border border-ink-200 px-2.5 py-1 text-xs font-medium text-ink-700 hover:bg-ink-50"
                          >
                            Aceptar
                          </button>
                          <button
                            onClick={() => actualizarRegistro(r.id, 'en revisión')}
                            className="rounded-md border border-ink-200 px-2.5 py-1 text-xs font-medium text-ink-700 hover:bg-ink-50"
                          >
                            Revisar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {!corteYaGenerado ? (
            <div className="flex items-center gap-3">
              <button
                onClick={confirmarCorte}
                className="rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Confirmar y generar corte de {periodoLabel}
              </button>
              <button onClick={nuevaCarga} className="text-xs font-medium text-ink-500 hover:text-ink-800">
                Cancelar
              </button>
            </div>
          ) : (
            <>
              <InlineNotice tone="success">
                Corte de {periodoLabel} generado. Los cortes anteriores permanecen sin cambios: {ultimoCorte.label} y
                periodos previos conservan la información con la que fueron consultados.
              </InlineNotice>
              <button onClick={nuevaCarga} className="text-xs font-medium text-brand-700 hover:text-brand-900">
                Registrar otra carga
              </button>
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
    <div className={`rounded-md border p-3.5 ${ok ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
      <div className="flex items-center gap-1.5">
        {ok ? (
          <IconCheck width={14} height={14} className="text-emerald-600" />
        ) : (
          <IconAlert width={14} height={14} className="text-amber-600" />
        )}
        <span className="text-lg font-semibold tabular-nums text-ink-900">{valor}</span>
      </div>
      <div className="mt-1 text-xs text-ink-600">{etiqueta}</div>
    </div>
  )
}

function EstadoRevisionBadge({ estado }: { estado: RevisionRegistro['estado'] }) {
  const styles: Record<RevisionRegistro['estado'], string> = {
    pendiente: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
    aceptado: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    'en revisión': 'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100',
  }
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${styles[estado]}`}>{estado}</span>
}
