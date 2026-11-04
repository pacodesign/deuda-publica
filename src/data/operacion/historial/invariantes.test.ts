/** IT05 · P2 heredado: invariantes semánticas por tipo de evento (sin migración ni sobrescritura). */
import { describe, expect, it } from 'vitest'
import { CASOS_DOCUMENTALES } from '../calculo/documental'
import { contextoDocumental } from '../calculo/contexto'
import { calcularIntereses } from '../calculo/motor'
import { construirSnapshot } from '../calculo/snapshot'
import { crearRepositorioHistorial } from './repositorio'

const caso = CASOS_DOCUMENTALES[0]
function base() {
  let dato: string | null = null
  const a = { leer: () => dato, escribir: (s: string) => (dato = s) }
  const r = crearRepositorioHistorial(a)
  const ctx = contextoDocumental(caso, 'bx-120')
  const snap = (v: string) => construirSnapshot({ contexto: ctx, resultado: calcularIntereses(ctx), bancoIntereses: { ...caso.banco.intereses, valor: v, contexto: { ...caso.contexto } }, bancoCapital: null })
  const v1 = r.guardarVersion(snap('482093.96'))
  r.guardarVersion(snap('482094.00'), { motivo: 'Corrección.' })
  if (v1.estado !== 'creada') throw new Error()
  r.registrarObservacion({ casoId: v1.version.casoId, versionId: v1.version.id, tipo: 'observacion-general', descripcion: 'Observación.' })
  r.registrarEvidencia({ casoId: v1.version.casoId, versionId: v1.version.id, evidencia: { tipo: 'referencia-documental', descripcion: 'Oficio de junio', nombre: null, tipoArchivo: null, tamanoKb: null, estado: 'referencia' } })
  const leer = () => JSON.parse(dato!)
  const poner = (d: unknown) => (dato = JSON.stringify(d))
  return { a, leer, poner, casoId: v1.version.casoId }
}
// e1 versión guardada · e2 nueva versión · e3 observación · e4 evidencia

describe('invariantes por tipo de evento', () => {
  it('los eventos generados por la aplicación cumplen las invariantes', () => {
    const { a } = base()
    expect(crearRepositorioHistorial(a).estado().problemas).toEqual([])
  })

  it.each([
    ['observación con versión anterior', 2, (e: Record<string, unknown>) => (e.versionAnteriorId = 'x#v1'), /no puede indicar versión anterior/],
    ['evidencia con referencia en texto', 3, (e: Record<string, unknown>) => (e.referenciaEvidencia = 'texto'), /no lleva referencia de evidencia/],
    ['versión guardada con tipo de observación', 0, (e: Record<string, unknown>) => (e.tipoObservacion = 'observacion-general'), /tipo de observación/],
    ['versión guardada con referencia de evidencia', 0, (e: Record<string, unknown>) => (e.referenciaEvidencia = 'texto'), /no lleva referencia/],
    ['nueva versión sin versión anterior', 1, (e: Record<string, unknown>) => (e.versionAnteriorId = null), /debe indicar versión anterior/],
    ['observación sin versión', 2, (e: Record<string, unknown>) => (e.versionId = null), /debe ligarse a una versión/],
  ])('%s: rechazado, conservado y sin excepción', (_, i, mutar, detalle) => {
    const { a, leer, poner } = base()
    const d = leer()
    mutar(d.eventos[i])
    poner(d)
    const r = crearRepositorioHistorial(a)
    expect(() => r.estado()).not.toThrow()
    expect(r.estado().problemas[0]).toMatchObject({ registro: 'evento', detalle: expect.stringMatching(detalle) })
    expect(JSON.stringify(leer().eventos[i])).toBe(JSON.stringify(d.eventos[i]))
  })

  it('seguimiento sin cálculo ligado a una versión: rechazado', () => {
    const { a, leer, poner, casoId } = base()
    const d = leer()
    d.eventos.push({ ...d.eventos[2], id: `${casoId}#e9`, tipo: 'seguimiento-sin-calculo' })
    poner(d)
    expect(crearRepositorioHistorial(a).estado().problemas[0].detalle).toMatch(/no puede ligarse a una versión/)
  })

  it('eventos válidos de esquema 1 siguen siendo legibles', () => {
    const { a, leer, poner } = base()
    const d = leer()
    const { evidencia: _e, ...legado } = d.eventos[2]
    d.eventos[2] = { ...legado, schemaVersion: 1 }
    poner(d)
    expect(crearRepositorioHistorial(a).estado().problemas).toEqual([])
  })
})
