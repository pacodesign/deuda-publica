import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BentoGrid, Button, Card, Divider, Text, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { DataTable, ordenATexto, ordenDesdeTexto, type Column } from '@/components/ui/Table'
import { EmptyState, LoadingState, SimulatedDataNotice } from '@/components/ui/States'
import { PeriodoEstadoNotice, PeriodoSelector } from '@/components/ui/PeriodoSelector'
import { ResultBarChart } from '@/components/charts/ResultBarChart'
import { useAppState } from '@/context/AppStateContext'
import {
  CREDITOS,
  agrupacionesPermitidas,
  ejecutarConsulta,
  ESCENARIOS_RAPIDOS,
  type ConsultaParams,
  type TipoConsulta,
  type Mostrar,
  type AgruparPor,
  type ResultadoConsulta,
  type FilaResultado,
} from '@/data'
import { formatCurrency } from '@/utils/format'
import { monthLabel } from '@/utils/dates'
import { serializarPeriodo, type Periodo } from '@/utils/periodos'

const DEFAULT_PARAMS: ConsultaParams = {
  tipo: 'Pagos',
  mostrar: 'Capital + intereses',
  agruparPor: 'Banco',
}

const TIPOS: TipoConsulta[] = ['Pagos', 'Saldos', 'Intereses', 'Amortizaciones']
const MOSTRAR: Mostrar[] = ['Capital', 'Intereses', 'Capital + intereses']

/**
 * Parámetros de la consulta en la URL (?consulta=, ?mostrar=, ?agrupar=, ?resaltar=): otras vistas
 * enlazan una consulta ya armada, y al volver de un detalle el resultado se restaura.
 * El cálculo es siempre el del motor existente (ejecutarConsulta).
 */
function leerConsulta(sp: URLSearchParams): ConsultaParams | null {
  const tipo = sp.get('consulta') as TipoConsulta | null
  if (!tipo || !TIPOS.includes(tipo)) return null
  const mostrar = (MOSTRAR as string[]).includes(sp.get('mostrar') ?? '') ? (sp.get('mostrar') as Mostrar) : DEFAULT_PARAMS.mostrar
  const agrupar = sp.get('agrupar') as AgruparPor | null
  return { tipo, mostrar, agruparPor: agrupar && agrupacionesPermitidas(tipo).includes(agrupar) ? agrupar : 'Banco' }
}

/** Destino de profundidad de una fila del resultado, según cómo se agrupó. */
function detalleDeFila(agruparPor: AgruparPor, clave: string): string | undefined {
  if (agruparPor === 'Banco') return `/deuda?banco=${encodeURIComponent(clave)}&vista=creditos`
  if (agruparPor === 'Tipo de deuda') return `/deuda?tipo=${encodeURIComponent(clave)}&vista=creditos`
  if (agruparPor === 'Crédito') {
    const c = CREDITOS.find((x) => x.nombre === clave)
    return c ? `/deuda/${c.id}` : undefined
  }
  return undefined
}

