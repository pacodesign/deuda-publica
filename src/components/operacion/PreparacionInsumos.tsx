import { useId, useMemo, useState } from 'react'
import { Button, Icon, Tag, Text, TextField, Tile, type TagTone } from '@ds/index'
import { Expandible } from '@/components/ui/Expandible'
import { CalculoComparacion } from './CalculoComparacion'
import type { DocumentoSeleccionado } from './HistorialRevisiones'
import { InlineNotice } from '@/components/ui/States'
import { claveBorrador, descartarBorrador, guardarBorrador, leerBorrador, type ValoresBancarios } from '@/data/operacion/borrador'
import { ETIQUETA_CORRESPONDENCIA } from '@/data/operacion/correspondencia'
import { CAMPOS_BANCARIOS, ETIQUETA_ESTADO_CAMPO, type CampoBancario, type CampoOperativo, type EstadoCampo, type InsumosDisposicion } from '@/data/operacion/insumos'
import { resumenPreparacion, validarCampoBancario } from '@/data/operacion/revision'
import { SIN_MAPEO, mapeoEvidencia } from '@/data/operacion/evidencias'
import { etiquetaMesOperativo } from '@/navegacion/operacionMensual'
import { etiquetaFecha, formatearImporte } from '@/utils/insumos'

const TONO_ESTADO: Record<EstadoCampo, TagTone> = {
  'disponible-con-fuente': 'info',
  demostracion: 'warning',
  'pendiente-fuente': 'neutral',
  'pendiente-correspondencia': 'neutral',
  'pendiente-definicion': 'neutral',
  'capturado-borrador': 'primary',
  'no-aplica': 'neutral',
}

const ICONO_ESTADO: Record<EstadoCampo, string> = {
  'disponible-con-fuente': 'description',
  demostracion: 'science',
  'pendiente-fuente': 'pending',
  'pendiente-correspondencia': 'link_off',
  'pendiente-definicion': 'help',
  'capturado-borrador': 'edit_note',
  'no-aplica': 'block',
}

function valorLegible(c: CampoOperativo): string | null {
  if (c.valor === null) return null
  if (c.tipo === 'importe') return formatearImporte(c.valor)
  if (c.tipo === 'fecha') return etiquetaFecha(c.valor)
  if (c.tipo === 'porcentaje') return `${c.valor} %`
  return c.valor
}

/** Campo de solo lectura: valor (o pendiente), estado, fuente y referencia. */
function CampoLectura({ c }: { c: CampoOperativo }) {
  const v = valorLegible(c)
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-xs font-medium text-on-surface-variant">{c.etiqueta}</dt>
      <dd className="text-sm text-on-surface">
        {v ?? (
          <span className="text-on-surface-variant" aria-label="Sin valor">
            —
          </span>
        )}
      </dd>
      <dd>
        <Tag label={ETIQUETA_ESTADO_CAMPO[c.estado]} icon={ICONO_ESTADO[c.estado]} tone={TONO_ESTADO[c.estado]} className="!whitespace-normal" />
      </dd>
      <dd className="text-[11px] leading-snug text-on-surface-variant">
        {c.estado === 'disponible-con-fuente' && c.referencia ? (
          <span className="break-words">{c.referencia}</span>
        ) : (
          <>
            <span className="font-medium">{c.fuente}</span>
            {c.referencia && <> · <span className="break-words">{c.referencia}</span></>}
          </>
        )}
        {c.motivoPendiente && <span className="block">{c.motivoPendiente}</span>}
      </dd>
    </div>
  )
}

function CampoCaptura({ c, origen, valor, onCambio }: { c: CampoBancario; origen: string; valor: string; onCambio: (v: string) => void }) {
  const r = validarCampoBancario(c, valor)
  const ayuda =
    r.estado === 'valido'
      ? c.tipo === 'importe'
        ? `Lectura: ${formatearImporte(r.normalizado)} MXN`
        : etiquetaFecha(r.normalizado)
      : c.tipo === 'importe'
        ? 'MXN, hasta dos decimales. Vacío no es cero: escribe 0 si el importe es cero.'
        : 'Fecha comunicada por el banco; no reemplaza la del Estado.'
  return (
    <TextField
      label={c.etiqueta}
      fullWidth
      type={c.tipo === 'fecha' ? 'date' : 'text'}
      inputMode={c.tipo === 'importe' ? 'decimal' : undefined}
      autoComplete="off"
      prefixText={c.tipo === 'importe' ? '$' : undefined}
      value={valor}
      onChange={(e) => onCambio(e.target.value)}
      errorText={r.estado === 'invalido' ? r.error : undefined}
      supportingText={
        <>
          {ayuda}
          <span className="block">
            {c.obligatoriedad === 'principal-por-confirmar' ? 'Dato principal · obligatoriedad por confirmar' : 'Condicional'} · {origen}
          </span>
        </>
      }
    />
  )
}

