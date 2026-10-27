import { ConciliacionVista, EstadoCifraTag } from '@/components/trazabilidad/PanelTrazabilidad'
import { conciliarFormato02 } from '@/data/trazabilidad'
import type { Formato02, TotalesF02, FilaCreditoF02 } from '@/data/reportes/formato02'
import { formatearCelda } from './TablaBloqueVista'
import { formatDate } from '@/utils/format'
import { monthLabel } from '@/utils/dates'

const m = (v: number | null) => formatearCelda(v, 'moneda')
const anio = (mk: string) => mk.slice(0, 4)

function CeldasTotales({ t }: { t: TotalesF02 }) {
  return (
    <>
      <td className="px-1.5 py-1 text-right">{t.montoAnterior === null ? 'Sin corte' : m(t.montoAnterior)}</td>
      <td className="px-1.5 py-1 text-right">{m(t.endeudamiento)}</td>
      <td className="px-1.5 py-1 text-right">{m(t.desendeudamiento)}</td>
      <td className="px-1.5 py-1 text-right text-on-surface-variant">—</td>
      <td className="px-1.5 py-1 text-right text-on-surface-variant">—</td>
      <td className="px-1.5 py-1 text-right">{m(t.interesesPagados)}</td>
      <td className="px-1.5 py-1 text-right">{m(t.saldoAlCorte)}</td>
      <td />
      <td />
    </>
  )
}

function FilaCredito({ f }: { f: FilaCreditoF02 }) {
  return (
    <tr className="border-b border-outline-variant">
      <td className="px-1.5 py-1 pl-4">{f.acreedor}</td>
      <td className="px-1.5 py-1">{f.credito}</td>
      <td className="px-1.5 py-1 text-on-surface-variant">{f.claveRpu}</td>
      <td className="px-1.5 py-1 text-right">{f.montoAnterior === null ? 'Sin corte' : m(f.montoAnterior)}</td>
      <td className="px-1.5 py-1 text-right">{m(f.endeudamiento)}</td>
      <td className="px-1.5 py-1 text-right">{m(f.desendeudamiento)}</td>
      <td className="px-1.5 py-1 text-right text-on-surface-variant">{m(f.descuentos)}</td>
      <td className="px-1.5 py-1 text-right text-on-surface-variant">{m(f.revaluaciones)}</td>
      <td className="px-1.5 py-1 text-right">{m(f.interesesPagados)}</td>
      <td className="px-1.5 py-1 text-right font-medium">{m(f.saldoAlCorte)}</td>
      <td className="px-1.5 py-1">{formatDate(f.vencimiento)}</td>
      <td className="px-1.5 py-1 text-right text-on-surface-variant">{f.diferenciaConciliacion === null ? '—' : m(f.diferenciaConciliacion)}</td>
    </tr>
  )
}

