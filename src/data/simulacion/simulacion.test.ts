/**
 * IT07 · Simulación operativa DEMO: U01–U35. Los valores esperados viven aquí (fixtures matemáticos); el
 * cálculo real lo hace el motor a partir del contrato configurado.
 */
import { describe, expect, it } from 'vitest'
import { capitalPrevisto, generarPeriodos, sumarDias } from '../operacion/calculo/amortizacion'
import { contarDias } from '../operacion/calculo/dias'
import { construirSnapshot, verificarSnapshot } from '../operacion/calculo/snapshot'
import { crearRepositorioHistorial, type Almacen } from '../operacion/historial/repositorio'
import { casoIdDe } from '../operacion/historial/tipos'
import { calcularIntereses } from '../operacion/calculo/motor'
import { construirLibroSimulacion } from '@/utils/excel'
import { crearRepositorioSimulacion, type RepositorioSimulacion } from './almacen'
import { configuracionInicial, resolverSobretasaDemo, siguienteIdDemo, validarAlta, validarConfiguracion, type EntradaCredito } from './contrato'
import { CONFIGURACION_001, CREDITO_001, cargarEscenario, ID_ESCENARIO_001, ID_ESCENARIO_002 } from './escenario'
import { calcularPeriodo, entradaSnapshot, evaluarPeriodo, eventoAplicacion, motivoNoAplicable, motivoNoReversible } from './operacion'
import { construirReporteDemo } from './reporte'
import type { ConfiguracionDemo } from './tipos'

function memoria(): Almacen & { texto: string | null } {
  const a = { texto: null as string | null, leer: () => a.texto, escribir: (t: string) => void (a.texto = t) }
  return a
}

let reloj = Date.parse('2026-11-04T10:00:00.000Z')
const tic = () => new Date((reloj += 1000))

function entorno() {
  const almacen = memoria()
  const almacenHist = memoria()
  const repo = crearRepositorioSimulacion(almacen, tic)
  const hist = crearRepositorioHistorial(almacenHist, tic, ['simulacion'])
  return { almacen, almacenHist, repo, hist }
}

type Entorno = ReturnType<typeof entorno>

/** Opera un mes por la misma API que usa la interfaz: solicitud → cálculo → versión → aplicación. */
function operarMes(en: Entorno, mes: string, banco: { intereses: string; capital: string }, opciones: { aplicar?: boolean; disp?: string; credito?: string } = {}) {
  const credito = opciones.credito ?? ID_ESCENARIO_001
  const disp = opciones.disp ?? 'D1'
  const s = en.repo.registrarSolicitud(
    { creditoId: credito, disposicion: disp, periodo: mes, fechaSolicitud: null, fechaPrevistaPago: null, intereses: banco.intereses, capital: banco.capital, saldoInformado: null, inicioInformado: null, finInformado: null, referencia: `Aviso DEMO ${mes}`, documento: null, observaciones: '' },
    null,
  )
  expect(s.ok).toBe(true)
  const p = evaluarPeriodo(en.repo.estado(), credito, disp, mes)!
  const r = calcularPeriodo(p)!
  const entrada = entradaSnapshot(p, r)!
  const snap = construirSnapshot(entrada)
  const g = en.hist.guardarVersion(snap)
  if (opciones.aplicar !== false && r.estado === 'calculado') {
    const id = g.estado === 'creada' || g.estado === 'duplicada' ? g.version.id : null
    expect(motivoNoAplicable(p, { origen: 'previsto', resultadoVigente: true, versionGuardadaId: id })).toBeNull()
    const a = en.repo.registrarEvento(eventoAplicacion(p, 'previsto', id!, snap.huellaCalculo))
    expect(a.ok).toBe(true)
  }
  return { p, r, snap, g }
}

const entrada = (x: Partial<EntradaCredito> = {}): EntradaCredito => ({ ...CREDITO_001, numeroDisposiciones: 1, ...x })

