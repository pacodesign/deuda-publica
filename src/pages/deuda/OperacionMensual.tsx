import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Button, Chip, Icon, Tag, Text, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { DataTable, type Column } from '@/components/ui/Table'
import { EmptyState, InlineNotice, SimulatedDataNotice } from '@/components/ui/States'
import { MarcaNivel, NIVELES } from '@/navegacion/niveles'
import { hrefExplorador } from '@/navegacion/contexto'
import {
  MESES,
  PARAM_DISPOSICION,
  PARAM_MES,
  aniosOperativos,
  dentroDeVigencia,
  disposicionesOperativas,
  etiquetaMesOperativo,
  mesOperativo,
  parseMesOperativo,
  recordarOperacion,
  type DisposicionOperativa,
} from '@/navegacion/operacionMensual'
import { creditoPorId } from '@/data'
import { ETIQUETA_CORRESPONDENCIA, discrepanciaDe, type EstadoCorrespondencia } from '@/data/operacion/correspondencia'
import { datosBaseDisposicion, esPendiente, insumosDisposicion } from '@/data/operacion/insumos'
import type { Credito } from '@/types'
import { claveBorrador, leerBorrador } from '@/data/operacion/borrador'
import { estadoCapturaBancaria } from '@/data/operacion/revision'
import { ContextoInsumos, PreparacionInsumos } from '@/components/operacion/PreparacionInsumos'
import { ConsolidadoCredito } from '@/components/operacion/ConsolidadoCredito'
import styles from './OperacionMensual.module.css'
import { notificarPrueba } from '@/pruebas/espacio'

/**
 * Operación mensual de un crédito (iteración 1: navegación). Fija el crédito, el periodo operativo y la
 * disposición sobre los que trabajarán las siguientes iteraciones. No calcula ni registra importes.
 * Periodo y disposición viven en la URL (?mes=, ?disposicion=): atrás/adelante del navegador los recorre.
 */
