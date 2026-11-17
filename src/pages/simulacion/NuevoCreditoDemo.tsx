import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Icon, Tag, Text, TextField, Tile } from '@ds/index'
import { Select } from '@/components/ui/Select'
import { InlineNotice } from '@/components/ui/States'
import { generarPeriodos } from '@/data/operacion/calculo/amortizacion'
import { importeCanonico } from '@/data/operacion/calculo/normalizacion'
import { importeMXN } from '@/utils/insumos'
import { configuracionInicial, resolverTasaDemo, siguienteIdDemo, tasaValida, validarAlta, validarConfiguracion, type EntradaCredito } from '@/data/simulacion/contrato'
import { cargarEscenario, configuracionDemoPara, datosAltaDemo, tiieDemoPara, ID_ESCENARIO_001, ID_ESCENARIO_002 } from '@/data/simulacion/escenario'
import {
  ETIQUETA_CONVENCION,
  ETIQUETA_DOCUMENTO,
  ETIQUETA_ESQUEMA,
  ETIQUETA_PLANTILLA,
  ETIQUETA_POLITICA,
  FUENTE_TIIE_SIMULADA,
  TIPOS_FINANCIAMIENTO,
  type CondicionesDemo,
  type ConfiguracionDemo,
  type CreditoDemo,
  type DisposicionDemo,
  type DocumentoContrato,
  type TipoFinanciamientoDemo,
} from '@/data/simulacion/tipos'
import { AvisoAlmacen, Dato, MarcaDemo, documentoDe, fecha, fechaCorta, hrefExpedienteDemo, hrefOperacionDemo, monto, useSimulacion } from './comun'
import { ListaProblemas, TablaCalendario, TablaSobretasas } from './ExpedienteDemo'
import styles from './NuevoCreditoDemo.module.css'
import { marcarTemporal } from '@/data/simulacion/temporales'
import { claveAlmacen } from '@/pruebas/espacio'

/** Etapas del alta guiada de un crédito DEMO. */
const PASOS = [
  { n: 1, id: 'identificacion', titulo: 'Identificación', icono: 'badge' },
  { n: 2, id: 'terminos', titulo: 'Términos del contrato', icono: 'contract' },
  { n: 3, id: 'condiciones', titulo: 'Condiciones financieras', icono: 'tune' },
  { n: 4, id: 'disposiciones', titulo: 'Disposiciones y calendario', icono: 'calendar_month' },
  { n: 5, id: 'tasas', titulo: 'Tasas de referencia', icono: 'percent' },
  { n: 6, id: 'documentos', titulo: 'Documentos', icono: 'attach_file', opcional: true },
  { n: 7, id: 'revision', titulo: 'Revisión y confirmación', icono: 'verified' },
] as const
const TOTAL = PASOS.length

const CAMPOS_PASO_1 = ['id', 'nombre', 'acreedor', 'tipoFinanciamiento', 'moneda', 'descripcion', 'referenciaContractual'] as const
const CAMPOS_PASO_2 = ['fechaContratacion', 'fechaVencimiento', 'montoContratado', 'fechaPrimeraDisposicion', 'numeroDisposiciones'] as const

/** Antes de crear el crédito (pasos 1–3) el avance vive en esta sesión del navegador. */
const CLAVE_ALTA = claveAlmacen('deuda-proto:asistente-alta:v1')
const claveAvance = (id: string) => claveAlmacen(`deuda-proto:asistente-avance:${id}`)
const leer = <T,>(k: string): T | null => {
  try {
    const v = sessionStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : null
  } catch {
    return null
  }
}
const escribir = (k: string, v: unknown) => {
  try {
    if (v === null) sessionStorage.removeItem(k)
    else sessionStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* sin almacenamiento de sesión: el avance dura mientras la página siga abierta */
  }
}

const VACIO = (id: string): EntradaCredito => ({
  id,
  nombre: '',
  acreedor: '',
  tipoFinanciamiento: 'Crédito simple',
  moneda: 'MXN',
  descripcion: '',
  referenciaContractual: '',
  fechaContratacion: '',
  fechaVencimiento: '',
  montoContratado: '',
  fechaPrimeraDisposicion: '',
  tipoTasa: 'variable',
  numeroDisposiciones: '1',
})

interface AltaEnCurso {
  f: EntradaCredito
  condiciones: CondicionesDemo
  alcanzado: number
}

const condicionesIniciales = (): CondicionesDemo => configuracionInicial({ tipoTasa: 'variable' } as CreditoDemo).condiciones

/**
 * Alta guiada de un crédito DEMO en 7 etapas (acordeón que funciona como stepper). Los pasos 1–3 se
 * capturan en la sesión; al terminar el 3 se crea el crédito y su borrador de configuración. Los pasos
 * 4–7 trabajan sobre ese borrador con las mismas validaciones del expediente, y el 7 confirma el
 * contrato DEMO v1. Identificador ficticio DEMO-…; ningún registro SHCP.
 */
