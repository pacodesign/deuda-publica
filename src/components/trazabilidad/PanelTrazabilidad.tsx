import { useState, type ReactNode } from 'react'
import { Button, Dialog, Divider, Tag, Text, type TagTone } from '@ds/index'
import { Drawer } from '@/components/ui/Drawer'
import { MarcaNivel } from '@/navegacion/niveles'
import type { ConciliacionF02, EstadoCifra, OrigenCifra, TrazaCifra } from '@/data/trazabilidad'
import { formatCurrency } from '@/utils/format'

export const ESTADO_CIFRA: Record<EstadoCifra, { texto: string; tono: TagTone; icono: string; criterio: string }> = {
  verificable: {
    texto: 'Verificable en el prototipo',
    tono: 'success',
    icono: 'fact_check',
    criterio: 'El total es igual, al centavo, a la suma de sus componentes y no hay faltantes conocidos. No significa que SAFIN lo haya validado.',
  },
  'pendiente-validacion': {
    texto: 'Pendiente de validación',
    tono: 'warning',
    icono: 'pending',
    criterio: 'Hay una diferencia distinta de cero o un faltante conocido (p. ej. disposiciones del archivo fuente sin importes).',
  },
  'sin-informacion': { texto: 'Sin información', tono: 'neutral', icono: 'block', criterio: 'No hay corte disponible para el periodo consultado.' },
}

export const ORIGEN_CIFRA: Record<OrigenCifra, { texto: string; tono: TagTone; icono: string }> = {
  simulado: { texto: 'Dato simulado (demostración)', tono: 'warning', icono: 'science' },
  publicado: { texto: 'Dato publicado (fuente oficial)', tono: 'success', icono: 'verified' },
  calculado: { texto: 'Calculado por el prototipo sobre datos simulados', tono: 'info', icono: 'calculate' },
}

export function EstadoCifraTag({ estado }: { estado: EstadoCifra }) {
  const e = ESTADO_CIFRA[estado]
  return <Tag label={e.texto} tone={e.tono} icon={e.icono} />
}

function Dato({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-on-surface-variant">{k}</dt>
      <dd className="mt-0.5 text-[13px] text-on-surface">{children}</dd>
    </div>
  )
}

