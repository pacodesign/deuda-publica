import { useState, type ReactNode } from 'react'
import { Drawer } from '@/components/ui/Drawer'
import { Badge } from '@/components/ui/Badge'
import { Button, Dialog, IconButton, Text } from '@ds/index'
import { fichaPorId, type FichaTecnica } from '@/data'

/** Contenido compartido por el diálogo, el panel lateral y la página de fichas. */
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

/** Botón ⓘ que muestra la misma ficha en un panel lateral o en un diálogo. */
export function FichaBoton({ fichaId, className, presentacion = 'panel' }: {
  fichaId: string
  className?: string
  presentacion?: 'panel' | 'dialogo'
}) {
  const [abierta, setAbierta] = useState(false)
  const ficha = fichaPorId(fichaId)
  if (!ficha) return null
  return (
    <>
      <IconButton icon="info" size="small" label={`Ficha técnica: ${ficha.nombre}`} onClick={() => setAbierta(true)} className={className} aria-haspopup="dialog" />
      {presentacion === 'dialogo' ? (
        <Dialog
          open={abierta}
          onClose={() => setAbierta(false)}
          headline={ficha.nombre}
          fullScreenOnCompact
          actions={<Button variant="text" onClick={() => setAbierta(false)}>Cerrar</Button>}
        >
          {abierta && (
            <>
              <Text variant="body-small" color="on-surface-variant" className="mb-4">Ficha técnica del indicador</Text>
              <FichaContenido ficha={ficha} />
            </>
          )}
        </Dialog>
      ) : (
        <Drawer open={abierta} onClose={() => setAbierta(false)} title={ficha.nombre} subtitle="Ficha técnica del indicador">
          <FichaContenido ficha={ficha} />
        </Drawer>
      )}
    </>
  )
}
