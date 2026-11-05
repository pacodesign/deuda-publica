/**
 * Presentación en tarjeta de un crédito: la misma información que la fila de la tabla de créditos
 * (explorador e Inicio), organizada para lectura rápida. No calcula nada nuevo.
 */
import { Link } from 'react-router-dom'
import { EstatusBadge } from '@/components/ui/Badge'
import { LogoBanco } from '@/components/ui/LogoBanco'
import { ContadorMoneda, ContadorPorcentaje } from '@/components/ui/ContadorMoneda'
import { formatCurrency, formatDate, formatMillones } from '@/utils/format'
import { disposicionesTexto, dispuestoAlCorte, porcentajePagado, tasaAlCierre, type FilaCredito } from './columnasCreditos'

export function TarjetaCredito({ fila, corte, porcentaje, href }: { fila: FilaCredito; corte: string | null | undefined; porcentaje: number; href: string }) {
  const c = fila.credito
  const pagado = corte ? porcentajePagado(fila.saldo, dispuestoAlCorte(c, corte)) : null
  return (
    // Toda la tarjeta es clicable: el enlace del nombre se extiende a toda la superficie (::after) y el enlace
    // de disposiciones queda por encima. Así no hay controles anidados.
    <article
      className="relative flex h-full w-full flex-col gap-4 rounded-tile bg-surface-container-lowest p-4 transition-shadow hover:shadow-md focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary"
      aria-labelledby={`tarjeta-credito-${c.id}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <LogoBanco acreedor={c.acreedor} />
          <div className="min-w-0">
            <Link
              id={`tarjeta-credito-${c.id}`}
              to={href}
              className="font-medium text-primary underline-offset-2 outline-none after:absolute after:inset-0 after:rounded-tile after:content-[''] hover:underline"
            >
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
        <span className="text-xl font-semibold tabular-nums">
          <ContadorMoneda valor={fila.saldo} />
        </span>
        <span className="text-xs text-on-surface-variant">
          de {formatMillones(c.montoContratado)} contratados · <ContadorPorcentaje valor={porcentaje} sufijo=" del total" />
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
              <span className="block h-full rounded-full bg-primary transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: `${Math.max(pagado, pagado > 0 ? 1 : 0)}%` }} />
            </span>
            <ContadorPorcentaje valor={pagado} sufijo=" pagado" />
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
            <Link to={`/deuda/${c.id}?seccion=disposiciones`} className="relative z-10 inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline">
              {disposicionesTexto(c)}
              <span className="ds-visually-hidden"> disposiciones de {c.nombre}</span>
            </Link>
          </dd>
        </div>
      </dl>

    </article>
  )
}