export default function NuevoCreditoDemo() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const { estado, repo, refrescar } = useSimulacion()
  const creditoId = params.get('credito')
  const credito = creditoId ? (estado.creditos.find((c) => c.id === creditoId) ?? null) : null
  const version = credito ? (estado.contratos.filter((v) => v.creditoId === credito.id).sort((a, b) => a.version - b.version).at(-1) ?? null) : null
  const borrador = credito ? (estado.borradores.find((b) => b.creditoId === credito.id) ?? null) : null
  const soloLectura = !!estado.bloqueado || (credito ? estado.creditosBloqueados.includes(credito.id) : false)

  // ---- Fase A: alta en curso (antes de crear el crédito) ----
  const [alta, setAlta] = useState<AltaEnCurso>(
    () => leer<AltaEnCurso>(CLAVE_ALTA) ?? { f: VACIO(siguienteIdDemo(estado.idsOcupados)), condiciones: condicionesIniciales(), alcanzado: 1 },
  )
  // Escritura síncrona tras cada cambio: el avance sobrevive a una recarga inmediata.
  useLayoutEffect(() => {
    if (!credito) escribir(CLAVE_ALTA, alta)
  }, [alta, credito])

  // ---- Fase B: configuración del crédito creado (borrador) ----
  const [cfg, setCfg] = useState<ConfiguracionDemo | null>(null)
  useEffect(() => {
    if (credito) setCfg(structuredClone(borrador?.configuracion ?? version?.configuracion ?? configuracionInicial(credito)))
    // Solo al cambiar de crédito: después, el estado local es la fuente mientras se edita.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [credito?.id])
  const [avanceB, setAvanceB] = useState(() => (creditoId ? (leer<number>(claveAvance(creditoId)) ?? 4) : 4))
  useEffect(() => {
    if (creditoId) escribir(claveAvance(creditoId), avanceB)
  }, [avanceB, creditoId])

  const confirmado = !!version
  const alcanzado = confirmado ? TOTAL + 1 : credito ? Math.max(4, avanceB) : alta.alcanzado
  const pasoUrl = Number(params.get('paso'))
  const paso = confirmado ? 0 : Math.min(Math.max(Number.isInteger(pasoUrl) && pasoUrl > 0 ? pasoUrl : credito ? 4 : 1, 1), alcanzado)

  const [aviso, setAviso] = useState<{ tono: 'ok' | 'error' | 'info'; texto: string } | null>(null)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const primerRender = useRef(true)

  // Al cambiar de etapa, el foco y la vista van a su encabezado (no en la carga inicial).
  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false
      return
    }
    const el = document.getElementById(`paso-${paso}-boton`)
    el?.focus({ preventScroll: true })
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [paso])

  function irA(n: number, extra: Record<string, string> = {}) {
    // En la fase B, cambiar de etapa guarda lo editado en el borrador.
    if (credito && cfg && !confirmado && !soloLectura) repo.guardarBorrador(credito.id, cfg)
    setAviso(null)
    setErrores({})
    setParams(
      (prev) => {
        const q = new URLSearchParams(prev)
        Object.entries(extra).forEach(([k, v]) => q.set(k, v))
        q.set('paso', String(n))
        return q
      },
      { replace: false },
    )
    if (credito) refrescar()
  }
  const avanzar = (n: number) => {
    if (credito) setAvanceB((a) => Math.max(a, n + 1))
    else setAlta((a) => ({ ...a, alcanzado: Math.max(a.alcanzado, n + 1) }))
    irA(n + 1)
  }

  // ---- Datos derivados para resúmenes y validaciones ----
  const f = alta.f
  const datos = credito ?? f
  const condiciones = credito ? (cfg?.condiciones ?? null) : alta.condiciones
  const problemas = useMemo(() => (credito && cfg ? validarConfiguracion(credito, cfg) : []), [credito, cfg])
  const fechasRequeridas = useMemo(() => [...new Set((cfg?.disposiciones ?? []).flatMap((d) => (d.periodos ?? []).map((p) => p.fechaReferenciaTasa)))].sort(), [cfg])
  const tasasOk = cfg ? fechasRequeridas.filter((x) => resolverTasaDemo(estado.tasas, cfg.condiciones, x).estado === 'encontrada').length : 0
  const documentos = credito ? estado.documentos.filter((d) => d.creditoId === credito.id) : []

  const resumen: Record<number, ReactNode> = {
    1: datos.nombre ? `${datos.nombre} · ${datos.acreedor} · ${datos.tipoFinanciamiento}` : null,
    2: datos.montoContratado ? `${monto(String(datos.montoContratado))} · ${fecha(datos.fechaContratacion)} a ${fecha(datos.fechaVencimiento)} · ${datos.numeroDisposiciones} disposición(es)` : null,
    3: condiciones
      ? condiciones.tipoTasa === 'fija'
        ? `Tasa fija ${condiciones.tasaFija ?? '—'} % · ${ETIQUETA_ESQUEMA[condiciones.esquema]}`
        : `TIIE 28 + ${condiciones.sobretasas[0]?.valor ?? '—'} pp · ${ETIQUETA_ESQUEMA[condiciones.esquema]}`
      : null,
    4: cfg && credito ? `${cfg.disposiciones.length} de ${credito.numeroDisposiciones} disposición(es) · ${cfg.disposiciones.reduce((t, d) => t + (d.periodos?.length ?? 0), 0)} periodos` : null,
    5: cfg ? (cfg.condiciones.tipoTasa === 'fija' ? 'No aplica (tasa fija)' : `${tasasOk} de ${fechasRequeridas.length} fechas con TIIE simulada`) : null,
    6: credito ? (documentos.length ? `${documentos.length} documento(s)` : 'Sin documentos') : null,
    7: version ? `Contrato DEMO v${version.version} confirmado` : null,
  }
  const parcial = (n: number) => n === 5 && !!cfg && cfg.condiciones.tipoTasa === 'variable' && tasasOk < fechasRequeridas.length

  // ---- Acciones por etapa ----
  function validarCampos(campos: readonly string[]) {
    const v = validarAlta({ ...f, tipoTasa: alta.condiciones.tipoTasa }, estado.idsOcupados)
    const e = 'errores' in v ? Object.fromEntries(Object.entries(v.errores).filter(([k]) => campos.includes(k))) : {}
    setErrores(e)
    if (Object.keys(e).length) setAviso({ tono: 'error', texto: 'Revisa los campos marcados.' })
    return Object.keys(e).length === 0
  }

  function crearCredito() {
    const v = validarAlta({ ...f, tipoTasa: alta.condiciones.tipoTasa }, estado.idsOcupados)
    if ('errores' in v) {
      const paso1 = Object.keys(v.errores).some((k) => (CAMPOS_PASO_1 as readonly string[]).includes(k))
      setAviso({ tono: 'error', texto: `Faltan datos en «${paso1 ? PASOS[0].titulo : PASOS[1].titulo}»: vuelve a esa etapa para corregirlos.` })
      return
    }
    const borradorInicial: ConfiguracionDemo = { condiciones: alta.condiciones, disposiciones: [] }
    const p = validarConfiguracion({ ...v.credito, creadoEn: '' }, borradorInicial).filter((x) => x.seccion === 'condiciones' || x.seccion === 'sobretasas')
    if (p.length) {
      setAviso({ tono: 'error', texto: p.map((x) => x.mensaje).join(' ') })
      return
    }
    const r = repo.crearCredito(v.credito)
    if (!r.ok) {
      setAviso({ tono: 'error', texto: r.motivo })
      return
    }
    // Crédito temporal: vive solo en esta pestaña y no se agrega a la tabla de créditos DEMO.
    marcarTemporal(r.valor.id)
    const b = repo.guardarBorrador(r.valor.id, borradorInicial)
    if (!b.ok) {
      setAviso({ tono: 'error', texto: b.motivo })
      return
    }
    escribir(CLAVE_ALTA, null)
    escribir(claveAvance(r.valor.id), 4)
    refrescar()
    setParams({ credito: r.valor.id, paso: '4' })
  }

  function confirmar() {
    if (!credito || !cfg) return
    const g = repo.guardarBorrador(credito.id, cfg)
    if (!g.ok) return setAviso({ tono: 'error', texto: g.motivo })
    const r = repo.confirmarVersion(credito.id, null)
    refrescar()
    if (!r.ok) setAviso({ tono: 'error', texto: r.motivo })
    else {
      escribir(claveAvance(credito.id), null)
      window.setTimeout(() => {
        const el = document.getElementById('alta-final')
        el?.focus({ preventScroll: true })
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 60)
    }
  }

  function escenario(cual: '001' | '002') {
    const r = cargarEscenario(repo, cual)
    refrescar()
    if (r.ok) navigate(hrefExpedienteDemo(r.valor))
    else setAviso({ tono: 'error', texto: r.motivo })
  }

  const campo = (k: keyof EntradaCredito) => ({
    value: String(f[k] ?? ''),
    onChange: (e: { target: { value: string } }) => setAlta((a) => ({ ...a, f: { ...a.f, [k]: e.target.value } })),
    errorText: errores[k],
    disabled: soloLectura,
  })
  const rellenar = (campos: readonly string[]) => {
    const d = datosAltaDemo(siguienteIdDemo(estado.idsOcupados)) as Record<string, string>
    setAlta((a) => ({ ...a, f: { ...a.f, ...Object.fromEntries(campos.map((k) => [k, d[k]])) } }))
    setErrores({})
    setAviso({ tono: 'info', texto: 'Etapa rellenada con datos DEMO hipotéticos (escenario de referencia). Revísalos y pulsa «Continuar».' })
  }

  const fechaProps = { type: 'date', placeholder: 'aaaa-mm-dd' } as const
  const bloqueadoAntes = !!credito // los pasos 1–2 quedan registrados al crear el crédito

  function contenido(n: number) {
    switch (n) {
      case 1:
        return bloqueadoAntes && credito ? (
          <DatosRegistrados credito={credito} campos="identificacion" />
        ) : (
          <Etapa
            alRellenar={() => rellenar(CAMPOS_PASO_1)}
            soloLectura={soloLectura}
            alContinuar={() => validarCampos(CAMPOS_PASO_1) && avanzar(1)}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <TextField label="Identificador local" required supportingText="Ficticio: empieza con DEMO-." {...campo('id')} />
              <TextField label="Nombre del financiamiento" required {...campo('nombre')} />
              <TextField label="Acreedor" required supportingText="Nombre hipotético (p. ej. Banco Ejemplo)." {...campo('acreedor')} />
              <Select label="Tipo de financiamiento" value={f.tipoFinanciamiento} disabled={soloLectura} onChange={(e) => setAlta((a) => ({ ...a, f: { ...a.f, tipoFinanciamiento: e.target.value as TipoFinanciamientoDemo } }))}>
                {TIPOS_FINANCIAMIENTO.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
              <Select label="Moneda" value={f.moneda} disabled={soloLectura} onChange={(e) => setAlta((a) => ({ ...a, f: { ...a.f, moneda: e.target.value } }))}>
                <option value="MXN">MXN · peso mexicano</option>
              </Select>
              <TextField label="Referencia contractual simulada" supportingText="Opcional; se mostrará como simulada." {...campo('referenciaContractual')} />
              <TextField label="Descripción" multiline rows={2} className="md:col-span-2" {...campo('descripcion')} />
            </div>
          </Etapa>
        )
      case 2:
        return bloqueadoAntes && credito ? (
          <DatosRegistrados credito={credito} campos="terminos" />
        ) : (
          <Etapa alRellenar={() => rellenar(CAMPOS_PASO_2)} soloLectura={soloLectura} alContinuar={() => validarCampos(CAMPOS_PASO_2) && avanzar(2)}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <TextField label="Fecha de contratación" required {...fechaProps} {...campo('fechaContratacion')} />
              <TextField label="Fecha de vencimiento" required {...fechaProps} {...campo('fechaVencimiento')} />
              <TextField label="Monto contratado (MXN)" required inputMode="decimal" supportingText="Positivo, máximo dos decimales; no se redondea." {...campo('montoContratado')} />
              <TextField label="Fecha de primera disposición" required {...fechaProps} {...campo('fechaPrimeraDisposicion')} />
              <TextField label="Número de disposiciones" type="number" min={1} max={10} required {...campo('numeroDisposiciones')} />
              <Select label="Periodicidad de pago" value="mensual" onChange={() => undefined} disabled>
                <option value="mensual">Mensual (única en la simulación)</option>
              </Select>
            </div>
          </Etapa>
        )
      case 3: {
        const c = credito ? cfg?.condiciones : alta.condiciones
        if (!c) return null
        const setC = (cambios: Partial<CondicionesDemo>) =>
          credito ? setCfg((x) => (x ? { ...x, condiciones: { ...x.condiciones, ...cambios } } : x)) : setAlta((a) => ({ ...a, condiciones: { ...a.condiciones, ...cambios } }))
        return (
          <Etapa
            soloLectura={soloLectura}
            alRellenar={() => {
              const v = validarAlta({ ...f, tipoTasa: c.tipoTasa }, new Set())
              const base = credito ?? ('credito' in v ? v.credito : null)
              if (!base) return setAviso({ tono: 'error', texto: 'Completa primero la identificación y los términos del contrato.' })
              setC({ ...configuracionDemoPara(base).condiciones, tipoTasa: c.tipoTasa, tasaFija: c.tipoTasa === 'fija' ? '8.5' : null, sobretasas: c.tipoTasa === 'fija' ? [] : configuracionDemoPara({ ...base, tipoTasa: 'variable' }).condiciones.sobretasas })
              setAviso({ tono: 'info', texto: 'Condiciones rellenadas con datos DEMO. Revísalas y pulsa «Continuar».' })
            }}
            etiquetaContinuar={credito ? 'Continuar' : 'Crear crédito y continuar'}
            alContinuar={() => {
              if (!credito) return crearCredito()
              const p = problemas.filter((x) => x.seccion === 'condiciones' || x.seccion === 'sobretasas')
              if (p.length) return setAviso({ tono: 'error', texto: p.map((x) => x.mensaje).join(' ') })
              avanzar(3)
            }}
            nota={!credito ? 'Al continuar se crea el crédito DEMO temporal (solo en esta pestaña) con estado «Borrador de configuración». La identificación y los términos quedan registrados; las condiciones siguen editables hasta confirmar el contrato.' : undefined}
          >
            <EditorCondiciones c={c} setC={setC} tipoTasaFijo={!!credito} soloLectura={soloLectura} />
          </Etapa>
        )
      }
      case 4:
        return credito && cfg ? (
          <Etapa
            soloLectura={soloLectura}
            alRellenar={() => {
              setCfg((x) => (x ? { ...x, disposiciones: configuracionDemoPara(credito).disposiciones } : x))
              setAviso({ tono: 'info', texto: 'Disposiciones y calendario rellenados con datos DEMO. Revísalos y pulsa «Continuar».' })
            }}
            alContinuar={() => {
              const p = problemas.filter((x) => x.seccion === 'disposiciones' || x.seccion === 'calendario')
              if (p.length) return setAviso({ tono: 'error', texto: p.map((x) => x.mensaje).join(' ') })
              avanzar(4)
            }}
          >
            <EditorDisposiciones credito={credito} cfg={cfg} setCfg={setCfg} tasas={estado.tasas} soloLectura={soloLectura} />
          </Etapa>
        ) : null
      case 5:
        return cfg ? (
          <Etapa
            soloLectura={soloLectura}
            alRellenar={
              cfg.condiciones.tipoTasa === 'variable'
                ? () => {
                    let registradas = 0
                    for (;;) {
                      const faltantes = fechasRequeridas.filter((x) => resolverTasaDemo(repo.estado().tasas, cfg.condiciones, x).estado !== 'encontrada')
                      const t = tiieDemoPara(faltantes)
                      if (!t) break
                      const r = repo.registrarTasa(t.fecha, t.valor, null)
                      if (!r.ok) {
                        setAviso({ tono: 'error', texto: r.motivo })
                        break
                      }
                      registradas++
                    }
                    refrescar()
                    if (registradas) setAviso({ tono: 'ok', texto: `${registradas} TIIE simulada(s) registradas con valores ficticios (del escenario DEMO cuando existen; si no, 7.00 %).` })
                  }
                : undefined
            }
            etiquetaRellenar="Registrar TIIE demo faltantes"
            alContinuar={() => avanzar(5)}
            nota={
              cfg.condiciones.tipoTasa === 'variable' && tasasOk < fechasRequeridas.length
                ? `Faltan ${fechasRequeridas.length - tasasOk} fecha(s): puedes continuar, pero el cálculo de esos meses se bloqueará hasta registrar su TIIE simulada.`
                : undefined
            }
          >
            <PasoTasas cfg={cfg} fechasRequeridas={fechasRequeridas} estado={estado} soloLectura={soloLectura} alRegistrar={(x, v) => {
              const r = repo.registrarTasa(x, v, null)
              refrescar()
              return r.ok ? null : r.motivo
            }} />
          </Etapa>
        ) : null
      case 6:
        return credito ? (
          <Etapa soloLectura={soloLectura} alContinuar={() => avanzar(6)} etiquetaContinuar={documentos.length ? 'Continuar' : 'Continuar sin documentos'}>
            <PasoDocumentos
              documentos={documentos}
              soloLectura={soloLectura}
              alRegistrar={(d) => {
                const r = repo.registrarDocumento({ creditoId: credito.id, ...d })
                refrescar()
                return r.ok ? null : r.motivo
              }}
            />
          </Etapa>
        ) : null
      case 7:
        return credito && cfg ? (
          <div className="flex flex-col gap-4">
            <Revision credito={credito} cfg={cfg} tasasOk={tasasOk} fechasRequeridas={fechasRequeridas.length} documentos={documentos.length} alEditar={(n) => irA(n)} />
            <ListaProblemas problemas={problemas} />
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="filled" icon="verified" onClick={confirmar} disabled={soloLectura || problemas.length > 0}>
                Confirmar contrato DEMO v1
              </Button>
              <Text variant="body-small" color="on-surface-variant">
                Se crea la versión contractual v1, inmutable. Después podrás operar cada mes y modificar condiciones desde el expediente (cada cambio crea otra versión).
              </Text>
            </div>
          </div>
        ) : null
    }
    return null
  }

  const completados = Math.min(alcanzado - 1, TOTAL)
  const pasoActual = PASOS.find((p) => p.n === paso)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <MarcaDemo />
        <Text variant="body-medium" color="on-surface-variant" className="max-w-3xl">
          Configura un financiamiento hipotético paso a paso para practicar la operación mensual. No se solicita ni se usa ningún registro SHCP real: el identificador es local y
          ficticio.
        </Text>
      </div>
      <AvisoAlmacen estado={estado} />
      {creditoId && !credito && <InlineNotice tone="warning">No existe un crédito DEMO «{creditoId}» en este navegador. Puedes empezar un alta nueva.</InlineNotice>}

      <Tile as="section" aria-label="Alta de crédito DEMO" padding="none">
        <div className={styles.cabecera}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Text variant="title-large" as="h2">
              {credito ? credito.nombre : 'Alta paso a paso'}
            </Text>
            <Text variant="label-large" color="on-surface-variant" aria-live="polite">
              {confirmado ? 'Alta completada' : `Paso ${paso} de ${TOTAL} · ${pasoActual?.titulo ?? ''}`}
            </Text>
          </div>
          <div className={styles.progreso} role="progressbar" aria-label="Avance del alta" aria-valuemin={0} aria-valuemax={TOTAL} aria-valuenow={completados} aria-valuetext={`${completados} de ${TOTAL} etapas completadas`}>
            <span style={{ width: `${(completados / TOTAL) * 100}%` }} />
          </div>
        </div>

        <ol className={styles.pasos}>
          {PASOS.map((p) => {
            const abierto = p.n === paso
            const hecho = p.n < alcanzado && !abierto
            const accesible = !confirmado && p.n <= alcanzado
            const estadoTexto = abierto ? 'En curso' : hecho ? (parcial(p.n) ? 'Parcial' : 'Completado') : 'opcional' in p ? 'Opcional' : 'Pendiente'
            return (
              <li key={p.n} className={`${styles.paso} ${abierto ? styles.abierto : ''} ${hecho ? styles.hecho : ''}`}>
                <h3 className={styles.encabezado}>
                  <button
                    id={`paso-${p.n}-boton`}
                    type="button"
                    className={styles.boton}
                    aria-expanded={abierto}
                    aria-controls={`paso-${p.n}-contenido`}
                    disabled={!accesible || abierto}
                    onClick={() => irA(p.n)}
                  >
                    <span className={styles.marca} aria-hidden>
                      {hecho ? <Icon name={parcial(p.n) ? 'pending' : 'check'} size={18} /> : p.n}
                    </span>
                    <span className={styles.textos}>
                      <span className={styles.titulo}>
                        {p.titulo}
                        {'opcional' in p && <span className={styles.opcional}> · opcional</span>}
                      </span>
                      {!abierto && resumen[p.n] && (hecho || confirmado) && <span className={styles.resumen}>{resumen[p.n]}</span>}
                    </span>
                    <span className={`${styles.estado} ${hecho ? styles.estadoHecho : ''}`}>{estadoTexto}</span>
                    {accesible && !abierto && hecho && <span className={styles.editar}>{credito && p.n < 3 ? 'Ver' : 'Editar'}</span>}
                  </button>
                </h3>
                {abierto && (
                  <div id={`paso-${p.n}-contenido`} role="region" aria-labelledby={`paso-${p.n}-boton`} className={styles.contenido}>
                    {aviso && (
                      <InlineNotice tone={aviso.tono === 'error' ? 'warning' : aviso.tono === 'ok' ? 'success' : 'info'}>
                        <span role="status">{aviso.texto}</span>
                      </InlineNotice>
                    )}
                    {contenido(p.n)}
                  </div>
                )}
              </li>
            )
          })}
        </ol>

        {confirmado && credito && (
          <div id="alta-final" tabIndex={-1} className={styles.final}>
            <InlineNotice tone="success" title="Contrato DEMO configurado">
              El crédito {credito.id} quedó configurado con el contrato DEMO v{version!.version}. Ya puedes operar sus meses: registrar la solicitud bancaria simulada, calcular y comparar. Es
              un crédito temporal de práctica: vive solo mientras esta pestaña esté abierta y no se agrega a la tabla de créditos DEMO.
            </InlineNotice>
            <div className="flex flex-wrap gap-3">
              <Button variant="filled" icon="play_arrow" href={hrefOperacionDemo(credito.id, { disposicion: version!.configuracion.disposiciones[0]?.clave, mes: null })}>
                Ir a operación mensual
              </Button>
              <Button variant="outlined" icon="folder_open" href={hrefExpedienteDemo(credito.id)}>
                Ver expediente
              </Button>
              <Button
                variant="text"
                icon="add"
                onClick={() => {
                  setAlta({ f: VACIO(siguienteIdDemo(estado.idsOcupados)), condiciones: condicionesIniciales(), alcanzado: 1 })
                  setParams({})
                }}
              >
                Dar de alta otro crédito
              </Button>
            </div>
          </div>
        )}
      </Tile>

      <Tile as="section" variant="tonal" title="Escenarios de referencia" icon="playlist_add" subtitle="Cargan solo datos de entrada (contrato, calendario y TIIE ficticias); los importes los calcula el motor al operar cada mes.">
        <div className="flex flex-wrap gap-3">
          <Button variant="outlined" icon="upload" onClick={() => escenario('001')} disabled={estado.idsOcupados.has(ID_ESCENARIO_001) || !!estado.bloqueado}>
            Cargar escenario {ID_ESCENARIO_001}
          </Button>
          <Button variant="outlined" icon="upload" onClick={() => escenario('002')} disabled={estado.idsOcupados.has(ID_ESCENARIO_002) || !!estado.bloqueado}>
            Cargar escenario {ID_ESCENARIO_002} (dos disposiciones)
          </Button>
        </div>
        {(estado.idsOcupados.has(ID_ESCENARIO_001) || estado.idsOcupados.has(ID_ESCENARIO_002)) && (
          <InlineNotice tone="info">Un escenario ya cargado no se vuelve a crear: los identificadores locales no se reutilizan.</InlineNotice>
        )}
      </Tile>
    </div>
  )
}