describe('IT07 · alta, contrato y calendario', () => {
  it('U01 · crea un crédito DEMO con identificador ficticio y lo persiste', () => {
    const en = entorno()
    expect(siguienteIdDemo([])).toBe('DEMO-CRED-001')
    const v = validarAlta(entrada(), new Set())
    expect('credito' in v).toBe(true)
    const r = en.repo.crearCredito((v as { credito: never }).credito)
    expect(r.ok).toBe(true)
    expect(en.repo.estado().creditos.map((c) => c.id)).toEqual(['DEMO-CRED-001'])
    expect(siguienteIdDemo(en.repo.estado().idsOcupados)).toBe('DEMO-CRED-002')
    // Duplicado: rechazado.
    expect(en.repo.crearCredito((v as { credito: never }).credito).ok).toBe(false)
  })

  it('U02 · valida monto, fechas, moneda, identificador y nombre', () => {
    const e = (x: Partial<EntradaCredito>) => {
      const r = validarAlta(entrada(x), new Set(['DEMO-CRED-009']))
      return 'errores' in r ? r.errores : {}
    }
    expect(e({ montoContratado: '0' }).montoContratado).toBeTruthy()
    expect(e({ montoContratado: '-5' }).montoContratado).toBeTruthy()
    expect(e({ montoContratado: '1.005' }).montoContratado).toMatch(/no se redondea/)
    expect(e({ fechaVencimiento: '2026-01-15' }).fechaVencimiento).toMatch(/posterior/)
    expect(e({ moneda: 'USD' }).moneda).toBeTruthy()
    expect(e({ id: 'P04-0814128' }).id).toMatch(/DEMO-/)
    expect(e({ id: 'DEMO-CRED-009' }).id).toMatch(/Ya existe/)
    expect(e({ nombre: '  ' }).nombre).toBeTruthy()
    expect(e({ fechaPrimeraDisposicion: '2028-01-01' }).fechaPrimeraDisposicion).toBeTruthy()
  })

  it('U03 · disposición: obligatoria, dentro del contrato y con calendario', () => {
    const credito = { ...CREDITO_001, creadoEn: '2026-11-04T10:00:00.000Z' }
    const cfg = configuracionInicial(credito)
    expect(validarConfiguracion(credito, cfg).map((p) => p.seccion)).toEqual(expect.arrayContaining(['sobretasas', 'disposiciones']))
    const sinCal: ConfiguracionDemo = { ...CONFIGURACION_001, disposiciones: [{ ...CONFIGURACION_001.disposiciones[0], periodos: null }] }
    expect(validarConfiguracion(credito, sinCal).map((p) => p.mensaje).join()).toMatch(/falta generar el calendario/)
    const excede: ConfiguracionDemo = { ...CONFIGURACION_001, disposiciones: [{ ...CONFIGURACION_001.disposiciones[0], monto: '12000000.01' }] }
    expect(validarConfiguracion(credito, excede).map((p) => p.mensaje).join()).toMatch(/supera el monto contratado/)
    expect(validarConfiguracion(credito, CONFIGURACION_001)).toEqual([])
  })

  it('U04/U24 · la regla se configura por plantilla y se conserva versionada', () => {
    const en = entorno()
    expect(cargarEscenario(en.repo, '001').ok).toBe(true)
    const v1 = en.repo.estado().contratos[0]
    expect(v1.version).toBe(1)
    expect(v1.procedencia).toEqual({ reglaIntereses: 1, amortizacion: 1, disposiciones: { D1: 1 } })
    const p = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-02')!
    expect(p.contexto!.regla).toMatchObject({ plantilla: 'interes-simple-act-360', baseDias: 360, estadoVerificacion: 'simulada-para-demostracion', alcance: { creditoDemoId: ID_ESCENARIO_001 } })
    // Sin cambios no se crea otra versión.
    en.repo.guardarBorrador(ID_ESCENARIO_001, v1.configuracion)
    expect(en.repo.confirmarVersion(ID_ESCENARIO_001, 'sin cambios')).toMatchObject({ ok: false })
  })

  it('U05/U06 · base de días y conteo con inicio y fin incluidos', () => {
    expect(contarDias('2026-01-26', '2026-02-25', 'fin-menos-inicio-mas-uno')).toBe(31)
    expect(contarDias('2026-02-26', '2026-03-25', 'fin-menos-inicio-mas-uno')).toBe(28)
    expect(contarDias('2026-03-26', '2026-04-25', 'fin-menos-inicio-mas-uno')).toBe(31)
    const per = generarPeriodos('2026-01-26', 25, 3)
    expect(per.map((p) => [p.inicio, p.fin])).toEqual([
      ['2026-01-26', '2026-02-25'],
      ['2026-02-26', '2026-03-25'],
      ['2026-03-26', '2026-04-25'],
    ])
    expect(sumarDias('2026-03-01', -1)).toBe('2026-02-28')
    expect(() => generarPeriodos('2026-01-26', 31, 3)).toThrow(/1 y 28/)
    // Plantilla B (365).
    const en = entorno()
    en.repo.crearCredito(CREDITO_001)
    en.repo.guardarBorrador(ID_ESCENARIO_001, { ...CONFIGURACION_001, condiciones: { ...CONFIGURACION_001.condiciones, plantilla: 'interes-simple-act-365' } })
    en.repo.confirmarVersion(ID_ESCENARIO_001, null)
    en.repo.registrarTasa('2026-01-23', '7.00', null)
    const r = calcularPeriodo(evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-02')!)!
    // 12,000,000 × 7.75 % × 31 / 365 = 78,986.30…
    expect(r).toMatchObject({ estado: 'calculado', valor: '78986.30' })
  })

  it('U07/U08 · tasa integrada variable (TIIE + pp) y tasa fija sin TIIE', () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    const r = calcularPeriodo(evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-02')!)!
    expect(r.estado === 'calculado' && r.pasos.find((x) => x.etiqueta === 'Tasa integrada')?.valor).toBe('7.75 %')
    const fija = entorno()
    fija.repo.crearCredito({ ...CREDITO_001, tipoTasa: 'fija' })
    fija.repo.guardarBorrador(ID_ESCENARIO_001, { ...CONFIGURACION_001, condiciones: { ...CONFIGURACION_001.condiciones, tipoTasa: 'fija', tasaFija: '8.5', sobretasas: [] } })
    expect(fija.repo.confirmarVersion(ID_ESCENARIO_001, null).ok).toBe(true)
    const rf = calcularPeriodo(evaluarPeriodo(fija.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-02')!)!
    // 12,000,000 × 8.5 % × 31 / 360 = 87,833.33; ninguna TIIE registrada.
    expect(rf).toMatchObject({ estado: 'calculado', valor: '87833.33' })
    expect(rf.estado === 'calculado' && rf.pasos.some((x) => x.etiqueta === 'TIIE')).toBe(false)
  })

  it('U09 · TIIE faltante: bloquea con mensaje y no usa otra fecha', () => {
    const en = entorno()
    en.repo.crearCredito(CREDITO_001)
    en.repo.guardarBorrador(ID_ESCENARIO_001, structuredClone(CONFIGURACION_001))
    en.repo.confirmarVersion(ID_ESCENARIO_001, null)
    en.repo.registrarTasa('2026-01-22', '7.00', null) // fecha vecina: no se usa
    const p = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-02')!
    expect(p.bloqueos.find((b) => b.id === 'tiie')?.mensaje).toBe('No es posible calcular febrero 2026: falta la TIIE simulada correspondiente a la fecha de referencia 23 de enero de 2026.')
    const r = calcularPeriodo(p)!
    expect(r.estado).toBe('bloqueado')
    expect(r.estado === 'bloqueado' && r.requisitos.find((q) => q.id === 'tiie')?.motivo).toMatch(/No existe una TIIE simulada configurada para la fecha de referencia del periodo/)
  })

  it('U10 · sobretasa sin vigencia o que cruza el periodo: bloquea', () => {
    const c = { ...CONFIGURACION_001.condiciones, sobretasas: [{ id: 'a', valor: '0.75', vigenteDesde: '2026-03-01', motivo: 'x', registradoEnVersion: 1 }] }
    expect(resolverSobretasaDemo(c, { inicio: '2026-01-26', fin: '2026-02-25' }).estado).toBe('sin-vigencia')
    const dos = { ...c, sobretasas: [{ id: 'a', valor: '0.75', vigenteDesde: '2026-01-15', motivo: 'x', registradoEnVersion: 1 }, { id: 'b', valor: '0.90', vigenteDesde: '2026-05-01', motivo: 'y', registradoEnVersion: 2 }] }
    expect(resolverSobretasaDemo(dos, { inicio: '2026-04-26', fin: '2026-05-25' }).estado).toBe('cruza')
    expect(resolverSobretasaDemo({ ...dos, politicaVigencia: 'vigente-al-fin' }, { inicio: '2026-04-26', fin: '2026-05-25' })).toMatchObject({ estado: 'encontrada', valor: '0.90' })
    expect(resolverSobretasaDemo({ ...dos, politicaVigencia: 'vigente-al-inicio' }, { inicio: '2026-04-26', fin: '2026-05-25' })).toMatchObject({ estado: 'encontrada', valor: '0.75' })
  })

  it('U11/U12/U13 · amortización lineal, bullet y ajuste del último centavo', () => {
    expect(capitalPrevisto('lineal', '12000000.00', 12)).toEqual(Array(12).fill('1000000.00'))
    expect(capitalPrevisto('bullet', '5000000.00', 3)).toEqual(['0.00', '0.00', '5000000.00'])
    const c = capitalPrevisto('lineal', '1000000.00', 3)
    expect(c).toEqual(['333333.33', '333333.33', '333333.34'])
    expect(capitalPrevisto('lineal', '100.00', 7).at(-1)).toBe('14.32')
    expect(() => capitalPrevisto('lineal', '0', 3)).toThrow()
  })
})

describe('IT07 · tres mensualidades consecutivas (DEMO-CRED-001)', () => {
  function tresMeses() {
    const en = entorno()
    expect(cargarEscenario(en.repo, '001').ok).toBe(true)
    const feb = operarMes(en, '2026-02', { intereses: '80083.33', capital: '1000000.00' })
    const mar = operarMes(en, '2026-03', { intereses: '64594.00', capital: '1000000.00' })
    const abr = operarMes(en, '2026-04', { intereses: '63292.00', capital: '1000000.00' })
    return { en, feb, mar, abr }
  }

  it('U17/U18/U19 · febrero, marzo y abril reproducen los fixtures desde el contrato', () => {
    const { feb, mar, abr } = tresMeses()
    expect([feb.r, mar.r, abr.r].map((r) => r.estado === 'calculado' && r.valor)).toEqual(['80083.33', '64594.44', '63291.67'])
    expect(mar.p.saldo).toMatchObject({ valor: '11000000.00', origen: 'aplicacion-simulada' })
    expect(abr.p.saldo.valor).toBe('10000000.00')
    expect(feb.p.contexto!.tiie).toMatchObject({ valor: '7', fechaReferencia: '2026-01-23', estadoFuente: 'simulacion' })
    expect(mar.r.estado === 'calculado' && mar.r.pasos.find((x) => x.etiqueta === 'Días')?.valor).toBe('28')
  })

  it('U21/U22/U23 · diferencias positiva, negativa y cero (intereses y capital)', () => {
    const { feb, mar, abr } = tresMeses()
    expect([feb.snap, mar.snap, abr.snap].map((s) => [s.comparacion.diferencia, s.comparacion.signo])).toEqual([
      ['0.00', 'cero'],
      ['0.44', 'positiva'],
      ['-0.33', 'negativa'],
    ])
    expect(feb.snap.simulacion!.comparacionCapital).toMatchObject({ diferencia: '0.00', signo: 'cero' })
  })

  it('U14/U20 · saldo proyectado y consolidado de tres meses', () => {
    const { en } = tresMeses()
    const m = construirReporteDemo(en.repo.estado(), en.hist, ID_ESCENARIO_001, '2026-02', '2026-04')!
    expect(m.total).toMatchObject({
      interesesEstado: '207969.44',
      interesesEstadoComparables: '207969.44',
      interesesBanco: '207969.33',
      diferenciaIntereses: '0.11',
      capitalPrevisto: '3000000.00',
      capitalAplicado: '3000000.00',
      saldoFinalCredito: '9000000.00',
    })
    expect(m.cobertura).toEqual({ total: 3, historicas: 3, vigentes: 3, comparablesIntereses: 3, comparablesCapital: 3, excluidas: 0, estado: 'completa' })
    expect([m.estado, m.exportabilidad.nivel]).toEqual(['vigente-completo', 'completa'])
    expect(m.periodos.map((p) => [p.mes, p.saldoInicial, p.saldoPosterior])).toEqual([
      ['2026-02', '12000000.00', '11000000.00'],
      ['2026-03', '11000000.00', '10000000.00'],
      ['2026-04', '10000000.00', '9000000.00'],
    ])
  })

  it('U27 · una solicitud no es un pago: sin aplicación el siguiente mes se bloquea', () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    operarMes(en, '2026-02', { intereses: '80083.33', capital: '1000000.00' }, { aplicar: false })
    const mar = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-03')!
    expect(mar.saldo.estado).toBe('requiere-aplicacion')
    expect(mar.bloqueos[0].mensaje).toMatch(/falta aplicar la amortización simulada de febrero 2026/)
    expect(calcularPeriodo(mar)!.estado).toBe('bloqueado')
  })

  it('U15/U16 · saldo insuficiente y doble aplicación rechazados', () => {
    const { en } = tresMeses()
    const abr = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-04')!
    expect(motivoNoAplicable(abr, { origen: 'previsto', resultadoVigente: true, versionGuardadaId: 'x' })).toMatch(/no se aplica dos veces/)
    const may = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-05')!
    const forzado = { ...may, capitalPrevisto: '9000000.01' }
    expect(motivoNoAplicable(forzado, { origen: 'previsto', resultadoVigente: true, versionGuardadaId: 'x' })).toMatch(/excede el saldo/)
    expect(motivoNoAplicable(may, { origen: 'previsto', resultadoVigente: true, versionGuardadaId: null })).toMatch(/Guarda primero la versión técnica/)
  })

  it('U25/U26 · cambio de sobretasa (v2): feb–abr conservan 0.75; mayo se bloquea o usa 0.90 según la política', () => {
    const { en, feb, abr } = tresMeses()
    const v1 = en.repo.estado().contratos[0]
    const cfg = structuredClone(v1.configuracion)
    cfg.condiciones.sobretasas.push({ id: 'sobretasa-2', valor: '0.90', vigenteDesde: '2026-05-01', motivo: 'Convenio DEMO', registradoEnVersion: 0 })
    en.repo.guardarBorrador(ID_ESCENARIO_001, cfg)
    expect(en.repo.confirmarVersion(ID_ESCENARIO_001, null)).toMatchObject({ ok: false })
    expect(en.repo.confirmarVersion(ID_ESCENARIO_001, 'Convenio DEMO: sobretasa 0.90 desde mayo')).toMatchObject({ ok: true })
    // Abril se recalcula idéntico (procedencia v1): la revisión guardada sigue vigente y no hay versión nueva.
    const abrNuevo = construirSnapshot(entradaSnapshot(evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-04')!, abr.r)!)
    expect(abrNuevo.huellaComparativo).toBe(abr.snap.huellaComparativo)
    expect(abrNuevo.simulacion!.versionContrato).toBe(1)
    // Mayo cruza el cambio: bloqueado con la política por omisión.
    operarMes(en, '2026-05', { intereses: '1', capital: '1000000.00' }, { aplicar: false })
    const may = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-05')!
    expect(may.bloqueos.map((b) => b.id)).toContain('sobretasa')
    // Política explícita (v3): vigente al fin del periodo → 0.90.
    const cfg3 = structuredClone(en.repo.estado().contratos[1].configuracion)
    cfg3.condiciones.politicaVigencia = 'vigente-al-fin'
    en.repo.guardarBorrador(ID_ESCENARIO_001, cfg3)
    expect(en.repo.confirmarVersion(ID_ESCENARIO_001, 'Política de vigencia: la del fin del periodo').ok).toBe(true)
    en.repo.registrarTasa('2026-04-25', '6.50', null)
    const may3 = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-05')!
    expect(may3.contexto!.sobretasa.valor).toBe('0.9') // forma canónica de 0.90 pp
    // 9,000,000 × 7.40 % × 30 / 360 = 55,500.00
    expect(calcularPeriodo(may3)).toMatchObject({ estado: 'calculado', valor: '55500.00' })
    // Las versiones técnicas anteriores no cambiaron.
    const febGuardada = en.hist.ultima(feb.snap.huellaCalculo ? casoIdDe({ naturaleza: 'simulacion', creditoId: ID_ESCENARIO_001, identidadDocumentalId: null, disposicion: 'D1', periodoOperativo: '2026-02' }) : '')!
    expect(febGuardada.huellaComparativo).toBe(feb.snap.huellaComparativo)
    expect(febGuardada.version).toBe(1)
  })

  it('U28/U29 · historial: v1, v2 por cambio de solicitud, idempotencia y observación como evento', () => {
    const { en, mar } = tresMeses()
    const caso = casoIdDe(mar.p.contexto!)
    expect(en.hist.guardarVersion(mar.snap).estado).toBe('duplicada')
    const s2 = en.repo.registrarSolicitud({ ...en.repo.estado().solicitudes.find((s) => s.periodo === '2026-03')!, intereses: '64594.44' }, 'Aclaración DEMO del banco')
    expect(s2.ok).toBe(true)
    const p = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-03')!
    const snap = construirSnapshot(entradaSnapshot(p, calcularPeriodo(p)!)!)
    expect(en.hist.guardarVersion(snap).estado).toBe('rechazada') // falta motivo
    const g = en.hist.guardarVersion(snap, { motivo: 'Solicitud corregida por el banco (DEMO)' })
    expect(g.estado).toBe('creada')
    expect(en.hist.versionesDe(caso).map((v) => v.version)).toEqual([1, 2])
    expect(en.hist.versionesDe(caso)[0].snapshot.comparacion.diferencia).toBe('0.44')
    expect(snap.comparacion.diferencia).toBe('0.00')
    const o = en.hist.registrarObservacion({ casoId: caso, versionId: en.hist.versionesDe(caso)[0].id, tipo: 'diferencia-por-revisar', descripcion: 'Diferencia +0.44 por redondeo del banco (DEMO).' })
    expect(o.estado).toBe('evento-registrado')
    expect(en.hist.versionesDe(caso)).toHaveLength(2)
    expect(verificarSnapshot(JSON.parse(JSON.stringify(snap))).estado).toBe('valido')
    expect(snap.schemaVersion).toBe(3)
  })

  it('U35 · corrección histórica: las proyecciones posteriores quedan desactualizadas hasta reconstruir', () => {
    const { en } = tresMeses()
    // Corrección retroactiva del monto dispuesto (v2): cambia el capital previsto de febrero.
    const cfg = structuredClone(en.repo.estado().contratos[0].configuracion)
    cfg.disposiciones[0].monto = '11000000.00'
    en.repo.guardarBorrador(ID_ESCENARIO_001, cfg)
    expect(en.repo.confirmarVersion(ID_ESCENARIO_001, 'Corrección DEMO del monto dispuesto').ok).toBe(true)
    const mar = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-03')!
    expect(mar.saldo.estado).toBe('desactualizado')
    expect(mar.bloqueos[0].mensaje).toMatch(/Proyección desactualizada desde febrero 2026/)
    const m = construirReporteDemo(en.repo.estado(), en.hist, ID_ESCENARIO_001, '2026-02', '2026-04')!
    expect(m.excepciones.map((x) => x.tipo)).toEqual(expect.arrayContaining(['proyeccion-desactualizada', 'historial-desactualizado']))
    // Reconstrucción controlada: solo se revierte la más reciente, con motivo.
    const activas = () => en.repo.estado().aplicaciones.filter((a) => a.tipo === 'aplicacion')
    const feb = activas()[0]
    expect(motivoNoReversible(en.repo.estado(), feb, 'x')).toMatch(/Primero revierte la aplicación más reciente/)
    for (const a of [...activas()].reverse()) {
      expect(motivoNoReversible(en.repo.estado(), a, 'Reconstrucción tras corrección')).toBeNull()
      en.repo.registrarEvento({ tipo: 'reversion', creditoId: a.creditoId, disposicion: a.disposicion, periodo: a.periodo, numeroPeriodo: a.numeroPeriodo, capitalAplicado: null, origenCapital: null, saldoAnterior: null, saldoPosterior: null, versionTecnicaId: null, huellaCalculo: null, versionContrato: null, aplicacionRevertidaId: a.id, motivo: 'Reconstrucción tras corrección' })
    }
    expect(evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-03')!.saldo.estado).toBe('requiere-aplicacion')
    // Los eventos nunca se borran: 3 aplicaciones + 3 reversiones, IDs únicos.
    const ids = en.repo.estado().aplicaciones.map((a) => a.id)
    expect(ids).toHaveLength(6)
    expect(new Set(ids).size).toBe(6)
  })
})

describe('IT07 · persistencia, integridad y aislamiento', () => {
  it('U30 · datos inválidos rechazados sin redondear', () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    expect(en.repo.registrarTasa('2026-02-30', '7', null).ok).toBe(false)
    expect(en.repo.registrarTasa('2026-02-25', '-1', null).ok).toBe(false)
    expect(en.repo.registrarTasa('2026-02-25', '6.80', null)).toMatchObject({ ok: false }) // ya existe con ese valor
    expect(en.repo.registrarTasa('2026-02-25', '6.81', null)).toMatchObject({ ok: false }) // corrección sin motivo
    expect(en.repo.registrarTasa('2026-02-25', '6.81', 'Corrección DEMO')).toMatchObject({ ok: true, valor: { version: 2 } })
    const s = en.repo.registrarSolicitud({ creditoId: ID_ESCENARIO_001, disposicion: 'D1', periodo: '2026-02', fechaSolicitud: null, fechaPrevistaPago: null, intereses: '1.005', capital: null, saldoInformado: null, inicioInformado: null, finInformado: null, referencia: '', documento: null, observaciones: '' }, null)
    expect(s.ok).toBe(false)
  })

  it('U31 · persistencia: otra instancia sobre el mismo almacén lee el escenario completo', () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    operarMes(en, '2026-02', { intereses: '80083.33', capital: '1000000.00' })
    const otra = crearRepositorioSimulacion(en.almacen)
    const e = otra.estado()
    expect([e.creditos.length, e.contratos.length, e.tasas.length, e.solicitudes.length, e.aplicaciones.length]).toEqual([1, 1, 3, 1, 1])
    expect(e.problemas).toEqual([])
  })

  it('U32 · almacenamiento dañado: registro conservado, crédito en solo lectura, sin IDs reutilizados', () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    operarMes(en, '2026-02', { intereses: '80083.33', capital: '1000000.00' })
    const d = JSON.parse(en.almacen.texto!)
    d.aplicaciones[0].saldoPosterior = '-5.00'
    en.almacen.texto = JSON.stringify(d)
    const e = en.repo.estado()
    expect(e.problemas).toHaveLength(1)
    expect(e.creditosBloqueados).toEqual([ID_ESCENARIO_001])
    expect(e.idsOcupados.has(d.aplicaciones[0].id)).toBe(true)
    const antes = en.almacen.texto
    expect(en.repo.registrarTasa('2026-04-25', '6.5', null).ok).toBe(true) // el catálogo compartido sigue disponible
    expect(JSON.parse(en.almacen.texto!).aplicaciones[0]).toEqual(JSON.parse(antes!).aplicaciones[0])
    const r = en.repo.registrarSolicitud({ ...en.repo.estado().solicitudes[0], intereses: '1.00' }, 'x')
    expect(r).toMatchObject({ ok: false, motivo: expect.stringMatching(/solo lectura/) })
    // JSON ilegible: todo en solo lectura, sin sobrescribir.
    en.almacen.texto = '{roto'
    expect(en.repo.estado().bloqueado).toMatch(/no es JSON válido/)
    expect(en.repo.registrarTasa('2026-05-25', '6', null).ok).toBe(false)
    expect(en.almacen.texto).toBe('{roto')
  })

  it('U33 · aislamiento documental/demo: reglas, tasas, historial y comparaciones no se cruzan', () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    const p = evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-02')!
    // La regla DEMO no se ejecuta en un contexto de operación del prototipo ni de otro crédito.
    expect(calcularIntereses({ ...p.contexto!, naturaleza: 'operacion' }).estado).toBe('bloqueado')
    expect(calcularIntereses({ ...p.contexto!, creditoId: 'DEMO-CRED-777' }).estado).toBe('bloqueado')
    // El historial técnico (documental/operación) rechaza versiones de simulación y viceversa.
    const snap = construirSnapshot(entradaSnapshot(p, calcularPeriodo(p)!)!)
    const documental = crearRepositorioHistorial(memoria())
    expect(documental.guardarVersion(snap)).toMatchObject({ estado: 'rechazada' })
    expect(documental.registrarObservacion({ casoId: casoIdDe(p.contexto!), versionId: null, tipo: 'observacion-general', descripcion: 'cruce' }).estado).toBe('rechazada')
    // Una solicitud de otro crédito DEMO no es comparable.
    const ajena = { id: 'interesesBanco', etiqueta: 'x', valor: '1.00', unidad: 'MXN', concepto: 'intereses-ordinarios', fuente: 'Solicitud bancaria simulada', referencia: null, estadoFuente: 'simulacion', contexto: { naturaleza: 'simulacion', creditoId: 'DEMO-CRED-777', identidadDocumentalId: null, disposicion: 'D1', periodoOperativo: '2026-02' } } as const
    const otra = entradaSnapshot({ ...p, bancoIntereses: ajena }, calcularPeriodo(p)!)!
    expect(construirSnapshot(otra).comparacion.motivo).toBe('credito')
    expect(snap.limitaciones[0]).toBe('SIMULACIÓN — DATOS HIPOTÉTICOS — NO OFICIAL.')
  })

  it('U34 · exportación Excel consistente con el modelo (sin recalcular)', async () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    operarMes(en, '2026-02', { intereses: '80083.33', capital: '1000000.00' })
    operarMes(en, '2026-03', { intereses: '64594.00', capital: '1000000.00' })
    operarMes(en, '2026-04', { intereses: '63292.00', capital: '1000000.00' })
    const m = construirReporteDemo(en.repo.estado(), en.hist, ID_ESCENARIO_001, '2026-02', '2026-04')!
    const wb = await construirLibroSimulacion(m, '4 de noviembre de 2026')
    const r = wb.getWorksheet('Resumen')!
    const texto = JSON.stringify(r.getSheetValues())
    expect(texto).toContain('SIMULACIÓN — DATOS HIPOTÉTICOS — NO OFICIAL')
    expect(texto).toContain('207969.44')
    expect(texto).toContain('207969.33')
    expect(texto).toContain('0.11')
    expect(texto).toContain('9000000')
    expect(wb.getWorksheet('Consolidado de periodos')!.rowCount).toBeGreaterThanOrEqual(4)
  })

  it('CA07-34/35 · dos disposiciones y un segundo crédito: saldos, calendarios y versiones independientes', () => {
    const en = entorno()
    cargarEscenario(en.repo, '001')
    expect(cargarEscenario(en.repo, '002').ok).toBe(true)
    const d1 = operarMes(en, '2026-02', { intereses: '53388.89', capital: '666666.66' }, { credito: ID_ESCENARIO_002, disp: 'D1' })
    const d2 = operarMes(en, '2026-03', { intereses: '28000.00', capital: '416666.66' }, { credito: ID_ESCENARIO_002, disp: 'D2' })
    // D1: 8,000,000 × 7.75 % × 31/360 = 53,388.89 · D2: 5,000,000 × 7.80 % × 28/360 (10 feb – 9 mar) = 30,333.33
    expect(d1.r).toMatchObject({ estado: 'calculado', valor: '53388.89' })
    expect(d2.r).toMatchObject({ estado: 'calculado', valor: '30333.33' })
    expect(d2.p.periodo).toMatchObject({ inicio: '2026-02-10', fin: '2026-03-09' })
    expect(d1.snap.simulacion!.capitalPrevisto).toBe('666666.66')
    expect(d2.snap.simulacion!.comparacionCapital.diferencia).toBe('0.00')
    // El crédito 001 no se ve afectado.
    expect(evaluarPeriodo(en.repo.estado(), ID_ESCENARIO_001, 'D1', '2026-02')!.aplicacion).toBeNull()
    const m = construirReporteDemo(en.repo.estado(), en.hist, ID_ESCENARIO_002, '2026-02', '2026-03')!
    expect(m.filas.map((f) => [f.disposicion, f.mes, f.interesesEstado])).toEqual([
      ['D1', '2026-02', '53388.89'],
      ['D1', '2026-03', null],
      ['D2', '2026-03', '30333.33'],
    ])
    expect(m.total.interesesEstado).toBe('83722.22')
    expect(m.cobertura.estado).toBe('parcial')
  })
})

