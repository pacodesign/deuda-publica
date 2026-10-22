import { useAppState } from '@/context/AppStateContext'
import { FIRMANTES_INICIALES, NOMBRE_PENDIENTE, type Firmante } from '@/data/reportes/plantilla'

/**
 * Configuración de firmantes: cargo, nombre (opcional), incluir y orden.
 * Se comparte entre reportes y se guarda en este navegador. Nunca se captura una firma.
 */
export function EditorFirmantes() {
  const { firmantes, setFirmantes } = useAppState()
  const cambiar = (id: string, cambio: Partial<Firmante>) => setFirmantes(firmantes.map((f) => (f.id === id ? { ...f, ...cambio } : f)))
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= firmantes.length) return
    const copia = [...firmantes]
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
    setFirmantes(copia)
  }

  return (
    <fieldset>
      <legend className="text-xs font-medium text-ink-600">Firmantes (configurables · sujetos a autorización)</legend>
      <ol className="mt-2 space-y-2">
        {firmantes.map((f, i) => (
          <li key={f.id} className="flex flex-wrap items-center gap-2">
            <input
              type="checkbox"
              checked={f.incluir}
              onChange={(e) => cambiar(f.id, { incluir: e.target.checked })}
              aria-label={`Incluir firmante ${i + 1}`}
              className="h-3.5 w-3.5 rounded border-ink-300 text-brand-700"
            />
            <input
              value={f.cargo}
              onChange={(e) => cambiar(f.id, { cargo: e.target.value })}
              placeholder="Cargo"
              aria-label={`Cargo del firmante ${i + 1}`}
              className="min-w-[220px] flex-1 rounded-md border border-ink-200 px-2 py-1 text-xs"
            />
            <input
              value={f.nombre}
              onChange={(e) => cambiar(f.id, { nombre: e.target.value })}
              placeholder={NOMBRE_PENDIENTE}
              aria-label={`Nombre del firmante ${i + 1}`}
              className="min-w-[200px] flex-1 rounded-md border border-ink-200 px-2 py-1 text-xs"
            />
            <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir firmante ${i + 1}`} className="h-7 w-7 rounded-md border border-ink-200 text-xs disabled:opacity-40">
              ↑
            </button>
            <button type="button" onClick={() => mover(i, 1)} disabled={i === firmantes.length - 1} aria-label={`Bajar firmante ${i + 1}`} className="h-7 w-7 rounded-md border border-ink-200 text-xs disabled:opacity-40">
              ↓
            </button>
            <button type="button" onClick={() => setFirmantes(firmantes.filter((x) => x.id !== f.id))} aria-label={`Quitar firmante ${i + 1}`} className="h-7 w-7 rounded-md border border-ink-200 text-xs">
              ✕
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFirmantes([...firmantes, { id: crypto.randomUUID(), cargo: '', nombre: '', incluir: true }])}
          className="rounded-md border border-dashed border-ink-300 px-3 py-1 text-xs font-medium text-ink-700 hover:bg-ink-50"
        >
          + Agregar firmante
        </button>
        <button type="button" onClick={() => setFirmantes(FIRMANTES_INICIALES)} className="rounded-md px-3 py-1 text-xs text-ink-500 hover:text-ink-800">
          Restablecer
        </button>
      </div>
      <p className="mt-1.5 text-[11px] text-ink-500">Sin nombre, el documento muestra "{NOMBRE_PENDIENTE}". Las firmas siempre aparecen como pendientes.</p>
    </fieldset>
  )
}