export default function ConsultaPersonalizada() {
  const navigate = useNavigate()
  const [sp, setSp] = useSearchParams()
  const desdeUrl = leerConsulta(sp)
  const [params, setParams] = useState<ConsultaParams>(desdeUrl ?? DEFAULT_PARAMS)
  const [resultado, setResultado] = useState<ResultadoConsulta | null>(null)
  const [cargando, setCargando] = useState(false)
  const { periodo, setPeriodo } = useAppState()
  const resaltar = sp.get('resaltar') ?? undefined
  const orden = ordenDesdeTexto(sp.get('orden'))

  function correr(p: ConsultaParams, per: Periodo) {
    ultimaEjecutada.current = `${p.tipo}|${p.mostrar}|${p.agruparPor}|${serializarPeriodo(per)}`
    setCargando(true)
    setResultado(null)
    setSp(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('consulta', p.tipo)
        next.set('mostrar', p.mostrar)
        next.set('agrupar', p.agruparPor)
        return next
      },
      { replace: true },
    )
    window.setTimeout(() => {
      setResultado(ejecutarConsulta(p, per))
      setCargando(false)
    }, 300)
  }

  // Consulta en la URL (enlace, regreso desde un detalle, Atrás/Adelante): se ejecuta cada vez que
  // cambian sus parámetros o el periodo, y nunca deja visible el resultado de otra consulta.
  const claveUrl = desdeUrl ? `${desdeUrl.tipo}|${desdeUrl.mostrar}|${desdeUrl.agruparPor}|${serializarPeriodo(periodo)}` : null
  const ultimaEjecutada = useRef<string | null>(null)
  useEffect(() => {
    if (desdeUrl && claveUrl !== ultimaEjecutada.current) {
      ultimaEjecutada.current = claveUrl
      setParams(desdeUrl)
      correr(desdeUrl, periodo)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveUrl])

  const mostrarDeshabilitado = params.tipo !== 'Pagos'

  // Capital e intereses en columnas separadas cuando el resultado los trae (nunca se mezclan en una sola cifra sin desglose).
  const conDesglose = params.tipo === 'Pagos' && params.mostrar === 'Capital + intereses'
  const columnas: Column<FilaResultado>[] = [
    { key: 'clave', header: params.agruparPor, sortValue: (f) => f.clave, render: (f) => f.clave },
    ...(conDesglose
      ? [
          { key: 'capital', header: 'Capital', align: 'right' as const, sortValue: (f: FilaResultado) => f.capital ?? 0, render: (f: FilaResultado) => formatCurrency(f.capital ?? 0) },
          { key: 'intereses', header: 'Intereses', align: 'right' as const, sortValue: (f: FilaResultado) => f.intereses ?? 0, render: (f: FilaResultado) => formatCurrency(f.intereses ?? 0) },
        ]
      : []),
    { key: 'valor', header: resultado?.etiquetaValor ?? 'Valor', align: 'right', sortValue: (f) => f.valor, render: (f) => formatCurrency(f.valor) },
  ]
  const conDetalle = ['Banco', 'Crédito', 'Tipo de deuda'].includes(params.agruparPor)

  return (
    <div className="flex flex-col gap-6">
      <Text variant="body-medium" color="on-surface-variant" className="max-w-2xl">
        Genera consultas sobre pagos, saldos, intereses y amortizaciones sin reconstruir la información en Excel.
      </Text>

      <BentoGrid>
      <Tile title="Generador de consultas" icon="query_stats">
        <div className="flex flex-wrap gap-4">
          <Select
            label="Quiero consultar"
            value={params.tipo}
            onChange={(e) => {
              const tipo = e.target.value as TipoConsulta
              setParams((p) => ({
                ...p,
                tipo,
                agruparPor: agrupacionesPermitidas(tipo).includes(p.agruparPor) ? p.agruparPor : 'Banco',
              }))
            }}
          >
            {(['Pagos', 'Saldos', 'Intereses', 'Amortizaciones'] as TipoConsulta[]).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>

          <Select
            label="Mostrar"
            value={params.mostrar}
            disabled={mostrarDeshabilitado}
            onChange={(e) => setParams((p) => ({ ...p, mostrar: e.target.value as Mostrar }))}
          >
            {(['Capital', 'Intereses', 'Capital + intereses'] as Mostrar[]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>

          <Select
            label="Agrupar por"
            value={params.agruparPor}
            onChange={(e) => setParams((p) => ({ ...p, agruparPor: e.target.value as AgruparPor }))}
          >
            {agrupacionesPermitidas(params.tipo).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </Select>
        </div>

        <Divider />
        <PeriodoSelector mostrarComparacion={false} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Text variant="body-small" color="on-surface-variant">
            {params.tipo === 'Saldos' ? 'Saldo al último cierre del periodo' : 'Suma de pagos del periodo'}
          </Text>
          <Button icon="search" onClick={() => correr(params, periodo)}>
            Consultar
          </Button>
        </div>
      </Tile>

      <Tile title="Escenarios rápidos" icon="bolt" subtitle="Preguntas frecuentes del área" variant="tonal">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {ESCENARIOS_RAPIDOS.map((esc) => (
            <Card
              key={esc.id}
              as="button"
              interactive
              className="text-left"
              onClick={() => {
                setParams(esc.params)
                setPeriodo(esc.periodo)
                correr(esc.params, esc.periodo)
              }}
            >
              <Text variant="title-small" as="span" className="block">
                {esc.nombre}
              </Text>
              <Text variant="body-small" color="on-surface-variant" as="span" className="mt-0.5 block">
                {esc.descripcion}
              </Text>
            </Card>
          ))}
        </div>
      </Tile>
      </BentoGrid>

      {cargando && <LoadingState label="Ejecutando consulta…" />}

      {!cargando && resultado && (
        <BentoGrid>
        <Tile
            icon="table_chart"
            title="Resultado"
            subtitle={`${resultado.resuelto.etiqueta} · agrupado por ${params.agruparPor.toLowerCase()}${
              resultado.resuelto.corteSaldo && params.tipo === 'Saldos'
                ? ` · saldo al cierre de ${monthLabel(resultado.resuelto.corteSaldo).toLowerCase()}`
                : ''
            }`}
          >
          <PeriodoEstadoNotice resuelto={resultado.resuelto} />
          <Card variant="filled">
            <Text variant="label-large" color="on-surface-variant">
              Total — {resultado.etiquetaValor}
            </Text>
            <Text variant="headline-small" as="p" className="mt-1 tabular-nums" style={{ fontWeight: 'var(--md-ref-weight-semibold)' }}>
              {formatCurrency(resultado.total)}
            </Text>
          </Card>

          {resultado.filas.length === 0 ? (
            <EmptyState title="Sin resultados" description="No hay movimientos para los parámetros seleccionados." />
          ) : (
            <div className={`grid grid-cols-1 gap-6 ${conDesglose ? '' : 'lg:grid-cols-2'}`}>
              <ResultBarChart data={resultado.filas} />
              <DataTable
                columns={columnas}
                rows={resultado.filas}
                rowKey={(f) => f.clave}
                caption={`Resultado por ${params.agruparPor.toLowerCase()}`}
                activeRowKey={resaltar}
                orden={orden}
                onOrdenChange={(o) =>
                  setSp(
                    (prev) => {
                      const next = new URLSearchParams(prev)
                      next.set('orden', ordenATexto(o))
                      return next
                    },
                    { replace: true },
                  )
                }
                rowLabel={conDetalle ? 'ver detalle' : undefined}
                onRowClick={
                  conDetalle
                    ? (f) => {
                        const destino = detalleDeFila(params.agruparPor, f.clave)
                        if (destino) navigate(destino)
                      }
                    : undefined
                }
              />
            </div>
          )}
        </Tile>
        </BentoGrid>
      )}

      {!cargando && !resultado && (
        <EmptyState
          title="Aún no has ejecutado ninguna consulta"
          description="Configura los parámetros o elige un escenario rápido para ver resultados."
        />
      )}

      <SimulatedDataNotice />
    </div>
  )
}
