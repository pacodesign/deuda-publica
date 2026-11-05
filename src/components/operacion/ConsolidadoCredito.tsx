import { Desplazable } from '@/components/ui/Desplazable'
import { Tag, Text, Tile } from '@ds/index'
import { InlineNotice } from '@/components/ui/States'
import type { Credito } from '@/types'
import { claveBorrador, leerBorrador } from '@/data/operacion/borrador'
import { insumosDisposicion } from '@/data/operacion/insumos'
import { casosDocumentalesDe } from '@/data/operacion/calculo/documental'
import { contextoDocumental, evaluarOperacion } from '@/data/operacion/calculo/contexto'
import { identidadDeCredito } from '@/data/operacion/calculo/identidades'
import { calcularIntereses, compararIntereses, consolidar, sumaImportes, type Cobertura, type FilaConsolidado } from '@/data/operacion/calculo/motor'
import { etiquetaMesOperativo, type DisposicionOperativa } from '@/navegacion/operacionMensual'
import { formatearDiferencia, formatearImporte } from '@/utils/insumos'
import { mostrarImporteBanco } from './CalculoComparacion'

const th = 'py-2 pr-3 text-xs font-medium text-on-surface-variant'
const td = 'py-2 pr-3 tabular-nums'
const monto = (v: string | null) => (v === null ? '—' : formatearImporte(v))
const diferencia = (v: string | null) => (v === null ? '—' : formatearDiferencia(v))

/** Lectura de la cobertura de un importe agregado: completo, parcial (con exclusiones) o no disponible. */
function lecturaCobertura(etiqueta: string, c: Cobertura): string {
  const excluidos = [
    c.invalidos.length ? `formato inválido, excluido: ${c.invalidos.join(', ')}` : null,
    c.ausentes.length ? `sin importe: ${c.ausentes.join(', ')}` : null,
  ].filter(Boolean)
  if (c.estado === 'no-disponible') return `${etiqueta}: no disponible (0 de ${c.total} importes válidos${excluidos.length ? `; ${excluidos.join('; ')}` : ''}).`
  if (c.estado === 'completo') return `${etiqueta}: ${c.validos} de ${c.total} importes válidos · total ${formatearImporte(c.suma!)}.`
  return `${etiqueta}: ${c.validos} de ${c.total} importes válidos · subtotal parcial ${formatearImporte(c.suma!)}, no es el total del crédito (${excluidos.join('; ')}).`
}

/**
 * Consolidado del crédito en el mes (IT03). La operación solo suma disposiciones calculadas por el
 * motor; si ninguna lo está, no hay total. Los importes del banco vienen del borrador (no confiable) y se
 * validan antes de sumarse: los inválidos se excluyen y se nombran, nunca se convierten en cero. El caso
 * documental se muestra aparte, con el total del archivo y el reproducido por el motor en filas distintas.
 */