/** Cuerpo de una etapa: contenido, «Rellenar con datos demo» y «Continuar». */
function Etapa({ children, alContinuar, alRellenar, etiquetaContinuar = 'Continuar', etiquetaRellenar = 'Rellenar con datos demo', nota, soloLectura }: {
  children: ReactNode
  alContinuar: () => void
  alRellenar?: () => void
  etiquetaContinuar?: string
  etiquetaRellenar?: string
  nota?: string
  soloLectura: boolean
}) {
  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        alContinuar()
      }}
    >
      {alRellenar && (
        <div className="flex justify-end">
          <Button type="button" variant="tonal" size="small" icon="auto_fix_high" onClick={alRellenar} disabled={soloLectura}>
            {etiquetaRellenar}
          </Button>
        </div>
      )}
      {children}
      {nota && (
        <Text variant="body-small" color="on-surface-variant">
          {nota}
        </Text>
      )}
      <div className="flex flex-wrap gap-3 border-t border-outline-variant pt-4">
        <Button type="submit" variant="filled" trailingIcon="arrow_forward" disabled={soloLectura}>
          {etiquetaContinuar}
        </Button>
      </div>
    </form>
  )
}

/** Datos ya registrados al crear el crédito (identificación y términos no se modifican). */
function DatosRegistrados({ credito, campos }: { credito: CreditoDemo; campos: 'identificacion' | 'terminos' }) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {campos === 'identificacion' ? (
          <>
            <Dato k="Identificador local">{credito.id}</Dato>
            <Dato k="Nombre del financiamiento">{credito.nombre}</Dato>
            <Dato k="Acreedor (hipotético)">{credito.acreedor}</Dato>
            <Dato k="Tipo de financiamiento">{credito.tipoFinanciamiento}</Dato>
            <Dato k="Moneda">{credito.moneda}</Dato>
            <Dato k="Referencia contractual" nota="Simulada">{credito.referenciaContractual || '—'}</Dato>
          </>
        ) : (
          <>
            <Dato k="Fecha de contratación">{fecha(credito.fechaContratacion)}</Dato>
            <Dato k="Fecha de vencimiento">{fecha(credito.fechaVencimiento)}</Dato>
            <Dato k="Monto contratado">{monto(credito.montoContratado)}</Dato>
            <Dato k="Primera disposición">{fecha(credito.fechaPrimeraDisposicion)}</Dato>
            <Dato k="Número de disposiciones">{credito.numeroDisposiciones}</Dato>
            <Dato k="Periodicidad">Mensual</Dato>
          </>
        )}
      </dl>
      <Text variant="body-small" color="on-surface-variant">
        Registrado al crear el crédito DEMO: el identificador local no se reutiliza. Para otros datos, da de alta un crédito nuevo.
      </Text>
    </div>
  )
}

