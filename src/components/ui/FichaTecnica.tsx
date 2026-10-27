import { useState, type ReactNode } from 'react'
import { Drawer } from '@/components/ui/Drawer'
import { Badge } from '@/components/ui/Badge'
import { IconInfo } from '@/components/icons'
import { fichaPorId, type FichaTecnica } from '@/data'

/** Contenido de una ficha técnica; se usa en el panel lateral y en la página de fichas. */
export function FichaContenido({ ficha }: { ficha: FichaTecnica }) {
  return (
    <dl className="space-y-3 text-sm">
      <Campo label="Definición">{ficha.definicion}</Campo>
      <Campo label="Fórmula">
        <pre className="whitespace-pre-wrap rounded-md bg-surface-container-low px-3 py-2 font-mono text-xs text-on-surface">{ficha.formula}</pre>
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Tipo">{ficha.tipo}</Campo>
        <Campo label="Unidad">{ficha.unidad}</Campo>
      </div>
      <Campo label="Periodicidad">{ficha.periodicidad}</Campo>
      <Campo label="Al elegir un periodo">{ficha.reglaPeriodo}</Campo>
      <Campo label="Fuente">{ficha.fuente}</Campo>
      {ficha.notas.length > 0 && (
        <Campo label="Notas">
          <ul className="list-disc space-y-1 pl-4">
            {ficha.notas.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Campo>
      )}
      <Campo label="Referencia">{ficha.referencia}</Campo>
      <div className="pt-1">
        <Badge>{ficha.estado}</Badge>
      </div>
    </dl>
  )
}

function Campo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-on-surface-variant">{label}</dt>
      <dd className="mt-0.5 text-on-surface">{children}</dd>
    </div>
  )
}

/** Botón ⓘ que abre la ficha técnica de un indicador en un panel lateral. */
export function FichaBoton({ fichaId }: { fichaId: string }) {
  const [abierta, setAbierta] = useState(false)
  const ficha = fichaPorId(fichaId)
  if (!ficha) return null
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        aria-label={`Ficha técnica: ${ficha.nombre}`}
        title="Ver ficha técnica"
        className="rounded p-0.5 text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
      >
        <IconInfo width={14} height={14} />
      </button>
      <Drawer open={abierta} onClose={() => setAbierta(false)} title={ficha.nombre} subtitle="Ficha técnica del indicador">
        <FichaContenido ficha={ficha} />
      </Drawer>
    </>
  )
}
