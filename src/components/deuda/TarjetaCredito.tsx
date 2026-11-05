/**
 * Presentación en tarjeta de un crédito: la misma información que la fila de la tabla de créditos
 * (explorador e Inicio), organizada para lectura rápida. No calcula nada nuevo.
 */
import { Link } from 'react-router-dom'
import { Button } from '@ds/index'
import { EstatusBadge } from '@/components/ui/Badge'
import { LogoBanco } from '@/components/ui/LogoBanco'
import { formatCurrency, formatDate, formatMillones } from '@/utils/format'
import { disposicionesTexto, dispuestoAlCorte, porcentajePagado, tasaAlCierre, type FilaCredito } from './columnasCreditos'

export function TarjetaCredito({ fila, corte, porcentaje, href }: { fila: FilaCredito; corte: string | null | undefined; porcentaje: number; href: string }) {
  const c = fila.credito
  const pagado = corte ? porcentajePagado(fila.saldo, dispuestoAlCorte(c, corte)) : null
  return (
    <article className="flex h-full w-full flex-col gap-4 rounded-tile border border-outline-variant bg-surface-container-lowest p-4" aria-labelledby={`tarjeta-credito-${c.id}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <LogoBanco acreedor={c.acreedor} />
          <div className="min-w-0">
            <Link id={`tarjeta-credito-${c.id}`} to={href} className="font-medium text-primary underline-offset-2 hover:underline">
              {c.nombre}
            </Link>
            <p className="text-xs text-on-surface-variant">
              {c.acreedor}
            </p>
            <p className="text-xs text-on-surface-variant">{c.srpu}</p>
          </div>
        </div>
        <EstatusBadge estatus={fila.estatus} />
      </header>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-on-surface-variant">Saldo al cierre</span>
        <span className="text-xl font-semibold tabular-nums">{formatCurrency(fila.saldo)}</span>
        <span className="text-xs text-on-surface-variant">
          de {formatMillones(c.montoContratado)} contratados · <span className="tabular-nums">{porcentaje.toFixed(1)} % del total</span>
        </span>
        {/* Avance de pago: capital amortizado sobre lo dispuesto al corte. */}
        {pagado !== null && (
          <span className="flex items-center gap-2 text-xs text-on-surface-variant">
            <span
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-container-highest"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Number(pagado.toFixed(1))}
              aria-label={`Pagado de ${c.nombre}`}
            >
              <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(pagado, pagado > 0 ? 1 : 0)}%` }} />
            </span>
            <span className="tabular-nums">{pagado.toFixed(1)} % pagado</span>
          </span>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-xs text-on-surface-variant">Tasa al cierre</dt>
          <dd className="whitespace-nowrap tabular-nums">{tasaAlCierre(c, corte)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-on-surface-variant">Vencimiento</dt>
          <dd className="tabular-nums">{formatDate(c.fechaVencimiento)}</dd>
          <dd className="text-[11px] text-on-surface-variant">contratado {c.fechaContratacion.slice(0, 4)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-on-surface-variant">Disposiciones</dt>
          <dd>
            <Link to={`/deuda/${c.id}?seccion=disposiciones`} className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline">
              {disposicionesTexto(c)}
              <span className="ds-visually-hidden"> disposiciones de {c.nombre}</span>
            </Link>
          </dd>
        </div>
      </dl>

      <div className="mt-auto flex justify-end border-t border-outline-variant pt-2">
        <Button variant="text" size="small" icon="visibility" href={href} aria-label={`Ver detalle de ${c.nombre}`}>
          Ver detalle
        </Button>
      </div>
    </article>
  )
}
