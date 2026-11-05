/**
 * Columnas de la tabla de créditos (mismas en el explorador de la deuda y en Inicio): crédito con logo y
 * SRPU, banco y tipo de banca, saldo al cierre y monto contratado, tasa al cierre, vencimiento, estatus y
 * disposiciones. Todo se lee al corte indicado; no se calcula nada nuevo.
 */
import { Button } from '@ds/index'
import type { Column } from '@/components/ui/Table'
import { EstatusBadge } from '@/components/ui/Badge'
import { LogoBanco } from '@/components/ui/LogoBanco'
import { disposicionesConRegistro, sobretasaVigente } from '@/data'
import { formatCurrency, formatDate, formatMillones, formatPercent } from '@/utils/format'
import type { Credito, EstatusCredito } from '@/types'

export interface FilaCredito {
  credito: Credito
  saldo: number
  estatus: EstatusCredito
}

/** Tasa al cierre: referencia + sobretasa vigente en el corte. */
export const tasaAlCierre = (c: Credito, corte: string | null | undefined) => `${c.tasaReferenciaNombre} + ${formatPercent(corte ? sobretasaVigente(c.historialSobretasa, corte) : 0, 2)}`

/** Disposiciones con importes en el prototipo frente a las registradas en el archivo fuente (no se inventan faltantes). */
/** Capital dispuesto al corte: suma de lo dispuesto en las disposiciones hechas hasta ese mes. */
export function dispuestoAlCorte(c: Credito, corte: string): number {
  return c.disposiciones.filter((d) => d.fechaDisposicion.slice(0, 7) <= corte).reduce((s, d) => s + d.montoDispuesto, 0)
}

/**
 * Porcentaje pagado: capital amortizado sobre el capital dispuesto al corte, 1 − saldo / dispuesto
 * (0–100). Sin capital dispuesto devuelve null (dato faltante, no cero).
 */
export function porcentajePagado(saldo: number, dispuesto: number): number | null {
  if (dispuesto <= 0) return null
  return Math.min(100, Math.max(0, (1 - saldo / dispuesto) * 100))
}

export function disposicionesTexto(c: Credito): string {
  const registradas = disposicionesConRegistro(c).filas.length
  const conDatos = c.disposiciones.length
  return conDatos === registradas ? `${conDatos}` : `${conDatos} de ${registradas}`
}

export function columnasCreditosDeuda({ corte, mostrarBanco = true }: { corte: string | null | undefined; mostrarBanco?: boolean }): Column<FilaCredito>[] {
return [
  {
    key: 'credito',
    header: 'Crédito',
    sortValue: (r) => r.credito.nombre,
    render: (r) => (
      <span className="flex items-center gap-2">
        <LogoBanco acreedor={r.credito.acreedor} />
        <span className="flex max-w-[10.5rem] flex-col whitespace-normal">
          <span>{r.credito.nombre}</span>
          <span className="text-xs font-normal text-on-surface-variant">
            {r.credito.srpu}
          </span>
        </span>
      </span>
    ),
  },
  // Con un banco elegido, la columna Banco es redundante (ya está en el título y en los filtros).
  ...(mostrarBanco
    ? [
        {
          key: 'banco',
          header: 'Banco',
          sortValue: (r: FilaCredito) => r.credito.acreedor,
          render: (r: FilaCredito) => (
            <span className="flex flex-col">
              <span>{r.credito.acreedor}</span>
              <span className="text-xs text-on-surface-variant">{r.credito.categoria}</span>
            </span>
          ),
        },
      ]
    : []),
  {
    key: 'saldo',
    header: 'Saldo al cierre',
    align: 'right',
    sortValue: (r) => r.saldo,
    render: (r) => (
      <span className="flex flex-col items-end">
        <span>{formatCurrency(r.saldo)}</span>
        <span className="text-xs text-on-surface-variant">de {formatMillones(r.credito.montoContratado)} contratados</span>
      </span>
    ),
  },
  {
    key: 'tasa',
    header: 'Tasa al cierre',
    hideBelow: 'medium',
    sortValue: (r) => (corte ? sobretasaVigente(r.credito.historialSobretasa, corte) : 0),
    render: (r) => tasaAlCierre(r.credito, corte),
  },
  {
    key: 'vencimiento',
    header: 'Vencimiento',
    hideBelow: 'medium',
    sortValue: (r) => r.credito.fechaVencimiento,
    render: (r) => (
      <span className="flex flex-col">
        <span>{formatDate(r.credito.fechaVencimiento)}</span>
        <span className="text-xs text-on-surface-variant">contratado {r.credito.fechaContratacion.slice(0, 4)}</span>
      </span>
    ),
  },
  { key: 'estatus', header: 'Estatus', sortValue: (r) => r.estatus, render: (r) => <EstatusBadge estatus={r.estatus} /> },
  {
    key: 'disposiciones',
    header: 'Disposiciones',
    align: 'right',
    render: (r) => {
      // Registradas en el archivo fuente vs con importes en el prototipo (no se inventan las faltantes).
      const registradas = disposicionesConRegistro(r.credito).filas.length
      const conDatos = r.credito.disposiciones.length
      return (
        <Button variant="text" size="small" href={`/deuda/${r.credito.id}?seccion=disposiciones`}>
          {conDatos === registradas ? `${conDatos}` : `${conDatos} de ${registradas}`}
          <span className="ds-visually-hidden"> disposiciones de {r.credito.nombre}</span>
        </Button>
      )
    },
  },
]
}