describe('Relleno con datos demo', () => {
  it('alta y configuración rellenadas son válidas: escenario 001 exacto y derivación genérica', async () => {
    const { datosAltaDemo, configuracionDemoPara, tiieDemoPara } = await import('./escenario')
    const alta = datosAltaDemo('DEMO-CRED-004')
    const v = validarAlta(alta, new Set())
    expect('credito' in v).toBe(true)
    const credito = { ...(v as { credito: Omit<import('./tipos').CreditoDemo, 'creadoEn'> }).credito, creadoEn: '2026-11-05T10:00:00.000Z' }
    expect(configuracionDemoPara(credito)).toEqual(CONFIGURACION_001)
    expect(validarConfiguracion(credito, configuracionDemoPara(credito))).toEqual([])
    const otro = { ...credito, numeroDisposiciones: 2, montoContratado: '10000000.01', fechaVencimiento: '2026-08-31' }
    const cfg = configuracionDemoPara(otro)
    expect(cfg.disposiciones.map((d) => [d.fecha, d.monto, d.numeroPeriodos])).toEqual([
      ['2026-01-26', '5000000.00', 7],
      ['2026-02-10', '5000000.00', 7], // 10/02 → 25/02 … 25/08 ≤ 31/08
    ])
    expect(validarConfiguracion(otro, cfg)).toEqual([])
    expect(tiieDemoPara(['2026-02-25', '2026-03-25'])).toEqual({ fecha: '2026-02-25', valor: '6.80', delEscenario: true })
    expect(tiieDemoPara(['2026-09-25'])).toEqual({ fecha: '2026-09-25', valor: '7.00', delEscenario: false })
    expect(tiieDemoPara([])).toBeNull()
  })
})