/** Conciliación de un saldo con el consolidado del Formato 02 (exclusiones metodológicas y residuo calculado). */
export function ConciliacionVista({ c, compacta = false }: { c: ConciliacionF02; compacta?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <table className="w-full border-collapse text-[13px] tabular-nums">
        <tbody>
          {c.pasos.map((p) => (
            <tr
              key={p.etiqueta}
              className={`border-b border-outline-variant ${p.tipo === 'resultado' ? 'font-semibold' : ''} ${
                p.tipo === 'diferencia' && p.valor !== 0 ? 'bg-error-container text-on-error-container' : ''
              }`}
            >
              <td className="w-6 py-1.5 pr-2 text-on-surface-variant">{p.operacion}</td>
              <td className="py-1.5 pr-3">
                {p.etiqueta}
                {p.nota && !compacta && <span className="block text-xs font-normal text-on-surface-variant">{p.nota}</span>}
              </td>
              <td className="whitespace-nowrap py-1.5 text-right">{formatCurrency(p.valor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {c.diferenciasPorCredito.length > 0 && (
        <details className="text-[13px]">
          <summary className="cursor-pointer font-medium text-on-surface-variant">
            Diferencias por crédito entre saldo al corte y saldo anterior + flujos ({c.diferenciasPorCredito.length}; total {formatCurrency(c.sumaDiferenciasPorCredito)})
          </summary>
          <ul className="mt-2 space-y-0.5 tabular-nums">
            {c.diferenciasPorCredito.map((d) => (
              <li key={d.creditoId} className="flex justify-between gap-3">
                <span>{d.credito}</span>
                <span>{formatCurrency(d.diferencia)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-on-surface-variant">
            Se muestran sin ajustar. El modelo las atribuye al redondeo de centavos de los pagos; pendiente de confirmar con SAFIN.
          </p>
        </details>
      )}
    </div>
  )
}

/**
 * Panel "¿De dónde sale esta cifra?": origen, regla, componentes (con acceso a su detalle),
 * diferencias sin ajustar y estado con criterio objetivo. Nunca presenta una advertencia como aprobación.
 */
export function PanelTrazabilidad({
  traza,
  conciliacion,
  etiquetaBoton = '¿De dónde sale?',
  botonClassName,
  presentacion = 'panel',
}: {
  traza: TrazaCifra
  /** Conciliación con un reporte específico (p. ej. Formato 02), si aplica. */
  conciliacion?: { titulo: string; href: string; c: ConciliacionF02 } | null
  etiquetaBoton?: string
  botonClassName?: string
  presentacion?: 'panel' | 'dialogo'
}) {
  const [abierto, setAbierto] = useState(false)
  const o = ORIGEN_CIFRA[traza.origen]
  const conFaltantes = traza.componentes.filter((c) => c.faltante || c.valor === null).length
  return (
    <>
      <Button variant="text" size="small" icon="manage_search" onClick={() => setAbierto(true)} aria-haspopup="dialog" className={botonClassName}>
        {etiquetaBoton}
        <span className="ds-visually-hidden"> {traza.titulo}</span>
      </Button>
      <ContenedorTraza open={abierto} onClose={() => setAbierto(false)} titulo={traza.titulo} presentacion={presentacion}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Text variant="headline-small" as="p" className="tabular-nums" style={{ fontWeight: 'var(--md-ref-weight-semibold)' }}>
              {traza.valor === null ? 'Sin información' : formatCurrency(traza.valor)}
            </Text>
            <div className="flex flex-wrap gap-2">
              <EstadoCifraTag estado={traza.estado} />
              <Tag label={o.texto} tone={o.tono} icon={o.icono} />
              <Tag label="No validado por SAFIN" icon="edit_note" tone="neutral" />
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Dato k="Periodo">{traza.periodo}</Dato>
            <Dato k="Unidad">{traza.unidad}</Dato>
            <Dato k="Fuente de los insumos">{traza.fuente}</Dato>
            <Dato k="Cómo se forma">{traza.regla}</Dato>
          </dl>

          <section aria-labelledby="traza-estado" className="flex flex-col gap-1.5">
            <Text variant="title-small" as="h3" id="traza-estado">
              Por qué tiene este estado
            </Text>
            <ul className="list-disc space-y-1 pl-5 text-[13px] text-on-surface">
              {traza.motivos.map((m) => (
                <li key={m}>{m}</li>
              ))}
              {traza.avisos.map((a) => (
                <li key={a} className="text-on-surface-variant">
                  {a}
                </li>
              ))}
            </ul>
            <Text variant="body-small" color="on-surface-variant">
              Criterio: {ESTADO_CIFRA[traza.estado].criterio}
            </Text>
          </section>

          {traza.componentes.length > 0 && (
            <section aria-labelledby="traza-componentes" className="flex flex-col gap-2">
              <Text variant="title-small" as="h3" id="traza-componentes">
                Componentes ({traza.componentes.length}
                {conFaltantes ? ` · ${conFaltantes} con faltantes` : ''})
              </Text>
              <table className="w-full table-fixed border-collapse text-[13px]">
                <caption className="ds-visually-hidden">Componentes de {traza.titulo}</caption>
                <thead>
                  <tr className="border-b border-outline-variant text-left text-xs text-on-surface-variant">
                    <th scope="col" className="py-1.5 pr-2 font-medium">
                      Componente
                    </th>
                    <th scope="col" className="w-[9.5rem] py-1.5 text-right font-medium">
                      Importe
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {traza.componentes.map((c) => (
                    <tr key={c.id} className="border-b border-outline-variant align-top">
                      <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                        <MarcaNivel nivel={c.nivel === 'seccion' ? 'banco' : c.nivel}>
                          {c.href ? (
                            <Button variant="text" size="small" href={c.href} className="-ml-2">
                              {c.etiqueta}
                            </Button>
                          ) : (
                            c.etiqueta
                          )}
                        </MarcaNivel>
                        {c.fuente && <span className="block pl-7 text-xs text-on-surface-variant">Fuente: {c.fuente}</span>}
                        {c.faltante && (
                          <span className="mt-1 block pl-7">
                            <Tag label={c.faltante} icon="report" tone="warning" className="!whitespace-normal" />
                          </span>
                        )}
                      </th>
                      <td className="whitespace-nowrap py-1.5 text-right tabular-nums">
                        {c.valor === null ? <span className="italic text-on-surface-variant">Sin importes</span> : formatCurrency(c.valor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="tabular-nums">
                  <tr className="font-semibold">
                    <td className="py-1.5">Suma de componentes</td>
                    <td className="py-1.5 text-right">{formatCurrency(traza.sumaComponentes)}</td>
                  </tr>
                  <tr>
                    <td className="py-1">Total presentado</td>
                    <td className="py-1 text-right">{traza.valor === null ? '—' : formatCurrency(traza.valor)}</td>
                  </tr>
                  <tr className={traza.diferencia !== 0 ? 'bg-error-container font-semibold text-on-error-container' : 'text-on-surface-variant'}>
                    <td className="py-1">Diferencia {traza.diferencia !== 0 ? '(se muestra sin ajustar)' : '(coinciden al centavo)'}</td>
                    <td className="py-1 text-right">{formatCurrency(traza.diferencia)}</td>
                  </tr>
                </tfoot>
              </table>
            </section>
          )}

          {conciliacion && (
            <section aria-labelledby="traza-conciliacion" className="flex flex-col gap-2">
              <Divider />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Text variant="title-small" as="h3" id="traza-conciliacion">
                  ¿Por qué difiere del {conciliacion.titulo}?
                </Text>
                <EstadoCifraTag estado={conciliacion.c.estado} />
              </div>
              <ConciliacionVista c={conciliacion.c} />
              <ul className="list-disc space-y-1 pl-5 text-[13px] text-on-surface">
                {conciliacion.c.motivos.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <div>
                <Button variant="outlined" size="small" icon="description" href={conciliacion.href}>
                  {`Abrir ${conciliacion.titulo}`}
                </Button>
              </div>
            </section>
          )}
        </div>
      </ContenedorTraza>
    </>
  )
}

function ContenedorTraza({ open, onClose, titulo, presentacion, children }: {
  open: boolean
  onClose: () => void
  titulo: string
  presentacion: 'panel' | 'dialogo'
  children: ReactNode
}) {
  if (presentacion === 'dialogo') {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        headline={titulo}
        fullScreenOnCompact
        actions={<Button variant="text" onClick={onClose}>Cerrar</Button>}
      >
        {open && children}
      </Dialog>
    )
  }
  return (
    <Drawer open={open} onClose={onClose} title={titulo} subtitle="Origen, composición y conciliación de la cifra">
      {children}
    </Drawer>
  )
}