function EditorCondiciones({ c, setC, tipoTasaFijo, soloLectura }: { c: CondicionesDemo; setC: (x: Partial<CondicionesDemo>) => void; tipoTasaFijo: boolean; soloLectura: boolean }) {
  const [tramo, setTramo] = useState({ valor: '', desde: '', motivo: '' })
  const [error, setError] = useState<string | null>(null)
  function agregarTramo() {
    const v = tasaValida(tramo.valor)
    if (v === null) return setError('Sobretasa no válida: puntos porcentuales con hasta 6 decimales (p. ej. 0.75).')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tramo.desde)) return setError('Indica desde qué fecha rige la sobretasa.')
    if (c.sobretasas.some((t) => t.vigenteDesde === tramo.desde)) return setError('Ya hay una sobretasa que inicia en esa fecha: las vigencias no pueden solaparse.')
    if (tramo.motivo.trim().length < 3) return setError('Indica el motivo o referencia (p. ej. «Contrato DEMO», «Convenio DEMO»).')
    let n = c.sobretasas.length + 1
    while (c.sobretasas.some((t) => t.id === `sobretasa-${n}`)) n++
    setC({ sobretasas: [...c.sobretasas, { id: `sobretasa-${n}`, valor: v, vigenteDesde: tramo.desde, motivo: tramo.motivo.trim(), registradoEnVersion: 0 }] })
    setTramo({ valor: '', desde: '', motivo: '' })
    setError(null)
  }
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" disabled={soloLectura}>
        <legend className="mb-2 text-sm font-medium">Regla de intereses y amortización</legend>
        <Select label="Tipo de tasa" value={c.tipoTasa} disabled={tipoTasaFijo} onChange={(e) => setC({ tipoTasa: e.target.value as 'variable' | 'fija', tasaFija: null, sobretasas: [] })}>
          <option value="variable">Variable: TIIE 28 simulada + sobretasa</option>
          <option value="fija">Fija</option>
        </Select>
        {c.tipoTasa === 'fija' && <TextField label="Tasa fija anual (%)" inputMode="decimal" value={c.tasaFija ?? ''} onChange={(e) => setC({ tasaFija: e.target.value.trim() || null })} />}
        <Select label="Plantilla de intereses" value={c.plantilla} onChange={(e) => setC({ plantilla: e.target.value as CondicionesDemo['plantilla'] })}>
          {Object.entries(ETIQUETA_PLANTILLA).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
        <Select label="Convención de días" value={c.convencionDias} onChange={(e) => setC({ convencionDias: e.target.value as CondicionesDemo['convencionDias'] })}>
          {Object.entries(ETIQUETA_CONVENCION).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
        <Select label="Esquema de amortización" value={c.esquema} onChange={(e) => setC({ esquema: e.target.value as CondicionesDemo['esquema'] })}>
          {Object.entries(ETIQUETA_ESQUEMA).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
        {c.tipoTasa === 'variable' && (
          <Select label="Si un periodo cruza un cambio de sobretasa" value={c.politicaVigencia} onChange={(e) => setC({ politicaVigencia: e.target.value as CondicionesDemo['politicaVigencia'] })}>
            {Object.entries(ETIQUETA_POLITICA).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        )}
      </fieldset>
      {tipoTasaFijo && (
        <Text variant="body-small" color="on-surface-variant" className="-mt-4">
          El tipo de tasa quedó registrado al crear el crédito.
        </Text>
      )}
      {c.tipoTasa === 'variable' && (
        <fieldset className="flex flex-col gap-3" disabled={soloLectura}>
          <legend className="mb-1 text-sm font-medium">Sobretasas y vigencias</legend>
          <TablaSobretasas tramos={c.sobretasas} alQuitar={(id) => setC({ sobretasas: c.sobretasas.filter((t) => t.id !== id) })} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <TextField label="Sobretasa (puntos porcentuales)" inputMode="decimal" value={tramo.valor} onChange={(e) => setTramo((x) => ({ ...x, valor: e.target.value }))} />
            <TextField label="Vigente desde" type="date" placeholder="aaaa-mm-dd" value={tramo.desde} onChange={(e) => setTramo((x) => ({ ...x, desde: e.target.value }))} />
            <TextField label="Motivo o referencia" value={tramo.motivo} onChange={(e) => setTramo((x) => ({ ...x, motivo: e.target.value }))} />
            <Button type="button" variant="tonal" icon="add" onClick={agregarTramo} className="self-center">
              Agregar sobretasa
            </Button>
          </div>
          {error && (
            <Text variant="body-small" role="status" className="text-error">
              {error}
            </Text>
          )}
        </fieldset>
      )}
    </div>
  )
}

function EditorDisposiciones({ credito, cfg, setCfg, tasas, soloLectura }: {
  credito: CreditoDemo
  cfg: ConfiguracionDemo
  setCfg: (f: (x: ConfiguracionDemo | null) => ConfiguracionDemo | null) => void
  tasas: Parameters<typeof TablaCalendario>[0]['tasas']
  soloLectura: boolean
}) {
  const [disp, setDisp] = useState({ fecha: cfg.disposiciones.length ? '' : credito.fechaPrimeraDisposicion, monto: '', inicio: '', corte: '25', periodos: '12' })
  const [error, setError] = useState<string | null>(null)
  const setDisposicion = (clave: string, f: (d: DisposicionDemo) => DisposicionDemo) => setCfg((x) => (x ? { ...x, disposiciones: x.disposiciones.map((d) => (d.clave === clave ? f(d) : d)) } : x))
  function agregar() {
    const m = importeMXN(disp.monto)
    if (!m) return setError('Monto de la disposición no válido (positivo, máximo dos decimales; no se redondea).')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(disp.fecha)) return setError('Fecha de disposición no válida.')
    const corte = Number(disp.corte)
    const n = Number(disp.periodos)
    if (!Number.isInteger(corte) || corte < 1 || corte > 28) return setError('Día de corte entre 1 y 28 (evita meses cortos).')
    if (!Number.isInteger(n) || n < 1 || n > 480) return setError('Número de amortizaciones entre 1 y 480.')
    const numero = cfg.disposiciones.length + 1
    setCfg((x) => (x ? { ...x, disposiciones: [...x.disposiciones, { clave: `D${numero}`, numero, fecha: disp.fecha, monto: importeCanonico(m)!, inicioCalendario: disp.inicio || disp.fecha, diaCorte: corte, numeroPeriodos: n, periodos: null }] } : x))
    setDisp({ fecha: '', monto: '', inicio: '', corte: '25', periodos: '12' })
    setError(null)
  }
  return (
    <fieldset className="flex flex-col gap-3" disabled={soloLectura}>
      <legend className="ds-visually-hidden">Disposiciones y calendario</legend>
      <Text variant="body-small" color="on-surface-variant">
        El crédito declara {credito.numeroDisposiciones} disposición(es) por un total de hasta {monto(credito.montoContratado)}. Registra cada una y genera su calendario DEMO.
      </Text>
      {cfg.disposiciones.map((d) => (
        <div key={d.clave} className="flex flex-col gap-2 rounded-nested border border-outline-variant p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Text variant="title-small" as="h4">
              Disposición {d.clave} · {fecha(d.fecha)} · {monto(d.monto)} · {d.numeroPeriodos} amortizaciones · corte día {d.diaCorte}
            </Text>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="tonal"
                size="small"
                icon="calendar_month"
                onClick={() => setDisposicion(d.clave, (x) => ({ ...x, periodos: generarPeriodos(x.inicioCalendario, x.diaCorte, x.numeroPeriodos) }))}
                aria-label={`${d.periodos ? 'Regenerar' : 'Generar'} calendario DEMO de ${d.clave}`}
              >
                {d.periodos ? 'Regenerar calendario DEMO' : 'Generar calendario DEMO'}
              </Button>
              {d.numero === cfg.disposiciones.length && (
                <Button type="button" variant="text" size="small" icon="delete" onClick={() => setCfg((x) => (x ? { ...x, disposiciones: x.disposiciones.slice(0, -1) } : x))}>
                  Quitar
                </Button>
              )}
            </div>
          </div>
          {d.periodos ? (
            <TablaCalendario
              cfg={cfg}
              d={d}
              tasas={tasas}
              editable={!soloLectura}
              alCambiarReferencia={(n, f) => setDisposicion(d.clave, (x) => ({ ...x, periodos: x.periodos!.map((p) => (p.numero === n ? { ...p, fechaReferenciaTasa: f } : p)) }))}
            />
          ) : (
            <InlineNotice tone="info">Disposición sin calendario: genera el calendario DEMO para ver periodos, fechas y amortizaciones previstas.</InlineNotice>
          )}
        </div>
      ))}
      {cfg.disposiciones.length < credito.numeroDisposiciones && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <TextField label="Fecha de disposición" type="date" placeholder="aaaa-mm-dd" value={disp.fecha} onChange={(e) => setDisp((x) => ({ ...x, fecha: e.target.value }))} />
          <TextField label="Monto dispuesto (MXN)" inputMode="decimal" value={disp.monto} onChange={(e) => setDisp((x) => ({ ...x, monto: e.target.value }))} />
          <TextField label="Inicio del calendario" type="date" placeholder="aaaa-mm-dd" supportingText="Por omisión, la fecha de disposición." value={disp.inicio} onChange={(e) => setDisp((x) => ({ ...x, inicio: e.target.value }))} />
          <TextField label="Día de corte (1 a 28)" type="number" min={1} max={28} value={disp.corte} onChange={(e) => setDisp((x) => ({ ...x, corte: e.target.value }))} />
          <TextField label="Número de amortizaciones" type="number" min={1} max={480} value={disp.periodos} onChange={(e) => setDisp((x) => ({ ...x, periodos: e.target.value }))} />
          <Button type="button" variant="tonal" icon="add" onClick={agregar} className="self-center">
            Agregar disposición
          </Button>
        </div>
      )}
      {error && (
        <Text variant="body-small" role="status" className="text-error">
          {error}
        </Text>
      )}
    </fieldset>
  )
}

