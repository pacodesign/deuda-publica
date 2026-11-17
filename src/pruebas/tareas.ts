/**
 * Registro declarativo de tareas de usabilidad (DP-02 … DP-09).
 *
 * Cada tarea declara: universo de datos, versión del escenario, pantalla de inicio, cómo se prepara su
 * estado inicial (con las funciones reales de los repositorios, nunca escribiendo JSON a mano), cómo se
 * valida ese estado y qué criterios observables la dan por cumplida.
 *
 * Reglas:
 * - La preparación NO ejecuta la acción evaluada (DP-03 no calcula, DP-04 no guarda, DP-07 no crea…).
 * - El cumplimiento se lee del estado del dominio o de eventos semánticos emitidos por la lógica
 *   (cálculo ejecutado, reporte construido con su cobertura), no de haber visitado una pantalla.
 * - Cada tarea usa un solo universo: documental (Banamex 120, archivo del área) o DEMO (simulación).
 * - Datos: los casos documentales de junio 2026 ya presentes en el prototipo y los escenarios DEMO
 *   existentes (ficticios y rotulados). No se agregan cifras institucionales.
 */
import { CASOS_DOCUMENTALES, type CasoDocumental } from '@/data/operacion/calculo/documental'
import { contextoDocumental } from '@/data/operacion/calculo/contexto'
import { calcularIntereses, contextoFinanciero } from '@/data/operacion/calculo/motor'
import { construirSnapshot } from '@/data/operacion/calculo/snapshot'
import { casoIdDe } from '@/data/operacion/historial/tipos'
import { repositorioLocal } from '@/data/operacion/historial/repositorio'
import { historialDeSimulacion, repositorioSimulacion } from '@/data/simulacion/almacen'
import { cargarEscenario, ID_ESCENARIO_001 } from '@/data/simulacion/escenario'
import { aplicacionesActivas, calcularPeriodo, entradaSnapshot, evaluarPeriodo, eventoAplicacion, ultimaVersion } from '@/data/simulacion/operacion'
import { construirReporteDemo } from '@/data/simulacion/reporte'
import { esTemporal } from '@/data/simulacion/temporales'
import type { EventoBitacora } from './bitacora'

export type IdTarea = 'DP-02' | 'DP-03' | 'DP-04' | 'DP-05' | 'DP-06' | 'DP-07' | 'DP-08' | 'DP-09'

export interface Criterio {
  id: string
  texto: string
  ok: boolean
}

export interface Tarea {
  id: IdTarea
  titulo: string
  /** Para el facilitador: qué se observa. La consigna al participante vive en Typeform. */
  objetivo: string
  universo: 'documental' | 'demo'
  /** Subir cuando cambie la preparación: invalida espacios preparados con la versión anterior. */
  version: number
  /** Ruta (sin «#») en la que empieza el participante. */
  inicio: string
  estadoInicial: string
  /** Prepara el estado inicial en el espacio aislado. Devuelve un mensaje si falla. */
  preparar: () => string | null
  /** Problemas del estado inicial (vacío: listo). */
  validar: () => string[]
  /** Criterios observables; la tarea se cumple cuando todos están en `ok`. */
  verificar: (eventos: EventoBitacora[]) => Criterio[]
  /** Qué queda fuera de la verificación automática (comprensión, interpretación). */
  nota?: string
}

// ---------- Universo documental (Banamex 120, junio 2026) ----------

const ID_DOC = 'banamex-120-p04-0814128'
const MES_DOC = '2026-06'
const RUTA_PRIMERA = `/deuda/bx-120/operacion-mensual?mes=${MES_DOC}&disposicion=bx-120-hoja-primera`

const casoDoc = (hoja: string): CasoDocumental => {
  const c = CASOS_DOCUMENTALES.find((x) => x.hoja === hoja && x.periodoOperativo === MES_DOC)
  if (!c) throw new Error(`Caso documental ${hoja} ${MES_DOC} no disponible`)
  return c
}
const casoIdDoc = (hoja: string) => casoIdDe(contextoFinanciero(contextoDocumental(casoDoc(hoja), 'bx-120')))
const CASO_PRIMERA = () => casoIdDoc('120_Primera')
const CASO_SEGUNDA = () => casoIdDoc('120_Segunda')