/** Selección local del aviso bancario: solo nombre, tipo y tamaño en memoria; no se sube ni se guarda. */
function DocumentoLocal({ archivo, setArchivo }: { archivo: DocumentoSeleccionado | null; setArchivo: (a: DocumentoSeleccionado | null) => void }) {
  const id = useId()
  return (
    <Tile span={4} spanMedium={6} title="Documento bancario" icon="attach_file" subtitle="Aviso o solicitud de pago del banco">
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className="text-sm font-medium text-on-surface-variant">
          Seleccionar archivo
        </label>
        <input
          id={id}
          type="file"
          accept=".pdf,image/*"
          onChange={(e) => {
            const f = e.target.files?.[0]
            setArchivo(f ? { nombre: f.name, tipo: f.type || 'Tipo no identificado', kb: Math.ceil(f.size / 1024) } : null)
          }}
          className="max-w-full text-sm text-on-surface-variant file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border file:border-solid file:border-outline file:bg-transparent file:px-4 file:text-sm file:font-medium file:text-primary"
        />
        {archivo ? (
          <div role="status" className="flex flex-col gap-1 text-[13px]">
            <span className="flex items-center gap-2 font-medium text-on-surface">
              <Icon name="description" size={18} className="text-on-surface-variant" />
              <span className="break-all">{archivo.nombre}</span>
            </span>
            <span className="text-on-surface-variant">
              {archivo.tipo} · {archivo.kb} KB
            </span>
            <Tag label="Archivo seleccionado localmente" icon="folder_open" tone="neutral" />
          </div>
        ) : (
          <Text variant="body-small" color="on-surface-variant">
            Sin archivo seleccionado.
          </Text>
        )}
        <Text variant="body-small" color="on-surface-variant">
          El prototipo no almacena documentos: el archivo no se sube, no se guarda en el borrador y no se lee su contenido. Al salir de esta
          disposición se pierde la selección.
        </Text>
      </div>
    </Tile>
  )
}

/**
 * Preparación de insumos de una disposición en un mes operativo (IT02). Montar con key
 * crédito|mes|disposición: cada combinación tiene su propio borrador y nunca se mezclan.
 */
/**
 * Contexto de solo lectura de la disposición en el mes: información base y periodo de intereses. Se
 * muestra en la columna de contexto de la operación mensual, separado de la captura y el cálculo.
 */
export function ContextoInsumos({ insumos }: { insumos: InsumosDisposicion }) {
  const mes = etiquetaMesOperativo(insumos.mes)
  return (
    <>
      <Tile span={6} title="Información base" icon="folder_open" subtitle={`Disposición ${insumos.disposicion.numero} · solo lectura. «Archivo fuente» = encontrado en los Excel del área; no está validado por SAFIN`}>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {insumos.base.map((c) => (
            <CampoLectura key={c.id} c={c} />
          ))}
        </dl>
      </Tile>

      <Tile span={6} title="Periodo de intereses" icon="date_range" subtitle={`Fechas y tasa del Estado para el mes operativo ${mes}; no equivalen al mes calendario`}>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
          {insumos.periodo.map((c) => (
            <CampoLectura key={c.id} c={c} />
          ))}
        </dl>
      </Tile>

    </>
  )
}

