import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { Select } from '@/components/ui/Select'
import { RankedBarList } from '@/components/ui/RankedBarList'
import { SaldoLineChart } from '@/components/charts/SaldoLineChart'
import { SimulatedDataNotice } from '@/components/ui/States'
import { IconLayers, IconCoins, IconFileText } from '@/components/icons'
import {
  CORTES,
  CORTE_ACTUAL,
  totalSaldoEnCorte,
  capitalPagadoEnEjercicio,
  interesesPagadosEnEjercicio,
  creditosActivosEnCorte,
  composicionPorCategoria,
  composicionPorAcreedor,
  evolucionSaldoTotal,
} from '@/data'
import { formatCurrency } from '@/utils/format'
import { addMonths } from '@/utils/dates'

export default function Inicio() {
  const [corteId, setCorteId] = useState(CORTE_ACTUAL)

  const saldoTotal = useMemo(() => totalSaldoEnCorte(corteId), [corteId])
  const capitalEjercicio = useMemo(() => capitalPagadoEnEjercicio(corteId), [corteId])
  const interesesEjercicio = useMemo(() => interesesPagadosEnEjercicio(corteId), [corteId])
  const creditosActivos = useMemo(() => creditosActivosEnCorte(corteId), [corteId])
  const porCategoria = useMemo(() => composicionPorCategoria(corteId), [corteId])
  const porAcreedor = useMemo(() => composicionPorAcreedor(corteId), [corteId])
  const evolucion = useMemo(() => {
    const desde = addMonths(corteId, -23)
    const inicioReal = desde < CORTES[0].id ? CORTES[0].id : desde
    return evolucionSaldoTotal(inicioReal, corteId)
  }, [corteId])

  const corte = CORTES.find((c) => c.id === corteId)!

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-ink-500">
            ¿Cuál es el estado actual de la deuda y desde qué corte estoy viendo la información?
          </p>
        </div>
        <div className="w-48">
          <Select label="Corte de información" value={corteId} onChange={(e) => setCorteId(e.target.value)}>
            {[...CORTES].reverse().map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Saldo total de deuda" value={formatCurrency(saldoTotal)} hint={`Al corte de ${corte.label.toLowerCase()}`} />
        <StatCard label="Capital pagado en el ejercicio" value={formatCurrency(capitalEjercicio)} tone="positive" hint={`Enero–${corte.label}`} />
        <StatCard label="Intereses pagados en el ejercicio" value={formatCurrency(interesesEjercicio)} hint={`Enero–${corte.label}`} />
        <StatCard label="Créditos activos" value={String(creditosActivos)} hint="Vigentes o próximos a vencer" />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title="Evolución del saldo" subtitle="Saldo total de la deuda, últimos 24 cortes" />
          <SaldoLineChart data={evolucion} />
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Composición de la deuda" subtitle="Por tipo de acreedor" />
          <RankedBarList items={porCategoria} />
          <div className="my-4 border-t border-ink-100" />
          <div className="mb-2 text-xs font-medium text-ink-500">Desglose por acreedor</div>
          <RankedBarList items={porAcreedor} />
        </Card>
      </div>

      <Card>
        <CardHeader title="Accesos rápidos" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            to="/deuda"
            className="flex items-center gap-3 rounded-md border border-ink-200 px-4 py-3 text-sm font-medium text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50/60"
          >
            <IconLayers className="text-brand-700" />
            Consultar deuda
          </Link>
          <Link
            to="/pagos"
            className="flex items-center gap-3 rounded-md border border-ink-200 px-4 py-3 text-sm font-medium text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50/60"
          >
            <IconCoins className="text-brand-700" />
            Consultar pagos
          </Link>
          <Link
            to="/reportes"
            className="flex items-center gap-3 rounded-md border border-ink-200 px-4 py-3 text-sm font-medium text-ink-700 transition-colors hover:border-brand-300 hover:bg-brand-50/60"
          >
            <IconFileText className="text-brand-700" />
            Generar reporte
          </Link>
        </div>
      </Card>

      <SimulatedDataNotice />
    </div>
  )
}
