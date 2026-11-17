import { Desplazable } from '@/components/ui/Desplazable'
import { useState, type ReactNode } from 'react'
import { Button, Icon, Tag, Text, TextField, Tile } from '@ds/index'
import { Expandible } from '@/components/ui/Expandible'
import { InlineNotice } from '@/components/ui/States'
import type { ValoresBancarios } from '@/data/operacion/borrador'
import type { InsumosDisposicion } from '@/data/operacion/insumos'
import { casosDocumentalesDe, type CasoDocumental } from '@/data/operacion/calculo/documental'
import { contextoDocumental, evaluarOperacion } from '@/data/operacion/calculo/contexto'
import { identidadDeCredito, identidadDocumental } from '@/data/operacion/calculo/identidades'
import { calcularIntereses, compararIntereses, contextoFinanciero, resultadoVigente } from '@/data/operacion/calculo/motor'
import { HistorialRevisiones, type DocumentoSeleccionado } from './HistorialRevisiones'
import type { Comparacion, ContextoCalculo, InsumoBancario, InsumoFinanciero, Requisito, ResultadoCalculo } from '@/data/operacion/calculo/tipos'
import { etiquetaMesOperativo } from '@/navegacion/operacionMensual'
import { etiquetaFecha, formatearDiferencia, formatearImporte, importeMXN, validarImporte } from '@/utils/insumos'
import { casoIdDe } from '@/data/operacion/historial/tipos'
import { notificarPrueba } from '@/pruebas/espacio'

/** Importe del banco para mostrar: solo se formatea si es válido; lo demás se nombra, no se convierte. */
export function mostrarImporteBanco(texto: string | null | undefined): string {
  if (texto === null || texto === undefined || String(texto).trim() === '') return 'Sin importe'
  const v = importeMXN(texto)
  return v === null ? 'Formato inválido' : formatearImporte(v)
}

export function valorInsumo(i: InsumoFinanciero): string {
  if (i.valor === null) return 'Sin valor'
  if (i.unidad === 'MXN') return formatearImporte(i.valor)
  if (i.unidad === 'fecha') return etiquetaFecha(i.valor)
  if (i.unidad === 'porcentaje-anual') return `${i.valor} % anual`
  if (i.unidad === 'puntos-porcentuales') return `${i.valor} puntos porcentuales`
  return `${i.valor} días`
}