export function PreparacionInsumos({ insumos, credito }: { insumos: InsumosDisposicion; credito: string }) {
  const clave = claveBorrador(insumos.creditoId, insumos.mes, insumos.disposicion.clave)
  const inicial = useMemo(() => leerBorrador(clave), [clave])
  const [valores, setValores] = useState<ValoresBancarios>(inicial?.valores ?? {})
  const [actualizado, setActualizado] = useState<string | null>(inicial?.actualizado ?? null)
  // Documento del aviso bancario: solo metadatos en memoria (no se sube ni se guarda el archivo).
  const [documento, setDocumento] = useState<DocumentoSeleccionado | null>(null)
  const resumen = resumenPreparacion(insumos, valores)
  const mes = etiquetaMesOperativo(insumos.mes)
  const principales = CAMPOS_BANCARIOS.filter((c) => c.grupo === 'principal')
  const adicionales = CAMPOS_BANCARIOS.filter((c) => c.grupo === 'adicional')

  // Origen por crédito y disposición: sin mapeo, no se muestran columnas de otro libro.
  const origenDe = (c: CampoBancario) => {
    const m = mapeoEvidencia(insumos.creditoId, insumos.disposicion.enArchivo ? insumos.disposicion.numero : '', c.campoCalendario)
    return m.estado === 'mapeado' ? `origen: ${m.hoja}, columna ${m.columna}` : m.texto
  }
  const hojaMapeada = mapeoEvidencia(insumos.creditoId, insumos.disposicion.enArchivo ? insumos.disposicion.numero : '', 'interesesBanco')

  function cambiar(id: CampoBancario['id'], v: string) {
    const siguiente = { ...valores, [id]: v }
    setValores(siguiente)
    setActualizado(guardarBorrador(clave, siguiente)?.actualizado ?? null)
  }

  function descartar() {
    descartarBorrador(clave)
    setValores({})
    setActualizado(null)
  }

  return (
    <>
      <Tile span={8} spanMedium={6} title="Información del banco" icon="account_balance" subtitle={`Importes y datos comunicados por el banco para ${mes} · se guardan como borrador local`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {principales.map((c) => (
            <CampoCaptura key={c.id} c={c} origen={origenDe(c)} valor={valores[c.id] ?? ''} onCambio={(v) => cambiar(c.id, v)} />
          ))}
        </div>
        <Expandible
          etiquetaAbrir="Información bancaria adicional"
          etiquetaCerrar="Ocultar información bancaria adicional"
          abiertoInicial={adicionales.some((c) => valores[c.id])}
        >
          <Text variant="body-small" color="on-surface-variant">
            Fechas y saldos que el banco puede informar. Su obligatoriedad no está confirmada: captúralos cuando el aviso los incluya.
          </Text>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {adicionales.map((c) => (
              <CampoCaptura key={c.id} c={c} origen={origenDe(c)} valor={valores[c.id] ?? ''} onCambio={(v) => cambiar(c.id, v)} />
            ))}
          </div>
        </Expandible>
        <Text variant="body-small" color="on-surface-variant">
          {hojaMapeada.estado === 'mapeado'
            ? `En ${hojaMapeada.hoja} estas columnas no tienen fórmula; eso no demuestra que se capturen a mano: pueden copiarse de documentos o importarse.`
            : `${SIN_MAPEO} Las columnas de otros libros pueden estar desplazadas: no se usan las de Banamex como referencia de este crédito.`}
        </Text>
      </Tile>

      <DocumentoLocal archivo={documento} setArchivo={setDocumento} />

      <Tile span={12} title="Revisión de insumos" icon="checklist" subtitle="Disponibilidad de la información; no es una validación financiera">
        <ul className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4" aria-label="Resumen de preparación">
          <Conteo valor={resumen.conFuente} etiqueta="Con fuente documental" />
          <Conteo valor={resumen.demostracion} etiqueta="De demostración" />
          <Conteo valor={resumen.pendientes.length} etiqueta="Pendientes" />
          <Conteo valor={`${resumen.capturados} de ${resumen.bancariosTotal}`} etiqueta="Datos bancarios en borrador" />
        </ul>

        {resumen.invalidos.length > 0 && (
          <InlineNotice tone="error" title="Datos con formato inválido">
            {resumen.invalidos.join(' · ')}. Se conservan en el borrador tal como se escribieron para que los corrijas.
          </InlineNotice>
        )}
        {resumen.avisosFechas.length > 0 && (
          <InlineNotice tone="warning" title="Fechas a revisar">
            {resumen.avisosFechas.join(' ')}
          </InlineNotice>
        )}
        {resumen.correspondenciaPendiente && (
          <InlineNotice tone="warning" bordered={false}>
            {ETIQUETA_CORRESPONDENCIA[insumos.correspondencia]}: la identidad de esta disposición no está validada; sus insumos no deben usarse
            para cálculos hasta confirmarla.
          </InlineNotice>
        )}
        {!resumen.listoParaCalculo && (
          <Text variant="body-medium">
            <strong>El caso todavía no está listo para un cálculo validado.</strong> Puedes preparar un borrador parcial; los faltantes no
            bloquean la captura.
          </Text>
        )}

        {resumen.pendientes.length > 0 && (
          <Expandible etiquetaAbrir={`Ver campos pendientes (${resumen.pendientes.length})`} etiquetaCerrar="Ocultar campos pendientes">
            <ul className="list-disc space-y-1 pl-5 text-[13px]">
              {resumen.pendientes.map((p) => (
                <li key={p.etiqueta}>
                  <span className="font-medium">{p.etiqueta}:</span> <span className="text-on-surface-variant">{p.motivo}</span>
                </li>
              ))}
            </ul>
          </Expandible>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-3">
          <div role="status" className="flex flex-wrap items-center gap-2">
            <Tag label="Borrador local" icon="edit_note" tone={actualizado ? 'primary' : 'neutral'} />
            <Text variant="body-small" color="on-surface-variant" as="span">
              {actualizado
                ? `Guardado en esta pestaña a las ${new Date(actualizado).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })} · ${insumos.disposicion.numero} · ${mes}. No es un registro institucional.`
                : 'Sin datos capturados. Lo que escribas se guarda automáticamente solo en esta pestaña, por crédito, mes y disposición.'}
            </Text>
          </div>
          {actualizado && (
            <Button variant="text" size="small" icon="delete" onClick={descartar}>
              Descartar borrador local
            </Button>
          )}
        </div>
      </Tile>

      <CalculoComparacion insumos={insumos} valores={valores} credito={credito} documento={documento} />
    </>
  )
}

function Conteo({ valor, etiqueta }: { valor: number | string; etiqueta: string }) {
  return (
    <li className="flex flex-col rounded-nested bg-surface-container-high px-3 py-2">
      <span className="text-lg font-semibold tabular-nums text-on-surface">{valor}</span>
      <span className="text-xs text-on-surface-variant">{etiqueta}</span>
    </li>
  )
}