export default function OperacionMensual() {
  const { creditoId } = useParams()
  const [params, setParams] = useSearchParams()
  const credito = creditoId ? creditoPorId(creditoId) : undefined
  const operativas = useMemo(() => (credito ? disposicionesOperativas(credito) : null), [credito])

  const mesCrudo = params.get(PARAM_MES)
  const dispCruda = params.get(PARAM_DISPOSICION)
  const mes = parseMesOperativo(mesCrudo)
  const seleccionada = operativas?.filas.find((f) => f.clave === dispCruda) ?? null

  // Parámetros que no corresponden (periodo imposible o disposición de otro crédito): se limpian y se avisa.
  const [avisos, setAvisos] = useState<string[]>([])
  useEffect(() => {
    if (!credito) return
    const nuevos: string[] = []
    if (mesCrudo !== null && !mes) nuevos.push(`El periodo «${mesCrudo}» no es válido (se espera mes y año); se limpió la selección.`)
    if (dispCruda !== null && !seleccionada) nuevos.push('La disposición indicada no pertenece a este crédito; se muestran todas sus disposiciones.')
    if (nuevos.length === 0) return
    setAvisos(nuevos)
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (mesCrudo !== null && !mes) next.delete(PARAM_MES)
        if (dispCruda !== null && !seleccionada) next.delete(PARAM_DISPOSICION)
        return next
      },
      { replace: true },
    )
  }, [credito, mesCrudo, mes, dispCruda, seleccionada, setParams])

  useEffect(() => {
    if (credito) recordarOperacion(credito.id, mes, seleccionada?.clave ?? null)
  }, [credito, mes, seleccionada])

  // Modo de pruebas: contexto de operación efectivamente resuelto (crédito · mes · disposición válidos).
  useEffect(() => {
    if (credito) notificarPrueba('contexto-operacion', { creditoId: credito.id, mes, disposicion: seleccionada?.clave ?? null })
  }, [credito, mes, seleccionada])

  function actualizar(cambios: Partial<Record<typeof PARAM_MES | typeof PARAM_DISPOSICION, string | null>>) {
    setAvisos([])
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(cambios)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      return next
    })
  }

  if (!credito || !operativas) {
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState title="Crédito no encontrado" description="No existe un crédito con ese identificador en los datos del prototipo; no se muestra operación mensual." />
        <Button variant="outlined" icon={NIVELES.banco.icono} href={hrefExplorador()}>
          Ir a bancos, créditos y disposiciones
        </Button>
      </div>
    )
  }

  const hrefDetalle = `/deuda/${credito.id}`
  const total = operativas.filas.length

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Button variant="text" size="small" icon={NIVELES.banco.icono} href={hrefExplorador(credito.acreedor)} className="-ml-3 self-start">
            {`Banco: ${credito.acreedor}`}
          </Button>
          <Text variant="headline-medium" as="h2" className="flex items-center gap-2">
            <Icon name={NIVELES.credito.icono} className="text-primary" />
            {credito.nombre}
          </Text>
          <Text variant="body-small" color="on-surface-variant">
            Crédito · {credito.srpu} · Operación mensual
          </Text>
        </div>
        <Button variant="outlined" size="small" icon="arrow_back" href={hrefDetalle}>
          Volver al detalle del crédito
        </Button>
      </div>

      {avisos.length > 0 && (
        <InlineNotice tone="warning">
          {avisos.map((a) => (
            <span key={a} className="block">
              {a}
            </span>
          ))}
        </InlineNotice>
      )}

      {/* Dos columnas: a la izquierda el contexto (solo lectura) y a la derecha la operación del mes y sus resultados. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(19rem,5fr)_minmax(0,7fr)] lg:items-start">
        <aside aria-label="Contexto del crédito (solo lectura)" className={styles.contexto} tabIndex={0}>
          <p className={styles.eyebrow}>
            <Icon name="visibility" size={18} /> Contexto · solo lectura
          </p>
          <Tile title="Contexto del financiamiento" icon={NIVELES.credito.icono}>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Dato k="Institución financiera">{credito.acreedor}</Dato>
              <Dato k="Crédito">{credito.nombre}</Dato>
              <Dato k="Referencia del financiamiento">
                {credito.srpu}
                <span className="block text-xs text-on-surface-variant">Dato de demostración del prototipo</span>
              </Dato>
              <Dato k="Disposiciones vinculadas">
                {total === 0 ? 'Sin disposiciones registradas' : total}
                {operativas.archivo && (
                  <span className="block text-xs text-on-surface-variant">
                    {operativas.filas.filter((f) => f.enArchivo).length} en {operativas.archivo} · {operativas.filas.filter((f) => f.disposicionId).length} con datos de
                    demostración
                  </span>
                )}
              </Dato>
            </dl>
          </Tile>
          {mes && seleccionada ? (
            <ContextoInsumos key={`${credito.id}|${mes}|${seleccionada.clave}`} insumos={insumosDisposicion(credito, mes, seleccionada)} />
          ) : (
            <Text variant="body-small" color="on-surface-variant" className="px-1">
              {!mes ? 'Elige el periodo y una disposición para ver aquí su información base y el periodo de intereses.' : 'Elige una disposición para ver aquí su información base y el periodo de intereses.'}
            </Text>
          )}
        </aside>

        <section aria-label="Operación: captura, revisión y resultados" className="flex min-w-0 flex-col gap-6">
          <p className={styles.eyebrow}>
            <Icon name="edit_note" size={18} /> Operación del mes · captura, revisión y resultados
          </p>
          <PeriodoOperativo
            key={mes ?? 'sin-periodo'}
            anios={aniosOperativos(credito)}
            mes={mes}
            fueraDeVigencia={mes !== null && !dentroDeVigencia(credito, mes)}
            onCambiar={(m) => actualizar({ [PARAM_MES]: m })}
          />
          <DisposicionesCredito
            credito={credito}
            operativas={operativas}
            mes={mes}
            seleccionada={seleccionada}
            hrefDetalle={hrefDetalle}
            onSeleccionar={(clave) => actualizar({ [PARAM_DISPOSICION]: clave })}
          />
          {mes && !seleccionada && operativas.filas.length > 0 && <ConsolidadoCredito credito={credito} filas={operativas.filas} mes={mes} />}
          {mes && seleccionada && (
            <PreparacionInsumos key={`${credito.id}|${mes}|${seleccionada.clave}`} insumos={insumosDisposicion(credito, mes, seleccionada)} credito={credito.nombre} />
          )}
        <InlineNotice
          tone="info"
          title={!mes ? 'Falta seleccionar el periodo' : !seleccionada ? 'Falta seleccionar una disposición' : 'Preparación de insumos'}
        >
          {!mes
            ? 'Selecciona el mes y año para preparar los insumos de la operación mensual. '
            : !seleccionada
              ? `${credito.nombre} · ${etiquetaMesOperativo(mes)}: elige una disposición para revisar su información base y capturar lo que comunica el banco. `
              : `${credito.nombre} · ${etiquetaMesOperativo(mes)} · Disposición ${seleccionada.numero}. `}
          Los cálculos de esta vista son previsualizaciones: solo se ejecutan con regla verificada y fuentes suficientes, no se guardan ni
          generan registros, y seleccionar un periodo no lo marca como revisado, registrado ni pagado.
        </InlineNotice>
        </section>
      </div>

      <SimulatedDataNotice />
    </div>
  )
}

function Dato({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-on-surface-variant">{k}</dt>
      <dd className="mt-0.5 text-on-surface">{children}</dd>
    </div>
  )
}

/** Selector de mes y año. El periodo solo se aplica cuando ambos están elegidos; no hay mes por defecto. */
function PeriodoOperativo({
  anios,
  mes,
  fueraDeVigencia,
  onCambiar,
}: {
  anios: number[]
  mes: string | null
  fueraDeVigencia: boolean
  onCambiar: (mes: string | null) => void
}) {
  const [borrador, setBorrador] = useState({ anio: mes?.slice(0, 4) ?? '', mes: mes ? String(Number(mes.slice(5, 7))) : '' })
  const anioFuera = mes !== null && !anios.includes(Number(mes.slice(0, 4)))

  function elegir(campo: 'anio' | 'mes', valor: string) {
    const siguiente = { ...borrador, [campo]: valor }
    setBorrador(siguiente)
    if (siguiente.anio && siguiente.mes) onCambiar(mesOperativo(Number(siguiente.anio), Number(siguiente.mes)))
  }

  return (
    <Tile span={7} spanMedium={6} title="Periodo operativo" icon="calendar_month" subtitle="Selecciona el periodo que deseas consultar o preparar para su revisión.">
      <div className="flex flex-wrap items-end gap-3">
        <Select label="Mes" value={borrador.mes} onChange={(e) => elegir('mes', e.target.value)}>
          <option value="" disabled>
            Selecciona el mes
          </option>
          {MESES.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </Select>
        <Select label="Año" value={borrador.anio} onChange={(e) => elegir('anio', e.target.value)}>
          <option value="" disabled>
            Selecciona el año
          </option>
          {anioFuera && <option value={mes!.slice(0, 4)}>{mes!.slice(0, 4)} (fuera de la vigencia registrada)</option>}
          {anios.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>
        {mes && (
          <Button variant="text" size="small" icon="close" onClick={() => onCambiar(null)}>
            Quitar periodo
          </Button>
        )}
      </div>
      <div role="status" className="flex flex-wrap items-center gap-2">
        <Text variant="label-medium" color="on-surface-variant" as="span">
          Periodo seleccionado:
        </Text>
        {mes ? (
          <Tag label={etiquetaMesOperativo(mes)} icon="event" tone="primary" />
        ) : (
          <Text variant="body-medium" color="on-surface-variant" as="span" className="italic">
            Sin periodo seleccionado
          </Text>
        )}
      </div>
      {fueraDeVigencia && (
        <InlineNotice tone="warning">El periodo está fuera de las fechas de contratación y vencimiento registradas para este crédito.</InlineNotice>
      )}
      <Text variant="body-small" color="on-surface-variant">
        El mes y año identifican el periodo operativo de consulta; no equivalen necesariamente al periodo contractual de intereses, cuyas
        fechas se muestran por separado en «Periodo de intereses» al elegir una disposición. Los años disponibles van de la contratación al vencimiento registrados.
      </Text>
    </Tile>
  )
}

function DisposicionesCredito({
  credito,
  operativas,
  mes,
  seleccionada,
  hrefDetalle,
  onSeleccionar,
}: {
  credito: Credito
  operativas: ReturnType<typeof disposicionesOperativas>
  mes: string | null
  seleccionada: DisposicionOperativa | null
  hrefDetalle: string
  onSeleccionar: (clave: string | null) => void
}) {
  const { filas, archivo, difiereDelArchivo } = operativas
  const nombre = credito.nombre
  const discrepancia = discrepanciaDe(credito.id)
  // Disponibilidad de datos base por disposición (no depende del mes).
  const baseDe = (f: DisposicionOperativa) => {
    const base = datosBaseDisposicion(credito, f)
    const fuente = base.filter((c) => c.estado === 'disponible-con-fuente').length
    const demo = base.filter((c) => c.estado === 'demostracion').length
    const pendientes = base.filter((c) => esPendiente(c.estado)).length
    return [fuente && `${fuente} de archivo fuente`, demo && `${demo} de demostración`, pendientes && `${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}`].filter(Boolean).join(' · ')
  }
  const columnas: Column<DisposicionOperativa>[] = [
    { key: 'numero', header: 'Disposición', render: (f) => <MarcaNivel nivel="disposicion">{f.numero}</MarcaNivel> },
    { key: 'credito', header: 'Crédito', hideBelow: 'expanded', render: () => nombre },
    { key: 'correspondencia', header: 'Correspondencia', render: (f) => <CorrespondenciaTag estado={f.correspondencia} /> },
    { key: 'base', header: 'Datos base', hideBelow: 'medium', render: baseDe },
    ...(mes
      ? [
          {
            key: 'banco',
            header: `Datos bancarios · ${etiquetaMesOperativo(mes).toLowerCase()}`,
            render: (f: DisposicionOperativa) => estadoCapturaBancaria(leerBorrador(claveBorrador(credito.id, mes, f.clave))?.valores ?? null),
          },
        ]
      : []),
  ]

  return (
    <Tile
      padding="none"
      title="Disposiciones del crédito"
      icon={NIVELES.disposicion.icono}
      subtitle={seleccionada ? `Alcance: Disposición ${seleccionada.numero}` : `Alcance: todas las disposiciones (${filas.length})`}
      actions={
        seleccionada ? (
          <Button variant="text" size="small" icon="arrow_back" onClick={() => onSeleccionar(null)}>
            Ver todas
          </Button>
        ) : undefined
      }
    >
      {filas.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 pb-6">
          <EmptyState title="Sin disposiciones" description="Este crédito no tiene disposiciones registradas en los datos del prototipo ni en el archivo fuente." />
          <Button variant="outlined" size="small" icon="arrow_back" href={hrefDetalle}>
            Volver al detalle del crédito
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 px-6 max-sm:px-4">
            <div role="group" aria-label="Alcance de la operación mensual" className="flex flex-wrap gap-2">
              <Chip
                variant="filter"
                label={`Todas las disposiciones (${filas.length})`}
                selected={!seleccionada}
                aria-pressed={!seleccionada}
                onClick={() => onSeleccionar(null)}
              />
              {filas.map((f) => (
                <Chip
                  key={f.clave}
                  variant="filter"
                  label={f.numero}
                  icon={ICONO_CORRESPONDENCIA[f.correspondencia]}
                  title={ETIQUETA_CORRESPONDENCIA[f.correspondencia]}
                  selected={seleccionada?.clave === f.clave}
                  aria-pressed={seleccionada?.clave === f.clave}
                  onClick={() => onSeleccionar(f.clave)}
                />
              ))}
            </div>
            {difiereDelArchivo && (
              <InlineNotice tone="warning" title="Correspondencia pendiente de validación">
                Las disposiciones registradas en los archivos fuente no coinciden completamente con las disponibles en los datos del
                prototipo. Se requiere validar su correspondencia antes de utilizar estos registros para cálculos.
                {discrepancia && <span className="block pt-1">{discrepancia.nota}</span>}
              </InlineNotice>
            )}
            <InlineNotice tone="info" bordered={false}>
              Se listan las disposiciones asociadas al crédito
              {archivo ? ` (hojas de ${archivo} y datos de demostración del prototipo)` : ' en los datos de demostración del prototipo'}. El
              prototipo no tiene reglas de vigencia por periodo, así que no se afirma cuáles intervienen
              {mes ? ` en ${etiquetaMesOperativo(mes).toLowerCase()}` : ' en un mes determinado'}.
              {mes && !seleccionada && ' Selecciona una disposición para preparar sus insumos.'}
            </InlineNotice>
          </div>
          <DataTable
            caption={seleccionada ? `Disposición ${seleccionada.numero} de ${nombre}` : `Disposiciones de ${nombre}`}
            columns={columnas}
            rows={seleccionada ? [seleccionada] : filas}
            rowKey={(f) => f.clave}
            rowLabel="seleccionar la disposición"
            activeRowKey={seleccionada?.clave}
            onRowClick={(f) => onSeleccionar(f.clave)}
          />
        </>
      )}
    </Tile>
  )
}

const ICONO_CORRESPONDENCIA: Record<EstadoCorrespondencia, string> = {
  identificada: 'link',
  'solo-archivo': 'description',
  'solo-prototipo': 'science',
  'pendiente-validacion': 'pending',
}

function CorrespondenciaTag({ estado }: { estado: EstadoCorrespondencia }) {
  return (
    <Tag
      label={ETIQUETA_CORRESPONDENCIA[estado]}
      icon={ICONO_CORRESPONDENCIA[estado]}
      tone={estado === 'identificada' ? 'success' : estado === 'solo-prototipo' ? 'warning' : 'neutral'}
    />
  )
}
