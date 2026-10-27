import { Button, Checkbox, IconButton, Text } from '@ds/index'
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
    <fieldset className="m-0 border-0 p-0">
      <legend className="p-0">
        <Text variant="title-small" as="span">
          Firmantes (configurables · sujetos a autorización)
        </Text>
      </legend>
      <ol className="mt-3 space-y-3">
        {firmantes.map((f, i) => (
          <li key={f.id} className="flex flex-wrap items-center gap-2">
            <Checkbox
              checked={f.incluir}
              onChange={(e) => cambiar(f.id, { incluir: e.target.checked })}
              aria-label={`Incluir firmante ${i + 1}`}
            />
            <input
              value={f.cargo}
              onChange={(e) => cambiar(f.id, { cargo: e.target.value })}
              placeholder="Cargo"
              aria-label={`Cargo del firmante ${i + 1}`}
              className="h-10 min-w-[220px] flex-1 rounded-[var(--md-sys-shape-corner-extra-small)] border border-outline bg-transparent px-3 text-sm text-on-surface placeholder:text-on-surface-variant"
            />
            <input
              value={f.nombre}
              onChange={(e) => cambiar(f.id, { nombre: e.target.value })}
              placeholder={NOMBRE_PENDIENTE}
              aria-label={`Nombre del firmante ${i + 1}`}
              className="h-10 min-w-[200px] flex-1 rounded-[var(--md-sys-shape-corner-extra-small)] border border-outline bg-transparent px-3 text-sm text-on-surface placeholder:text-on-surface-variant"
            />
            <IconButton icon="arrow_upward" size="small" label={`Subir firmante ${i + 1}`} onClick={() => mover(i, -1)} disabled={i === 0} />
            <IconButton icon="arrow_downward" size="small" label={`Bajar firmante ${i + 1}`} onClick={() => mover(i, 1)} disabled={i === firmantes.length - 1} />
            <IconButton icon="close" size="small" label={`Quitar firmante ${i + 1}`} onClick={() => setFirmantes(firmantes.filter((x) => x.id !== f.id))} />
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="outlined"
          size="small"
          icon="person_add"
          onClick={() => setFirmantes([...firmantes, { id: crypto.randomUUID(), cargo: '', nombre: '', incluir: true }])}
        >
          Agregar firmante
        </Button>
        <Button variant="text" size="small" icon="restart_alt" onClick={() => setFirmantes(FIRMANTES_INICIALES)}>
          Restablecer
        </Button>
      </div>
      <Text variant="body-small" color="on-surface-variant" className="mt-2">
        Sin nombre, el documento muestra "{NOMBRE_PENDIENTE}". Las firmas siempre aparecen como pendientes.
      </Text>
    </fieldset>
  )
}