/** Versión técnica v1 de un caso documental, con los importes del archivo (igual que «Guardar» sin captura local). */
function guardarV1Documental(hoja: string): string | null {
  const caso = casoDoc(hoja)
  const ctx = contextoDocumental(caso, 'bx-120')
  const r = repositorioLocal().guardarVersion(
    construirSnapshot({ contexto: ctx, resultado: calcularIntereses(ctx), bancoIntereses: caso.banco.intereses, bancoCapital: caso.banco.amortizacion, resultadoArchivo: caso.esperado.interesesEstado }),
  )
  return r.estado === 'creada' || r.estado === 'duplicada' ? null : `No se pudo preparar la versión v1 de ${hoja}: ${'motivo' in r ? r.motivo : r.estado}`
}

const versionesDe = (casoId: string) => repositorioLocal().versionesDe(casoId)
const eventosDeHist = (casoId: string) => repositorioLocal().eventosDe(casoId)
const sinVersionesDoc = () => [CASO_PRIMERA(), CASO_SEGUNDA()].flatMap((c) => (versionesDe(c).length ? [`El caso ${c} ya tiene versiones técnicas.`] : []))
const sinDemo = () => (repositorioSimulacion().estado().creditos.length ? ['Hay créditos DEMO en el espacio de la tarea documental.'] : [])

const hay = (eventos: EventoBitacora[], tipo: string, cumple: (d: NonNullable<EventoBitacora['datos']>) => boolean) =>
  eventos.some((e) => e.tipo === tipo && !!e.datos && cumple(e.datos))

// ---------- Universo DEMO ----------

const ID_DEMO = ID_ESCENARIO_001
const MES_DEMO = '2026-02'
const casoIdDemo = (mes: string, disposicion = 'D1') => casoIdDe({ naturaleza: 'simulacion', creditoId: ID_DEMO, identidadDocumentalId: null, disposicion, periodoOperativo: mes })

/**
 * Opera una mensualidad DEMO con las mismas funciones que la pantalla: solicitud bancaria simulada,
 * cálculo del motor, versión técnica y aplicación simulada (amortización prevista). Solo para preparar
 * DP-09, cuya tarea es interpretar el reporte, no operar.
 */
function operarMesDemo(mes: string, intereses: string, capital: string): string | null {
  const repo = repositorioSimulacion()
  const s = repo.registrarSolicitud(
    { creditoId: ID_DEMO, disposicion: 'D1', periodo: mes, fechaSolicitud: null, fechaPrevistaPago: null, intereses, capital, saldoInformado: null, inicioInformado: null, finInformado: null, referencia: 'Aviso DEMO de cobro', documento: null, observaciones: '' },
    null,
  )
  if (!s.ok) return s.motivo
  const p = evaluarPeriodo(repo.estado(), ID_DEMO, 'D1', mes)
  const r = p ? calcularPeriodo(p) : null
  const entrada = p && r ? entradaSnapshot(p, r) : null
  if (!p || !entrada) return `No se pudo calcular ${mes} en el escenario DEMO.`
  const snap = construirSnapshot(entrada)
  const g = historialDeSimulacion().guardarVersion(snap)
  if (g.estado !== 'creada') return `No se guardó la versión técnica DEMO de ${mes}.`
  const a = repo.registrarEvento(eventoAplicacion(p, 'previsto', g.version.id, snap.huellaCalculo))
  return a.ok ? null : a.motivo
}

/** Contrato DEMO v2: sobretasa 0.90 desde el inicio del periodo 3 (26/03/2026). Deja abril desactualizado. */
function contratoV2Demo(): string | null {
  const repo = repositorioSimulacion()
  const v = ultimaVersion(repo.estado(), ID_DEMO)
  if (!v) return 'El escenario DEMO no tiene contrato.'
  const cfg = structuredClone(v.configuracion)
  cfg.condiciones.sobretasas = [
    ...cfg.condiciones.sobretasas,
    { id: 'sobretasa-2', valor: '0.90', vigenteDesde: '2026-03-26', motivo: 'Convenio modificatorio DEMO (escenario de prueba)', registradoEnVersion: 0 },
  ]
  const b = repo.guardarBorrador(ID_DEMO, cfg)
  if (!b.ok) return b.motivo
  const c = repo.confirmarVersion(ID_DEMO, 'Convenio modificatorio DEMO: sobretasa 0.90 desde el periodo 3 (escenario de prueba).')
  return c.ok ? null : c.motivo
}