function PasoTasas({ cfg, fechasRequeridas, estado, soloLectura, alRegistrar }: {
  cfg: ConfiguracionDemo
  fechasRequeridas: string[]
  estado: ReturnType<typeof useSimulacion>['estado']
  soloLectura: boolean
  alRegistrar: (fecha: string, valor: string) => string | null
}) {
  const [f, setF] = useState({ fecha: '', valor: '' })
  const [error, setError] = useState<string | null>(null)
  if (cfg.condiciones.tipoTasa === 'fija')
    return <InlineNotice tone="info">Con tasa fija no se usan tasas de referencia: esta etapa no aplica. Pulsa «Continuar».</InlineNotice>
  const faltantes = fechasRequeridas.filter((x) => resolverTasaDemo(estado.tasas, cfg.condiciones, x).estado !== 'encontrada')
  return (
    <div className="flex flex-col gap-4">
      <Text variant="body-small" color="on-surface-variant">
        {FUENTE_TIIE_SIMULADA} El calendario pide una TIIE 28 simulada por cada fecha de referencia. Si falta una, el cálculo de ese periodo se bloquea: no se usa la de otro periodo, la
        última disponible ni un promedio.
      </Text>
      <ul className="flex flex-wrap gap-2" aria-label="Fechas de referencia que pide el calendario">
        {fechasRequeridas.slice(0, 48).map((x) => {
          const ok = !faltantes.includes(x)
          return (
            <li key={x}>
              <Tag label={`${fechaCorta(x)} · ${ok ? 'configurada' : 'falta'}`} icon={ok ? 'check' : 'error'} tone={ok ? 'info' : 'warning'} />
            </li>
          )
        })}
      </ul>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <TextField label="Fecha de referencia" type="date" placeholder="aaaa-mm-dd" value={f.fecha} onChange={(e) => setF((x) => ({ ...x, fecha: e.target.value }))} disabled={soloLectura} />
        <TextField label="TIIE 28 simulada (% anual)" inputMode="decimal" value={f.valor} onChange={(e) => setF((x) => ({ ...x, valor: e.target.value }))} disabled={soloLectura} />
        <Button
          type="button"
          variant="tonal"
          icon="add"
          className="self-center"
          disabled={soloLectura}
          onClick={() => {
            const r = alRegistrar(f.fecha, f.valor)
            setError(r)
            if (!r) setF({ fecha: '', valor: '' })
          }}
        >
          Registrar TIIE simulada
        </Button>
      </div>
      {error && (
        <Text variant="body-small" role="status" className="text-error">
          {error}
        </Text>
      )}
    </div>
  )
}

