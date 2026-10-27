import { useMemo, useState } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { RankedBarList } from '@/components/ui/RankedBarList'
import { InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { CORTES, CORTE_ACTUAL, fotografiaEnCorte } from '@/data'
import { formatCurrency } from '@/utils/format'

type Desglose = 'Banco' | 'Crédito' | 'Tipo de deuda'

export default function Historico() {
  const [corteId, setCorteId] = useState(CORTE_ACTUAL)
  const [desglose, setDesglose] = useState<Desglose>('Banco')

  const foto = useMemo(() => fotografiaEnCorte(corteId), [corteId])
  const corte = CORTES.find((c) => c.id === corteId)!
  const inicioDatos = CORTES[0].label.toLowerCase()

  const items = desglose === 'Banco' ? foto.porBanco : desglose === 'Crédito' ? foto.porCredito : foto.porTipo

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-xl text-xs text-on-surface-variant">
          Consulta el estado de la deuda tal como se veía en una fecha pasada. La información histórica se
          consulta, no se modifica: cada corte es una fotografía independiente.
        </p>
        <div className="w-52">
          <Select label="Fecha de corte" value={corteId} onChange={(e) => setCorteId(e.target.value)}>
            {[...CORTES].reverse().map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <InlineNotice tone="info">
        Fotografía al {corte.label}. Una nueva carga no modifica este corte ni los anteriores.
      </InlineNotice>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Saldo insoluto al cierre" value={formatCurrency(foto.saldoTotal)} hint={`Existencia al cierre de ${corte.label.toLowerCase()}`} />
        <StatCard
          label="Capital pagado acumulado"
          value={formatCurrency(foto.capitalAcumulado)}
          hint={`Suma de pagos desde ${inicioDatos} (inicio de los datos del prototipo) a ${corte.label.toLowerCase()}`}
          tone="positive"
        />
        <StatCard
          label="Intereses pagados acumulados"
          value={formatCurrency(foto.interesesAcumulado)}
          hint={`Suma de pagos desde ${inicioDatos} (inicio de los datos del prototipo) a ${corte.label.toLowerCase()}`}
        />
      </div>

      <Card>
        <CardHeader
          title="Desglose"
          subtitle={`Saldo al ${corte.label.toLowerCase()}`}
          action={
            <div className="flex gap-1 rounded-md bg-surface-container-high p-0.5">
              {(['Banco', 'Crédito', 'Tipo de deuda'] as Desglose[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setDesglose(d)}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                    desglose === d ? 'bg-tile text-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          }
        />
        <RankedBarList items={items} />
      </Card>

      <SimulatedDataNotice />
    </div>
  )
}
