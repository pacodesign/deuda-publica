import { Leyenda } from '@/components/charts/ChartFrame'
import { GraficaDeBloque, leyendaDeBloque } from './GraficaDeBloque'
import { TablaBloqueVista } from './TablaBloqueVista'
import { fechaGeneracionHoy } from './DocumentoImprimible'
import type { BloqueReporte } from '@/data/reportes/bloques'
import { LEYENDA_BORRADOR, NOTAS_METODOLOGICAS_BASE, firmantesDelDocumento, notasMetodologicas, type Firmante } from '@/data/reportes/plantilla'
import type { ImagenGrafica, MetadatosReporte } from '@/utils/excel'
import { capturarNodoPng } from '@/utils/exportarGrafica'
import { monthLabel } from '@/utils/dates'

export type VistaSeccion = 'grafica' | 'tabla' | 'ambas'

export interface SeccionDocumento {
  /** Identificador único en el documento (también se usa para capturar la gráfica al exportar a Excel). */
  clave: string
  bloque: BloqueReporte
  vista: VistaSeccion
  tieneGrafica: boolean
}

const unicos = (xs: string[]) => Array.from(new Set(xs))

/** Metadatos comunes a PDF y Excel: los mismos para los dos archivos. */
export function metadatosDeSecciones(titulo: string, secciones: SeccionDocumento[], firmantes: Firmante[], extra: { parcial?: boolean; periodosMixtos?: boolean } = {}): MetadatosReporte {
  const bloques = secciones.map((s) => s.bloque)
  const oficial = bloques.some((b) => b.id.startsWith('sda-'))
  return {
    titulo,
    periodo: unicos(bloques.map((b) => b.etiquetaPeriodo)).join(' · ') || '—',
    corte: unicos(bloques.map((b) => monthLabel(b.corte).toLowerCase())).join(' · ') || '—',
    generado: fechaGeneracionHoy(),
    fuente: 'Prototipo Deuda Pública SAFIN · archivos por acreedor (datos simulados)' + (oficial ? ' · SHCP, Sistema de Alertas (datos oficiales)' : ''),
    estado: `${LEYENDA_BORRADOR} · No validado por SAFIN · sin identidad gráfica, firmas ni autorizaciones`,
    advertencias: [
      // Universo: evita leer el documento como consolidado estatal + municipal.
      ...(bloques.some((b) => !b.id.startsWith('sda-'))
        ? ['Universo: deuda estatal del Poder Ejecutivo del Estado de Campeche; no incluye deuda municipal, paraestatal ni indirecta.']
        : []),
      ...(oficial ? ['Indicadores del Sistema de Alertas: entidad federativa según la definición de SHCP.'] : []),
      oficial
        ? 'El bloque del Sistema de Alertas usa datos oficiales publicados por SHCP; el resto son cifras de demostración, no oficiales.'
        : 'Cifras de demostración, no oficiales.',
      ...(bloques.some((b) => b.id.startsWith('proyeccion'))
        ? ['Incluye una SIMULACIÓN de pagos futuros: escenario hipotético con supuestos declarados, no una obligación contractual.']
        : []),
      ...(extra.periodosMixtos ? ['El reporte combina elementos de periodos distintos; revisa el periodo de cada uno.'] : []),
      ...(extra.parcial ? ['Incluye periodos parciales: el saldo corresponde al último cierre disponible.'] : []),
    ],
    notasMetodologicas: notasMetodologicas(NOTAS_METODOLOGICAS_BASE),
    firmantes: firmantesDelDocumento(firmantes),
  }
}

/** Captura las gráficas visibles de las secciones para insertarlas en el Excel, en el mismo orden. */
export async function capturarGraficas(secciones: SeccionDocumento[]): Promise<(ImagenGrafica | null)[]> {
  const imagenes: (ImagenGrafica | null)[] = []
  for (const s of secciones) {
    const nodo = document.querySelector<HTMLElement>(`[data-grafica-reporte="${CSS.escape(s.clave)}"]`)
    imagenes.push(nodo ? await capturarNodoPng(nodo) : null)
  }
  return imagenes
}

/** Secciones del documento: título, gráfica (si aplica), tabla y notas del bloque. */
export function SeccionesReporte({ secciones }: { secciones: SeccionDocumento[] }) {
  return (
    <>
      {secciones.map(({ clave, bloque, vista, tieneGrafica }) => {
        const leyenda = leyendaDeBloque(bloque.id, bloque.corte)
        const conGrafica = tieneGrafica && vista !== 'tabla'
        return (
          <section key={clave} className={bloque.tabla.filas.length <= 12 && !conGrafica ? 'no-cortar' : ''}>
            <h2 className="titulo-seccion text-sm font-semibold text-on-surface">{bloque.titulo}</h2>
            <p className="mb-3 text-xs text-on-surface-variant">
              {bloque.subtitulo} · {bloque.etiquetaPeriodo}
            </p>
            {conGrafica && (
              <div className="no-cortar mb-4" data-grafica-reporte={clave}>
                {leyenda && (
                  <div className="mb-3">
                    <Leyenda items={leyenda} />
                  </div>
                )}
                <GraficaDeBloque id={bloque.id} corte={bloque.corte} />
              </div>
            )}
            {(!tieneGrafica || vista !== 'grafica') && <TablaBloqueVista tabla={bloque.tabla} />}
            {bloque.notas.length > 0 && (
              <ul className="mt-2 text-[10.5px] text-on-surface-variant">
                {bloque.notas.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </>
  )
}
