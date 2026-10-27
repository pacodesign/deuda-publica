import { useState, type ReactNode } from 'react'
import { Drawer } from '@/components/ui/Drawer'
import { Badge } from '@/components/ui/Badge'
import { IconButton, Text } from '@ds/index'
import { fichaPorId, type FichaTecnica } from '@/data'

/** Contenido de una ficha técnica; se usa en el panel lateral y en la página de fichas. */
export function FichaContenido({ ficha }: { ficha: FichaTecnica }) {
  return (
    <dl className="space-y-4">
      <Campo label="Definición">{ficha.definicion}</Campo>
      <Campo label="Fórmula">
        <pre className="whitespace-pre-wrap rounded-nested bg-surface-container-high px-3 py-2 font-mono text-xs text-on-surface">{ficha.formula}</pre>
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
      <Text variant="label-medium" color="on-surface-variant" as="dt">
        {label}
      </Text>
      <Text variant="body-medium" as="dd" className="mt-0.5">
        {children}
      </Text>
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
      <IconButton icon="info" size="small" label={`Ficha técnica: ${ficha.nombre}`} onClick={() => setAbierta(true)} />
      <Drawer open={abierta} onClose={() => setAbierta(false)} title={ficha.nombre} subtitle="Ficha técnica del indicador">
        <FichaContenido ficha={ficha} />
      </Drawer>
    </>
  )
}