function ListaRequisitos({ requisitos }: { requisitos: Requisito[] }) {
  const faltan = requisitos.filter((r) => !r.cumplido)
  const cumplidos = requisitos.filter((r) => r.cumplido)
  return (
    <div className="flex flex-col gap-2">
      {faltan.length > 0 && (
        <ul className="flex flex-col gap-2 text-[13px]" aria-label="Requisitos pendientes">
          {faltan.map((r) => (
            <li key={r.id} className="flex gap-2">
              <Icon name="cancel" size={18} className="mt-0.5 shrink-0 text-error" />
              <span>
                <span className="font-medium">{r.etiqueta}: pendiente.</span> {r.motivo}
                {r.fuenteEsperada && <span className="block text-on-surface-variant">Debe obtenerse de: {r.fuenteEsperada}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {cumplidos.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]" aria-label="Requisitos cumplidos">
          {cumplidos.map((r) => (
            <li key={r.id} className="flex items-center gap-1.5">
              <Icon name="check_circle" size={18} className="text-success" />
              {r.etiqueta}: cumplido
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Tabla Estado vs. banco. El capital nunca se presenta como verificado: no hay regla independiente. */
function TablaComparativo({
  comparacion,
  estadoIntereses,
  bancoIntereses,
  capitalBanco,
  notaCapitalEstado,
}: {
  comparacion: Comparacion
  estadoIntereses: string
  bancoIntereses: string
  capitalBanco: string
  notaCapitalEstado: string
}) {
  return (
    <Desplazable etiqueta="Comparativo Estado contra banco (desplazable)">
      <table className="w-full min-w-[34rem] border-collapse text-[13px]">
        <caption className="ds-visually-hidden">Comparativo Estado contra banco (diferencia = Estado − Banco)</caption>
        <thead>
          <tr className="border-b border-divider-tabla text-left text-xs text-on-surface-variant">
            <th scope="col" className="py-2 pr-3 font-medium">Concepto</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Estado</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Banco</th>
            <th scope="col" className="py-2 text-right font-medium">Diferencia (Estado − Banco)</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          <tr className="border-b border-divider-tabla align-top">
            <th scope="row" className="py-2 pr-3 text-left font-medium">Intereses ordinarios</th>
            <td className="py-2 pr-3 text-right">{estadoIntereses}</td>
            <td className="py-2 pr-3 text-right">{bancoIntereses}</td>
            <td className="py-2 text-right font-semibold">
              {comparacion.estado === 'disponible' && comparacion.diferencia ? formatearDiferencia(comparacion.diferencia) : <span className="font-normal text-on-surface-variant">Comparación no disponible</span>}
            </td>
          </tr>
          <tr className="align-top">
            <th scope="row" className="py-2 pr-3 text-left font-medium">Capital (amortización)</th>
            <td className="py-2 pr-3 text-right text-on-surface-variant">{notaCapitalEstado}</td>
            <td className="py-2 pr-3 text-right">{capitalBanco}</td>
            <td className="py-2 text-right text-on-surface-variant">No verificable</td>
          </tr>
        </tbody>
      </table>
    </Desplazable>
  )
}

function DetalleCalculo({ r }: { r: Extract<ResultadoCalculo, { estado: 'calculado' }> }) {
  return (
    <Expandible etiquetaAbrir="Ver detalle del cálculo" etiquetaCerrar="Ocultar detalle del cálculo">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
        {r.pasos.map((p) => (
          <div key={p.etiqueta} className="min-w-0">
            <dt className="text-xs font-medium text-on-surface-variant">{p.etiqueta}</dt>
            <dd className="tabular-nums">
              {p.etiqueta === 'Saldo inicial' || p.etiqueta === 'Resultado' ? formatearImporte(p.valor) : p.valor}
              {p.detalle && <span className="block text-xs text-on-surface-variant">{p.detalle}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-1 text-[13px]">
        <span>
          <span className="font-medium">Regla:</span> {r.regla.descripcion} (versión {r.regla.version})
        </span>
        <code className="block overflow-x-auto rounded-nested bg-surface-container-high px-3 py-2 text-xs">{'formulaExcel' in r.regla ? r.regla.formulaExcel : r.regla.formula}</code>
        <span>
          <span className="font-medium">Redondeo:</span> {r.regla.redondeo.funcion}(…, {r.regla.redondeo.decimales}), {r.regla.redondeo.modo}. {r.regla.redondeo.momento}
        </span>
        <span className="font-medium">Fuentes de los insumos:</span>
        <ul className="list-disc pl-5 text-on-surface-variant">
          {r.insumos.map((i) => (
            <li key={i.id}>
              {i.etiqueta}: {valorInsumo(i)} · {i.referencia ?? i.fuente}
            </li>
          ))}
        </ul>
        <span className="text-on-surface-variant">Evidencia de la regla: {r.regla.evidencia.join(' · ')}</span>
      </div>
    </Expandible>
  )
}

/**
 * Ejecución explícita del cálculo de intereses. El resultado guarda la huella de sus insumos: si el
 * contexto cambia, se marca como desactualizado y no se muestra como vigente.
 */
function EjecucionIntereses({
  contexto,
  banco,
  capitalBanco,
  notaCapitalEstado,
  esperado,
  historial,
}: {
  contexto: ContextoCalculo
  banco: InsumoBancario | null
  capitalBanco: InsumoBancario | null
  notaCapitalEstado: string
  esperado?: InsumoFinanciero
  /** Historial del caso; recibe el resultado vigente (o null) para poder guardarlo como versión técnica. */
  historial?: (resultado: ResultadoCalculo | null) => ReactNode
}) {
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null)
  const vigente = resultado ? resultadoVigente(resultado, contexto) : false
  const calculado = resultado?.estado === 'calculado' && vigente ? resultado : null
  const comparacion = compararIntereses(calculado, banco, true)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant={calculado ? 'outlined' : 'filled'} size="small" icon="calculate" onClick={() => {
            const r = calcularIntereses(contexto)
            setResultado(r)
            const cmp = compararIntereses(r.estado === 'calculado' ? r : null, banco, true)
            notificarPrueba('calculo-ejecutado', { casoId: casoIdDe(contextoFinanciero(contexto)), estado: r.estado, comparacion: cmp.estado, diferencia: cmp.diferencia })
          }}>
          {resultado && !vigente ? 'Volver a calcular intereses' : calculado ? 'Recalcular intereses' : 'Calcular intereses'}
        </Button>
        {resultado && !vigente && (
          <Tag label="Resultado desactualizado: los insumos cambiaron" icon="update" tone="warning" className="!whitespace-normal" />
        )}
      </div>

      {resultado?.estado === 'bloqueado' && vigente && (
        <InlineNotice tone="warning" title="No es posible calcular con la información disponible.">
          <ListaRequisitos requisitos={resultado.requisitos} />
        </InlineNotice>
      )}
      {resultado?.estado === 'error' && vigente && <InlineNotice tone="error" title="Error de cálculo controlado">{resultado.mensaje}</InlineNotice>}

      {calculado && (
        <div role="status" className="flex flex-col gap-1">
          <Text variant="label-medium" color="on-surface-variant" as="span">
            Intereses ordinarios calculados
          </Text>
          <Text variant="headline-small" as="span" className="tabular-nums" style={{ fontWeight: 'var(--md-ref-weight-semibold)' }}>
            {formatearImporte(calculado.valor)}
          </Text>
          {esperado?.valor && (
            <Text variant="body-small" color="on-surface-variant" as="span">
              Resultado del archivo ({esperado.referencia?.split(' / ').pop()}): {formatearImporte(esperado.valor)} ·{' '}
              {esperado.valor === calculado.valor ? 'el motor coincide al centavo.' : 'el motor NO coincide: revisar insumos o regla.'}
            </Text>
          )}
        </div>
      )}

      <TablaComparativo
        comparacion={comparacion}
        estadoIntereses={calculado ? formatearImporte(calculado.valor) : resultado ? 'No calculado' : 'Sin calcular'}
        bancoIntereses={mostrarImporteBanco(banco?.valor)}
        capitalBanco={mostrarImporteBanco(capitalBanco?.valor)}
        notaCapitalEstado={notaCapitalEstado}
      />
      <Text variant="body-small" as="p">
        {comparacion.lectura}
        {banco?.valor && comparacion.origenBanco && <span className="block text-on-surface-variant">Banco: {comparacion.origenBanco}</span>}
      </Text>

      {calculado && <DetalleCalculo r={calculado} />}
      {historial?.(resultado && vigente ? resultado : null)}
    </div>
  )
}

function CasoDocumentalVista({ caso, creditoId, documento }: { caso: CasoDocumental; creditoId: string; documento: DocumentoSeleccionado | null }) {
  // Importe bancario capturado para esta revisión documental (opcional). Vacío: se usa el del archivo.
  // Queda marcado como captura local en el mismo contexto documental; nunca se presenta como dato del Excel.
  const [capturaBanco, setCapturaBanco] = useState('')
  const validacionCaptura = validarImporte(capturaBanco)
  const identidad = identidadDocumental(caso.identidadDocumentalId)!
  const contexto = contextoDocumental(caso, creditoId)
  const e = caso.estado
  const b = caso.banco
  const bancoEfectivo: InsumoBancario =
    capturaBanco.trim() === ''
      ? b.intereses
      : {
          ...b.intereses,
          valor: validacionCaptura.estado === 'valido' ? validacionCaptura.normalizado : capturaBanco,
          fuente: 'Captura local en la revisión del caso documental',
          referencia: null,
          estadoFuente: 'captura-local',
          contexto: { ...caso.contexto },
        }
  const fechasDifieren = [
    e.inicio.valor !== b.inicio.valor && `inicio (Estado ${etiquetaFecha(e.inicio.valor!)}, ${e.inicio.referencia?.split(' / ').pop()}; banco ${etiquetaFecha(b.inicio.valor!)}, ${b.inicio.referencia?.split(' / ').pop()})`,
    e.fin.valor !== b.fin.valor && `fin (Estado ${etiquetaFecha(e.fin.valor!)}; banco ${etiquetaFecha(b.fin.valor!)})`,
  ].filter(Boolean)
  return (
    <Tile
      span={12}
      variant="outlined"
      title="Caso documental de referencia · Excel"
      icon="description"
      subtitle={`${caso.archivo} / ${caso.hoja} / fila ${caso.fila} · ${identidad.nombre}, registro ${identidad.registroShcp}`}
      actions={<Tag label="Referencia documental de prueba — no validada institucionalmente" icon="description" tone="info" className="!whitespace-normal" />}
    >
      <InlineNotice tone="info" bordered={false}>
        Este caso reproduce una fila del archivo del área para probar el motor. Es otra identidad: no es la operación del crédito de demostración
        y no está validado por SAFIN.
      </InlineNotice>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
        {[e.saldoInicial, e.inicio, e.fin, e.dias, e.fechaTiie, e.tiie, e.sobretasa].map((i) => (
          <div key={i.id} className="min-w-0">
            <dt className="text-xs font-medium text-on-surface-variant">{i.etiqueta}</dt>
            <dd className="tabular-nums">{valorInsumo(i)}</dd>
            <dd className="break-words text-[11px] text-on-surface-variant">{i.referencia}</dd>
          </div>
        ))}
      </dl>
      {fechasDifieren.length > 0 && (
        <Text variant="body-small" color="on-surface-variant">
          Fechas del periodo distintas entre Estado y banco: {fechasDifieren.join('; ')}. Se muestran por separado; no se resuelve cuál es correcta.
        </Text>
      )}
      <TextField
        label="Intereses del banco para esta revisión (opcional)"
        inputMode="decimal"
        autoComplete="off"
        prefixText="$"
        value={capturaBanco}
        onChange={(e) => setCapturaBanco(e.target.value)}
        errorText={validacionCaptura.estado === 'invalido' ? validacionCaptura.error : undefined}
        supportingText={`Vacío: se usa el importe del archivo (${b.intereses.referencia?.split(' / ').pop()}, ${formatearImporte(b.intereses.valor!)}). Si escribes otro, se compara como captura local de esta revisión, no como dato del Excel.`}
      />
      <EjecucionIntereses
        contexto={contexto}
        banco={bancoEfectivo}
        capitalBanco={b.amortizacion}
        notaCapitalEstado={`Sin validación independiente (${caso.capitalEstadoFormula})`}
        esperado={caso.esperado.interesesEstado}
        historial={(resultado) => (
          <HistorialRevisiones
            contexto={caso.contexto}
            entrada={resultado ? { contexto, resultado, bancoIntereses: bancoEfectivo, bancoCapital: b.amortizacion, resultadoArchivo: caso.esperado.interesesEstado } : null}
            documento={documento}
            sinResultado="Calcula intereses para poder guardar una versión técnica de esta referencia documental de prueba."
          />
        )}
      />
    </Tile>
  )
}

/**
 * Cálculo y comparación de una disposición en un mes (IT03). Separa la operación del mes (bloqueada
 * si falta identidad, regla o fuentes) del caso documental de referencia, si existe para el periodo.
 * Es una previsualización: no registra, confirma ni autoriza nada.
 */
export function CalculoComparacion({ insumos, valores, credito, documento }: { insumos: InsumosDisposicion; valores: ValoresBancarios; credito: string; documento: DocumentoSeleccionado | null }) {
  const ev = evaluarOperacion(insumos, valores)
  const mes = etiquetaMesOperativo(insumos.mes)
  const identidad = identidadDeCredito(insumos.creditoId)
  const casos = identidad && insumos.disposicion.enArchivo ? casosDocumentalesDe(identidad.id, insumos.mes).filter((c) => c.disposicion === insumos.disposicion.numero) : []
  const bloqueado = ev.calculabilidad.intereses === 'bloqueado'

  return (
    <>
      <Tile
        span={12}
        title="Cálculo y comparación"
        icon="calculate"
        subtitle={`Operación del mes · ${credito} · ${mes} · Disposición ${insumos.disposicion.numero}`}
        actions={<Tag label={bloqueado ? 'Cálculo bloqueado' : 'Cálculo habilitado'} icon={bloqueado ? 'block' : 'check_circle'} tone={bloqueado ? 'neutral' : 'success'} />}
      >
        <section aria-labelledby="calc-revision" className="flex flex-col gap-2">
          <Text variant="title-small" as="h3" id="calc-revision">
            Revisión previa
          </Text>
          {bloqueado ? (
            <InlineNotice tone="warning" title="No es posible calcular con la información disponible.">
              <ListaRequisitos requisitos={[...ev.identidad, ...ev.verificabilidad]} />
            </InlineNotice>
          ) : (
            <ListaRequisitos requisitos={[...ev.identidad, ...ev.verificabilidad]} />
          )}
          {ev.integridad.estado === 'con-errores' && (
            <Text variant="body-small" color="on-surface-variant">
              Datos bancarios con formato inválido (no se usan): {ev.integridad.invalidos.join(' · ')}.
            </Text>
          )}
        </section>

        <section aria-labelledby="calc-comparativo" className="flex flex-col gap-2">
          <Text variant="title-small" as="h3" id="calc-comparativo">
            Comparativo con el banco
          </Text>
          {bloqueado ? (
            <>
              <TablaComparativo
                comparacion={compararIntereses(null, ev.interesesBanco)}
                estadoIntereses="No calculado"
                bancoIntereses={mostrarImporteBanco(ev.interesesBanco?.valor)}
                capitalBanco={mostrarImporteBanco(ev.capitalBanco?.valor)}
                notaCapitalEstado="Pendiente de regla contractual"
              />
              <Text variant="body-small" as="p">
                Comparación no disponible: no hay intereses calculados por el Estado.
                {ev.interesesBanco?.valor && <span className="block text-on-surface-variant">Banco: captura local (borrador).</span>}
              </Text>
            </>
          ) : (
            <EjecucionIntereses contexto={ev.contexto} banco={ev.interesesBanco} capitalBanco={ev.capitalBanco} notaCapitalEstado="Pendiente de regla contractual" />
          )}
          <Text variant="body-small" color="on-surface-variant">
            Capital solicitado por el banco:{' '}
            {!ev.capitalBanco ? 'sin importe.' : importeMXN(ev.capitalBanco.valor) === null ? 'formato inválido; no se usa ni se suma (corrígelo en «Información del banco»).' : 'importe disponible.'} Validación independiente de capital: pendiente de regla
            contractual.
          </Text>
        </section>

        <HistorialRevisiones
          contexto={contextoFinanciero(ev.contexto)}
          entrada={{ contexto: ev.contexto, resultado: ev.resultado, bancoIntereses: ev.interesesBanco, bancoCapital: ev.capitalBanco }}
          documento={documento}
        />

        <div className="flex flex-wrap items-center gap-2 border-t border-outline-variant pt-3">
          <Tag label="Previsualización no registrada" icon="visibility" tone="neutral" />
          <Text variant="body-small" color="on-surface-variant" as="span">
            Nada se guarda como cálculo, pago ni registro institucional; solo las versiones técnicas que guardes de forma explícita, en este navegador.
          </Text>
        </div>
      </Tile>

      {casos.map((c) => (
        <CasoDocumentalVista key={c.id} caso={c} creditoId={insumos.creditoId} documento={documento} />
      ))}
    </>
  )
}