/** Vista del Formato 02 con la estructura de la hoja del área. */
export function Formato02Vista({ f }: { f: Formato02 }) {
  const conciliacion = conciliarFormato02(f)
  const columnas = [
    'Acreedor',
    'No. de crédito',
    'Clave RPU',
    `Monto al 31 dic ${anio(f.corteAnterior)}`,
    'Endeudamiento',
    'Desendeudamiento',
    'Descuentos',
    'Revaluaciones',
    'Intereses pagados',
    `Saldo al ${monthLabel(f.corteSaldo).toLowerCase()}`,
    'Vencimiento',
    'Dif. conciliación',
  ]
  return (
    <div className="space-y-4">
      <div className="text-center text-xs">
        <p className="font-semibold uppercase">Estado de la deuda pública a cargo del Poder Ejecutivo del Estado de Campeche</p>
        <p className="uppercase text-on-surface-variant">En periodo de amortización · (en pesos)</p>
      </div>
      <div className="overflow-x-auto scrollbar-thin print:overflow-visible">
        <table className="tabla-f02 w-full border-collapse text-[10.5px] tabular-nums">
          <thead>
            <tr className="border-y border-outline-variant bg-surface-container-low">
              {columnas.map((c, i) => (
                <th key={c} scope="col" className={`px-1.5 py-1.5 font-semibold uppercase text-on-surface-variant ${i >= 3 && i !== 10 ? 'text-right' : 'text-left'}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-outline-variant bg-primary-container/40 font-semibold">
              <td className="px-1.5 py-1" colSpan={3}>
                CONSOLIDADO
              </td>
              <CeldasTotales t={f.consolidado} />
            </tr>
            {f.secciones.map((s) => (
              <SeccionFilas key={s.id} s={s} />
            ))}
            {[...f.sinInformacion, f.municipal].map((s) => (
              <tr key={s.titulo} className="border-b border-outline-variant">
                <td className="px-1.5 py-1.5 font-semibold uppercase" colSpan={3}>
                  {s.titulo}
                </td>
                <td className="px-1.5 py-1.5 italic text-on-surface-variant" colSpan={9}>
                  {s.nota}
                </td>
              </tr>
            ))}
            {f.municipal.consolidado?.filas.map((mun) => (
              <tr key={mun.municipio} className="border-b border-outline-variant bg-warning-container/40">
                <td className="px-1.5 py-1 pl-4">{mun.municipio}</td>
                <td className="px-1.5 py-1 text-on-surface-variant" colSpan={2}>
                  Captura simulada · {mun.mesesIncluidos.length} de 3 meses{mun.completo ? '' : ' (incompleto)'}
                </td>
                <td className="px-1.5 py-1 text-right text-on-surface-variant">Sin dato</td>
                <td className="px-1.5 py-1 text-right">{m(mun.disposiciones)}</td>
                <td className="px-1.5 py-1 text-right">{m(mun.amortizaciones)}</td>
                <td className="px-1.5 py-1 text-right text-on-surface-variant">—</td>
                <td className="px-1.5 py-1 text-right text-on-surface-variant">—</td>
                <td className="px-1.5 py-1 text-right">{m(mun.intereses)}</td>
                <td className="px-1.5 py-1 text-right font-medium">{mun.saldoFinal === null ? 'Sin dato' : m(mun.saldoFinal)}</td>
                <td />
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="no-cortar flex flex-col gap-2 rounded-md bg-surface-container-low px-4 py-3 text-xs" aria-labelledby="f02-conciliacion">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="f02-conciliacion" className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
            Conciliación con el saldo de la plataforma
          </h3>
          <EstadoCifraTag estado={conciliacion.estado} />
        </div>
        <ConciliacionVista c={conciliacion} compacta />
        <ul className="space-y-0.5 text-on-surface">
          {conciliacion.motivos.map((m) => (
            <li key={m}>• {m}</li>
          ))}
        </ul>
        <p className="text-on-surface-variant">{f.conciliacion.explicacion}</p>
      </section>

      <ul className="space-y-0.5 text-[10.5px] text-on-surface-variant">
        {f.notas.map((n) => (
          <li key={n}>• {n}</li>
        ))}
        <li>• Dif. conciliación = saldo al corte − (saldo anterior + endeudamiento − desendeudamiento). Se muestra sin ajustar; el modelo la atribuye al redondeo de centavos de los pagos (pendiente de confirmar con SAFIN).</li>
      </ul>
    </div>
  )
}

function SeccionFilas({ s }: { s: Formato02['secciones'][number] }) {
  return (
    <>
      <tr>
        <td className="px-1.5 pb-1 pt-3 font-semibold uppercase text-on-surface" colSpan={12}>
          {s.titulo}
          {!s.sumaEnConsolidado && <span className="ml-2 font-normal normal-case text-on-surface-variant">(no se suma al consolidado)</span>}
        </td>
      </tr>
      {s.subsecciones.map((sub) => (
        <FragmentoSub key={sub.titulo} sub={sub} />
      ))}
      <tr className="border-b border-outline-variant font-semibold">
        <td className="px-1.5 py-1" colSpan={3}>
          Total
        </td>
        <CeldasTotales t={s.total} />
      </tr>
      {s.nota && (
        <tr>
          <td className="px-1.5 py-1 text-[10px] italic text-on-surface-variant" colSpan={12}>
            {s.nota}
          </td>
        </tr>
      )}
    </>
  )
}

function FragmentoSub({ sub }: { sub: Formato02['secciones'][number]['subsecciones'][number] }) {
  return (
    <>
      <tr>
        <td className="px-1.5 py-1 pl-3 text-on-surface-variant" colSpan={12}>
          {sub.titulo}
          {sub.filas.length === 0 && sub.sinFilas && <span className="ml-2 italic text-on-surface-variant">· {sub.sinFilas}</span>}
        </td>
      </tr>
      {sub.filas.map((f) => (
        <FilaCredito key={f.creditoId} f={f} />
      ))}
    </>
  )
}