const sinDocumental = () => (repositorioLocal().estado().versiones.length ? ['Hay versiones técnicas documentales en el espacio de la tarea DEMO.'] : [])

// ---------- Registro ----------

export const TAREAS: readonly Tarea[] = [
  {
    id: 'DP-02',
    titulo: 'Localizar Banamex 120 · junio 2026 · primera disposición',
    objetivo: 'Desde Inicio, llegar a la operación mensual de Banamex 120 con junio de 2026 y la Primera disposición seleccionados.',
    universo: 'documental',
    version: 1,
    inicio: '/',
    estadoInicial: 'Inicio del prototipo; historial técnico vacío; sin contexto de operación recordado.',
    preparar: () => null,
    validar: () => [...sinVersionesDoc(), ...sinDemo()],
    verificar: (ev) => [
      {
        id: 'contexto',
        texto: 'Operación mensual resuelta en Banamex 120 · junio 2026 · Primera disposición',
        ok: hay(ev, 'contexto-operacion', (d) => d.creditoId === 'bx-120' && d.mes === MES_DOC && d.disposicion === 'bx-120-hoja-primera'),
      },
    ],
    nota: 'Es una tarea de localización: el criterio es que la aplicación resolvió el contexto completo (no basta abrir el crédito). La ruta seguida queda en la bitácora.',
  },
  {
    id: 'DP-03',
    titulo: 'Cálculo documental y comparación Estado vs banco',
    objetivo: 'Ejecutar el cálculo de intereses de la Primera disposición (junio 2026) y leer la comparación con el banco.',
    universo: 'documental',
    version: 1,
    inicio: RUTA_PRIMERA,
    estadoInicial: 'Operación mensual de Banamex 120 · junio 2026 · Primera abierta, sin cálculo ejecutado y sin versiones.',
    preparar: () => null,
    validar: () => [...sinVersionesDoc(), ...sinDemo()],
    verificar: (ev) => {
      const primera = CASO_PRIMERA()
      return [
        { id: 'calculo', texto: 'Cálculo documental de la Primera ejecutado con resultado', ok: hay(ev, 'calculo-ejecutado', (d) => d.casoId === primera && d.estado === 'calculado') },
        { id: 'comparacion', texto: 'Comparación con el banco disponible (diferencia mostrada)', ok: hay(ev, 'calculo-ejecutado', (d) => d.casoId === primera && d.comparacion === 'disponible' && d.diferencia !== null) },
      ]
    },
    nota: 'Que la persona interprete la diferencia (+1.78) se evalúa en Typeform.',
  },
  {
    id: 'DP-04',
    titulo: 'Guardar revisión técnica y registrar observación',
    objetivo: 'Guardar la versión técnica de la Primera (junio 2026) y registrar una observación sobre ella.',
    universo: 'documental',
    version: 1,
    inicio: RUTA_PRIMERA,
    estadoInicial: 'Operación de la Primera abierta; sin versiones técnicas ni observaciones (calcular es parte de la tarea).',
    preparar: () => null,
    validar: () => [...sinVersionesDoc(), ...sinDemo()],
    verificar: () => {
      const primera = CASO_PRIMERA()
      return [
        { id: 'version', texto: 'Versión técnica de la Primera guardada', ok: versionesDe(primera).length >= 1 },
        { id: 'observacion', texto: 'Observación registrada sobre una versión de la Primera', ok: eventosDeHist(primera).some((e) => e.tipo === 'observacion' && e.versionId !== null) },
      ]
    },
  },
  {
    id: 'DP-05',
    titulo: 'Nueva versión con motivo, conservando la anterior',
    objetivo: 'Registrar una corrección (nueva versión v2) de la Primera con motivo, sin perder la v1.',
    universo: 'documental',
    version: 1,
    inicio: RUTA_PRIMERA,
    estadoInicial: 'La Primera (junio 2026) ya tiene la versión técnica v1 con los importes del archivo. La Segunda no tiene versiones.',
    preparar: () => guardarV1Documental('120_Primera'),
    validar: () => {
      const v = versionesDe(CASO_PRIMERA())
      return [...(v.length === 1 ? [] : [`Se esperaba exactamente una versión de la Primera y hay ${v.length}.`]), ...(versionesDe(CASO_SEGUNDA()).length ? ['La Segunda no debería tener versiones.'] : []), ...sinDemo()]
    },
    verificar: () => {
      const v = versionesDe(CASO_PRIMERA())
      const v1 = v.find((x) => x.version === 1)
      const nueva = v.find((x) => x.version >= 2)
      return [
        { id: 'nueva', texto: 'Existe una versión v2 (o posterior) de la Primera', ok: !!nueva },
        { id: 'motivo', texto: 'La nueva versión tiene motivo y referencia a la anterior', ok: !!nueva && !!nueva.motivoCambio && !!nueva.versionAnteriorId },
        { id: 'conserva', texto: 'La v1 se conserva', ok: !!v1 },
      ]
    },
    nota: 'Para generar una v2 hay que cambiar un insumo (p. ej. «Intereses del banco para esta revisión»). El valor del ejercicio lo da la consigna de Typeform y es una captura local de prueba, no un dato del banco.',
  },
  {
    id: 'DP-06',
    titulo: 'Reporte técnico de junio 2026 con cobertura verificable',
    objetivo: 'Desde el catálogo, consultar el reporte técnico documental de Banamex 120 de junio 2026 con las dos disposiciones y su cobertura.',
    universo: 'documental',
    version: 1,
    inicio: '/reportes',
    estadoInicial: 'Catálogo de reportes. Primera y Segunda (junio 2026) tienen versión técnica v1 con importes del archivo.',
    preparar: () => guardarV1Documental('120_Primera') ?? guardarV1Documental('120_Segunda'),
    validar: () => [
      ...(versionesDe(CASO_PRIMERA()).length === 1 && versionesDe(CASO_SEGUNDA()).length === 1 ? [] : ['Se esperaba una versión por disposición.']),
      ...sinDemo(),
    ],
    verificar: (ev) => [
      {
        id: 'reporte',
        texto: 'Reporte documental de Banamex 120 · junio 2026 construido',
        ok: hay(ev, 'reporte-tecnico-consultado', (d) => d.naturaleza === 'documental' && d.sujeto === ID_DOC && d.mes === MES_DOC),
      },
      {
        id: 'cobertura',
        texto: 'Con las dos disposiciones y cobertura determinable 2 de 2',
        ok: hay(ev, 'reporte-tecnico-consultado', (d) => d.sujeto === ID_DOC && d.mes === MES_DOC && d.disposicionesUniverso === 2 && d.casosCalculados === 2 && d.coberturaDeterminable === true && String(d.cobertura).startsWith('2 de 2')),
      },
    ],
    nota: 'La lectura de cifras (Estado total vs comparable) se evalúa en Typeform.',
  },
  {
    id: 'DP-07',
    titulo: 'Asistente de alta de un crédito DEMO',
    objetivo: 'Completar los 7 pasos del asistente y confirmar el contrato DEMO v1.',
    universo: 'demo',
    version: 1,
    inicio: '/deuda/demo/nuevo',
    estadoInicial: 'Asistente de alta vacío; sin créditos DEMO en el espacio de la tarea.',
    preparar: () => null,
    validar: () => [...(repositorioSimulacion().estado().creditos.length ? ['Ya hay créditos DEMO en el espacio.'] : []), ...sinDocumental()],
    verificar: () => {
      const e = repositorioSimulacion().estado()
      const delAsistente = e.creditos.filter((c) => esTemporal(c.id))
      return [
        { id: 'credito', texto: 'Crédito DEMO creado con el asistente', ok: delAsistente.length > 0 },
        { id: 'contrato', texto: 'Contrato DEMO v1 confirmado', ok: delAsistente.some((c) => e.contratos.some((v) => v.creditoId === c.id)) },
      ]
    },
    nota: 'Los créditos cargados con «Cargar escenario» no cuentan: solo los creados por el asistente.',
  },
  {
    id: 'DP-08',
    titulo: 'Mensualidad DEMO completa',
    objetivo: 'Operar febrero 2026 de DEMO-CRED-001: solicitud bancaria, cálculo, comparación, revisión técnica y aplicación simulada.',
    universo: 'demo',
    version: 1,
    inicio: `/deuda/demo/${ID_DEMO}/operacion-mensual?disposicion=D1&mes=${MES_DEMO}`,
    estadoInicial: 'DEMO-CRED-001 con contrato v1 y TIIE simuladas del escenario; febrero 2026 sin solicitud, sin cálculo, sin versión y sin aplicación.',
    preparar: () => {
      const r = cargarEscenario(repositorioSimulacion(), '001')
      return r.ok ? null : r.motivo
    },
    validar: () => {
      const e = repositorioSimulacion().estado()
      return [
        ...(ultimaVersion(e, ID_DEMO)?.version === 1 ? [] : ['DEMO-CRED-001 debe tener contrato v1.']),
        ...(e.solicitudes.length || e.aplicaciones.length ? ['El escenario no debe tener solicitudes ni aplicaciones.'] : []),
        ...(historialDeSimulacion().estado().versiones.length ? ['El escenario no debe tener versiones técnicas.'] : []),
        ...sinDocumental(),
      ]
    },
    verificar: (ev) => {
      const e = repositorioSimulacion().estado()
      const caso = casoIdDemo(MES_DEMO)
      return [
        { id: 'solicitud', texto: 'Solicitud bancaria simulada de febrero registrada', ok: e.solicitudes.some((s) => s.creditoId === ID_DEMO && s.periodo === MES_DEMO) },
        { id: 'calculo', texto: 'Cálculo y comparación de febrero ejecutados', ok: hay(ev, 'calculo-ejecutado', (d) => d.casoId === caso && d.estado === 'calculado' && d.comparacion === 'disponible') },
        { id: 'revision', texto: 'Versión técnica de febrero guardada', ok: historialDeSimulacion().versionesDe(caso).length >= 1 },
        { id: 'aplicacion', texto: 'Amortización simulada de febrero aplicada', ok: aplicacionesActivas(e, ID_DEMO, 'D1').some((a) => a.periodo === MES_DEMO) },
      ]
    },
  },
  {
    id: 'DP-09',
    titulo: 'Interpretar un reporte DEMO con excepciones',
    objetivo: 'Abrir el consolidado DEMO de DEMO-CRED-001 e interpretar sus excepciones y revisiones desactualizadas.',
    universo: 'demo',
    version: 1,
    inicio: `/deuda/demo/${ID_DEMO}/reporte`,
    estadoInicial:
      'DEMO-CRED-001 con febrero, marzo y abril 2026 operados y aplicados con las solicitudes del escenario DEMO (marzo +0.44 y abril −0.33 frente al banco) y contrato v2 (sobretasa 0.90 desde el 26/03/2026) que deja abril desactualizado.',
    preparar: () => {
      const r = cargarEscenario(repositorioSimulacion(), '001')
      if (!r.ok) return r.motivo
      // Solicitudes del escenario DEMO usado en las pruebas E2E (demo-casos: tresMeses), ficticias.
      return operarMesDemo('2026-02', '80083.33', '1000000.00') ?? operarMesDemo('2026-03', '64594.00', '1000000.00') ?? operarMesDemo('2026-04', '63292.00', '1000000.00') ?? contratoV2Demo()
    },
    validar: () => {
      const e = repositorioSimulacion().estado()
      const m = construirReporteDemo(e, historialDeSimulacion(), ID_DEMO, '2026-02', '2026-04')
      if (!m) return ['No se pudo construir el reporte DEMO del escenario.']
      return [
        ...(m.excepciones.some((x) => x.tipo === 'historial-desactualizado' || x.tipo === 'proyeccion-desactualizada') ? [] : ['El reporte no muestra revisiones desactualizadas.']),
        ...(m.excepciones.some((x) => x.tipo === 'diferencia') ? [] : ['El reporte no muestra diferencias.']),
        ...sinDocumental(),
      ]
    },
    verificar: (ev) => [
      { id: 'reporte', texto: 'Consolidado DEMO de DEMO-CRED-001 construido con excepciones', ok: hay(ev, 'reporte-demo-consultado', (d) => d.creditoId === ID_DEMO && Number(d.excepciones) > 0) },
      { id: 'desactualizadas', texto: 'El rango consultado incluye las revisiones desactualizadas', ok: hay(ev, 'reporte-demo-consultado', (d) => d.creditoId === ID_DEMO && Number(d.desactualizadas) > 0) },
    ],
    nota: 'La interpretación (qué significa cada excepción y qué haría) es el objetivo de la tarea y se evalúa en Typeform y por el observador.',
  },
]

export const tareaPorId = (id: string | undefined): Tarea | null => TAREAS.find((t) => t.id === id?.toUpperCase()) ?? null

export const cumplida = (criterios: Criterio[]) => criterios.length > 0 && criterios.every((c) => c.ok)