function PasoDocumentos({ documentos, soloLectura, alRegistrar }: {
  documentos: DocumentoContrato[]
  soloLectura: boolean
  alRegistrar: (d: { tipo: DocumentoContrato['tipo']; descripcion: string; archivo: ReturnType<typeof documentoDe> }) => string | null
}) {
  const [tipo, setTipo] = useState<DocumentoContrato['tipo']>('contrato')
  const [descripcion, setDescripcion] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)
  return (
    <div className="flex flex-col gap-3">
      <Text variant="body-small" color="on-surface-variant">
        Referencia documental local y opcional. El archivo original no se almacena: solo se conservan nombre, tipo y tamaño.
      </Text>
      {documentos.length > 0 && (
        <ul className="flex flex-col gap-1 text-[13px]">
          {documentos.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2">
              <Icon name="draft" size={18} className="text-on-surface-variant" />
              <strong className="font-medium">{ETIQUETA_DOCUMENTO[d.tipo]}</strong> · {d.descripcion}
              {d.archivo ? ` · ${d.archivo.nombre} (${d.archivo.kb} KB) — archivo no almacenado` : ''}
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <Select label="Tipo de documento" value={tipo} onChange={(e) => setTipo(e.target.value as DocumentoContrato['tipo'])} disabled={soloLectura}>
          {Object.entries(ETIQUETA_DOCUMENTO).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
        <TextField label="Descripción del documento" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} disabled={soloLectura} />
        <label className="flex flex-col gap-1 text-[13px]">
          Archivo local (opcional, no se almacena)
          <input type="file" accept="application/pdf" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} disabled={soloLectura} />
        </label>
        <div className="flex flex-wrap items-center gap-2 self-center">
          <Button
            type="button"
            variant="tonal"
            icon="attach_file"
            disabled={soloLectura}
            onClick={() => {
              const r = alRegistrar({ tipo, descripcion, archivo: documentoDe(archivo) })
              setMensaje(r ?? 'Referencia documental registrada.')
              if (!r) setDescripcion('')
            }}
          >
            Registrar referencia
          </Button>
          <Button type="button" variant="text" icon="auto_fix_high" disabled={soloLectura} onClick={() => { setTipo('contrato'); setDescripcion('Contrato DEMO de apertura de crédito (simulado)') }}>
            Rellenar con datos demo
          </Button>
        </div>
      </div>
      {mensaje && (
        <Text variant="body-small" role="status">
          {mensaje}
        </Text>
      )}
    </div>
  )
}

function Revision({ credito, cfg, tasasOk, fechasRequeridas, documentos, alEditar }: {
  credito: CreditoDemo
  cfg: ConfiguracionDemo
  tasasOk: number
  fechasRequeridas: number
  documentos: number
  alEditar: (n: number) => void
}) {
  const c = cfg.condiciones
  const bloques: { n: number; titulo: string; filas: [string, ReactNode][] }[] = [
    { n: 1, titulo: 'Identificación', filas: [['Crédito', `${credito.id} · ${credito.nombre}`], ['Acreedor', credito.acreedor], ['Tipo', credito.tipoFinanciamiento]] },
    { n: 2, titulo: 'Términos del contrato', filas: [['Monto contratado', monto(credito.montoContratado)], ['Vigencia', `${fecha(credito.fechaContratacion)} a ${fecha(credito.fechaVencimiento)}`], ['Disposiciones', String(credito.numeroDisposiciones)]] },
    {
      n: 3,
      titulo: 'Condiciones financieras',
      filas: [
        ['Tasa', c.tipoTasa === 'fija' ? `Fija ${c.tasaFija ?? '—'} %` : `TIIE 28 simulada + ${c.sobretasas.map((t) => `${t.valor} pp desde ${fechaCorta(t.vigenteDesde)}`).join('; ') || '—'}`],
        ['Intereses', ETIQUETA_PLANTILLA[c.plantilla]],
        ['Amortización', ETIQUETA_ESQUEMA[c.esquema]],
      ],
    },
    { n: 4, titulo: 'Disposiciones y calendario', filas: cfg.disposiciones.map((d) => [d.clave, `${fecha(d.fecha)} · ${monto(d.monto)} · ${d.periodos?.length ?? 0} periodos`] as [string, ReactNode]) },
    { n: 5, titulo: 'Tasas de referencia', filas: [['TIIE simuladas', c.tipoTasa === 'fija' ? 'No aplica' : `${tasasOk} de ${fechasRequeridas} fechas`]] },
    { n: 6, titulo: 'Documentos', filas: [['Referencias', documentos ? String(documentos) : 'Sin documentos']] },
  ]
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {bloques.map((b) => (
        <section key={b.n} aria-label={`Resumen: ${b.titulo}`} className="flex flex-col gap-2 rounded-nested bg-surface-container-low p-3">
          <div className="flex items-center justify-between gap-2">
            <Text variant="title-small" as="h4">
              {b.titulo}
            </Text>
            {b.n >= 3 && (
              <Button type="button" variant="text" size="small" icon="edit" onClick={() => alEditar(b.n)} aria-label={`Editar ${b.titulo}`}>
                Editar
              </Button>
            )}
          </div>
          <dl className="flex flex-col gap-1 text-[13px]">
            {b.filas.map(([k, v]) => (
              <div key={k} className="flex flex-wrap gap-x-2">
                <dt className="text-on-surface-variant">{k}:</dt>
                <dd className="tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}

