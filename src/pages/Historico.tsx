import { useMemo, useState } from 'react'
import { BentoGrid, SegmentedButton, Text, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { StatCard } from '@/components/ui/StatCard'
import { RankedBarList } from '@/components/ui/RankedBarList'
import { InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { CORTES, CORTE_ACTUAL, CREDITOS, fotografiaEnCorte } from '@/data'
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Text variant="body-medium" color="on-surface-variant" className="max-w-xl">
          Consulta el estado de la deuda tal como se veía en una fecha pasada. La información histórica se
          consulta, no se modifica: cada corte es una fotografía independiente.
        </Text>
        <div>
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

      <BentoGrid>
        <StatCard span={4} spanMedium={2} label="Saldo insoluto al cierre" value={formatCurrency(foto.saldoTotal)} hint={`Existencia al cierre de ${corte.label.toLowerCase()}`} />
        <StatCard
          span={4}
          spanMedium={2}
          label="Capital pagado acumulado"
          value={formatCurrency(foto.capitalAcumulado)}
          hint={`Suma de pagos desde ${inicioDatos} (inicio de los datos del prototipo) a ${corte.label.toLowerCase()}`}
        />
        <StatCard
          span={4}
          spanMedium={2}
          label="Intereses pagados acumulados"
          value={formatCurrency(foto.interesesAcumulado)}
          hint={`Suma de pagos desde ${inicioDatos} (inicio de los datos del prototipo) a ${corte.label.toLowerCase()}`}
        />

        <Tile
          title="Desglose"
          icon="bar_chart"
          subtitle={`Saldo al ${corte.label.toLowerCase()}`}
          actions={
            <SegmentedButton
              size="small"
              aria-label="Desglose por"
              options={(['Banco', 'Crédito', 'Tipo de deuda'] as Desglose[]).map((d) => ({ value: d, label: d }))}
              value={desglose}
              onChange={setDesglose}
            />
          }
        >
          <RankedBarList
            items={items}
            enlace={(i) =>
              desglose === 'Banco'
                ? `/deuda?banco=${encodeURIComponent(i.clave)}`
                : desglose === 'Tipo de deuda'
                  ? `/deuda?tipo=${encodeURIComponent(i.clave)}`
                  : (() => {
                      const c = CREDITOS.find((x) => x.nombre === i.clave)
                      return c ? `/deuda/${c.id}?periodo=${corteId}` : undefined
                    })()
            }
          />
        </Tile>
      </BentoGrid>

      <SimulatedDataNotice />
    </div>
  )
}