export function ConsolidadoCredito({ credito, filas, mes }: { credito: Credito; filas: DisposicionOperativa[]; mes: string }) {
  const etiquetaMes = etiquetaMesOperativo(mes)
  const operacion = filas.map((f) => {
    const valores = leerBorrador(claveBorrador(credito.id, mes, f.clave))?.valores ?? {}
    const ev = evaluarOperacion(insumosDisposicion(credito, mes, f), valores)
    const fila: FilaConsolidado = {
      disposicion: f.numero,
      periodoOperativo: mes,
      identidad: credito.id,
      naturaleza: 'operacion',
      resultado: ev.resultado,
      comparacion: compararIntereses(ev.resultado, ev.interesesBanco),
      capitalBanco: ev.capitalBanco?.valor ?? null,
    }
    return { f, ev, fila }
  })
  const totalOperacion = consolidar(operacion.map((o) => o.fila))
  const motivos = [...new Set(operacion.flatMap((o) => o.ev.bloqueos.map((b) => b.etiqueta)))]

  const identidad = identidadDeCredito(credito.id)
  const casos = identidad ? casosDocumentalesDe(identidad.id, mes) : []
  const documental = casos.map((c) => {
    const resultado = calcularIntereses(contextoDocumental(c, credito.id))
    return { c, resultado, comparacion: compararIntereses(resultado, c.banco.intereses) }
  })
  const totalMotor = consolidar(
    documental.map((d) => ({
      disposicion: d.c.hoja,
      periodoOperativo: d.c.periodoOperativo,
      identidad: d.c.identidadDocumentalId,
      naturaleza: 'documental',
      resultado: d.resultado,
      comparacion: d.comparacion,
      capitalBanco: d.c.banco.amortizacion.valor,
    })),
  )
  const suma = (vals: (string | null)[]) => (vals.some((v) => v === null) ? null : sumaImportes(vals as string[]))

  return (
    <>
      <Tile span={12} title="Consolidado del crédito" icon="summarize" subtitle={`Operación del mes · ${credito.nombre} · ${etiquetaMes}`}>
        <div role="status" className="flex flex-col gap-2">
          {totalOperacion.calculadas === 0 ? (
            <InlineNotice tone="warning" title={`Consolidado no disponible: 0 de ${totalOperacion.total} disposiciones calculadas.`}>
              No se muestra un total en cero. Motivos: {motivos.join(' · ')}.
            </InlineNotice>
          ) : (
            <Text variant="body-medium">
              {totalOperacion.calculadas} de {totalOperacion.total} disposiciones calculadas
              {totalOperacion.completo ? '.' : ' · subtotal parcial, no es el total del crédito.'}
            </Text>
          )}
          <Text variant="body-small" color={totalOperacion.capitalBanco.invalidos.length ? undefined : 'on-surface-variant'}>
            {lecturaCobertura('Capital solicitado por el banco (sin validación independiente)', totalOperacion.capitalBanco)}
          </Text>
        </div>
        <Desplazable etiqueta="Consolidado de la operación (desplazable)">
          <table className="w-full min-w-[40rem] border-collapse text-[13px]">
            <caption className="ds-visually-hidden">Consolidado de la operación de {credito.nombre} en {etiquetaMes}</caption>
            <thead>
              <tr className="border-b border-divider-tabla text-left">
                <th scope="col" className={th}>Disposición</th>
                <th scope="col" className={th}>Cálculo</th>
                <th scope="col" className={`${th} text-right`}>Intereses Estado</th>
                <th scope="col" className={`${th} text-right`}>Intereses banco</th>
                <th scope="col" className={`${th} text-right`}>Diferencia</th>
                <th scope="col" className={`${th} text-right`}>Capital banco</th>
              </tr>
            </thead>
            <tbody>
              {operacion.map(({ f, ev, fila }) => (
                <tr key={f.clave} className="border-b border-divider-tabla">
                  <th scope="row" className={`${td} text-left font-medium`}>{f.numero}</th>
                  <td className={td}>
                    <Tag label={ev.calculabilidad.intereses === 'calculable' ? 'Calculado' : 'Bloqueado'} icon={ev.calculabilidad.intereses === 'calculable' ? 'check_circle' : 'block'} tone="neutral" />
                  </td>
                  <td className={`${td} text-right`}>{fila.resultado?.estado === 'calculado' ? formatearImporte(fila.resultado.valor) : 'No calculado'}</td>
                  <td className={`${td} text-right`}>{mostrarImporteBanco(ev.interesesBanco?.valor)}</td>
                  <td className={`${td} text-right`}>{diferencia(fila.comparacion?.diferencia ?? null)}</td>
                  <td className={`${td} text-right`}>{mostrarImporteBanco(ev.capitalBanco?.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Desplazable>
        <Text variant="body-small" color="on-surface-variant">
          Importes del banco: captura local (borrador), validados antes de sumarse; los de formato inválido se excluyen y se conservan en el
          borrador para corregirlos. La columna de capital no tiene validación independiente. No se suman disposiciones sin cálculo ni periodos
          distintos.
        </Text>
      </Tile>

      {documental.length > 0 && identidad && (
        <Tile
          span={12}
          variant="outlined"
          title="Consolidado documental de referencia"
          icon="description"
          subtitle={`${identidad.nombre} · ${identidad.archivo} · ${etiquetaMes}`}
          actions={<Tag label="Referencia documental del Excel" icon="description" tone="info" />}
        >
          <Desplazable etiqueta="Consolidado documental (desplazable)">
            <table className="w-full min-w-[44rem] border-collapse text-[13px]">
              <caption className="ds-visually-hidden">Consolidado documental de {identidad.nombre} en {etiquetaMes}</caption>
              <thead>
                <tr className="border-b border-divider-tabla text-left">
                  <th scope="col" className={th}>Disposición documental</th>
                  <th scope="col" className={`${th} text-right`}>Intereses Estado</th>
                  <th scope="col" className={`${th} text-right`}>Intereses banco</th>
                  <th scope="col" className={`${th} text-right`}>Diferencia (Estado − Banco)</th>
                  <th scope="col" className={`${th} text-right`}>Capital banco</th>
                </tr>
              </thead>
              <tbody>
                {documental.map(({ c, resultado, comparacion }) => (
                  <tr key={c.id} className="border-b border-divider-tabla align-top">
                    <th scope="row" className={`${td} text-left font-medium`}>
                      {c.hoja} · fila {c.fila}
                    </th>
                    <td className={`${td} text-right`}>
                      {monto(c.esperado.interesesEstado.valor)}
                      <span className="block text-[11px] text-on-surface-variant">
                        motor: {resultado.estado === 'calculado' ? formatearImporte(resultado.valor) : 'no calculado'}
                      </span>
                    </td>
                    <td className={`${td} text-right`}>{mostrarImporteBanco(c.banco.intereses.valor)}</td>
                    <td className={`${td} text-right`}>{diferencia(comparacion.diferencia)}</td>
                    <td className={`${td} text-right`}>{mostrarImporteBanco(c.banco.amortizacion.valor)}</td>
                  </tr>
                ))}
                <tr className="border-b border-divider-tabla font-semibold">
                  <th scope="row" className={`${td} text-left`}>Total · referencia documental del Excel</th>
                  <td className={`${td} text-right`}>{monto(suma(casos.map((c) => c.esperado.interesesEstado.valor)))}</td>
                  <td className={`${td} text-right`}>{monto(suma(casos.map((c) => c.banco.intereses.valor)))}</td>
                  <td className={`${td} text-right`}>{diferencia(suma(casos.map((c) => c.esperado.diferenciaIntereses.valor)))}</td>
                  <td className={`${td} text-right`}>{monto(suma(casos.map((c) => c.banco.amortizacion.valor)))}</td>
                </tr>
                {totalMotor.intereses && (
                  <tr>
                    <th scope="row" className={`${td} text-left font-medium`}>
                      Total · reproducido por el motor ({totalMotor.calculadas} de {totalMotor.total})
                    </th>
                    <td className={`${td} text-right`}>{monto(totalMotor.intereses.estado)}</td>
                    <td className={`${td} text-right`}>{monto(totalMotor.intereses.banco)}</td>
                    <td className={`${td} text-right`}>{diferencia(totalMotor.intereses.diferencia)}</td>
                    <td className={`${td} text-right text-on-surface-variant`}>No se recalcula</td>
                  </tr>
                )}
              </tbody>
            </table>
          </Desplazable>
          <Text variant="body-small" color="on-surface-variant">
            {lecturaCobertura('Capital solicitado por el banco', totalMotor.capitalBanco)} El capital del Estado en el archivo toma el del banco
            (columna F = Q): el capital no tiene validación independiente. Este consolidado no corresponde al crédito de demostración ni está
            validado por SAFIN.
          </Text>
        </Tile>
      )}
    </>
  )
}
