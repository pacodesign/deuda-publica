/**
 * Escenario de demostración para la bandeja municipal (C02). Se carga solo a petición.
 * Acreedores genéricos y montos redondos claramente ficticios: no son cifras de los municipios.
 * Se construye aplicando el propio flujo, así los historiales son coherentes.
 */
import { capturaVacia, claveCaptura, nuevaObligacion, type Captura, type Declaracion, type EstadoMunicipal, type Obligacion } from '.'
import { congelar, editar, enviar, observar, validar } from './flujo'

export const MESES_ESCENARIO = ['2026-07', '2026-08', '2026-09']
export const MARCA_DEMO = 'DEMO'

const fecha = (mes: string, dia: number, hora = 10) => `${mes}-${String(dia).padStart(2, '0')}T${String(hora).padStart(2, '0')}:00:00.000Z`

function oblig(id: string, acreedor: string, saldoInicial: number, amortizaciones: number, intereses: number, mes: string): Obligacion {
  return {
    ...nuevaObligacion(id),
    identificador: `${MARCA_DEMO}-${id}`,
    acreedor,
    saldoInicial,
    disposiciones: 0,
    amortizaciones,
    intereses,
    comisiones: 0,
    saldoFinal: saldoInicial - amortizaciones,
    fechaMovimiento: `${mes}-25`,
    evidencias: [`${MARCA_DEMO}_estado_cuenta_${mes}.pdf`],
  }
}

type Paso = 'borrador' | 'enviado' | 'observado' | 'corregido' | 'validado' | 'congelado'

function construir(municipio: string, mes: string, declaracion: Declaracion, obligaciones: Obligacion[], hasta: Paso): Captura {
  let c = editar(capturaVacia(municipio, mes), (x) => ({ ...x, confirmado: true, declaracion, obligaciones }), fecha(mes, 28, 9))
  if (hasta === 'borrador') return c
  const mesSig = `${mes.slice(0, 4)}-${String(Number(mes.slice(5)) + 1).padStart(2, '0')}`
  c = enviar(c, fecha(mesSig, 3))
  if (hasta === 'observado' || hasta === 'corregido') {
    const primera = c.obligaciones[0]
    c = observar(
      c,
      [{ id: `${municipio}-${mes}-obs1`, obligacionId: primera?.id ?? null, campo: primera ? 'evidencias' : null, texto: 'Adjunta el estado de cuenta firmado por el acreedor.' }],
      fecha(mesSig, 5),
    )
    if (hasta === 'observado') return c
    c = editar(c, (x) => ({ ...x, obligaciones: x.obligaciones.map((o, i) => (i === 0 ? { ...o, evidencias: [...o.evidencias, `${MARCA_DEMO}_estado_cuenta_firmado_${mes}.pdf`] } : o)) }), fecha(mesSig, 6, 9))
    return enviar(c, fecha(mesSig, 6))
  }
  if (hasta === 'enviado') return c
  c = validar(c, fecha(mesSig, 7))
  return hasta === 'congelado' ? congelar(c, fecha(mesSig, 8)) : c
}

/** Tres meses (3T 2026) con municipios en distintos estados. */
export function escenarioDemostracion(): EstadoMunicipal {
  const capturas: Record<string, Captura> = {}
  const poner = (c: Captura) => (capturas[claveCaptura(c.periodo, c.municipio)] = c)
  const [jul, ago, sep] = MESES_ESCENARIO
  const saldo = (inicio: number, amort: number, mesesPrevios: number) => inicio - amort * mesesPrevios

  // Campeche: Banco de prueba A, 10 M con amortización de 200 mil.
  ;[jul, ago, sep].forEach((m, i) =>
    poner(construir('Campeche', m, 'con-obligaciones', [oblig('cam-a', 'Banco de prueba A', saldo(10_000_000, 200_000, i), 200_000, 80_000, m)], i < 2 ? 'congelado' : 'validado')),
  )
  // Carmen: Banco de prueba B, 20 M; septiembre corregido tras observación.
  ;[jul, ago, sep].forEach((m, i) =>
    poner(construir('Carmen', m, 'con-obligaciones', [oblig('car-b', 'Banco de prueba B', saldo(20_000_000, 500_000, i), 500_000, 150_000, m)], ['congelado', 'validado', 'corregido'][i] as Paso)),
  )
  // Calkiní: sin deuda; septiembre enviado sin validar.
  ;[jul, ago, sep].forEach((m, i) => poner(construir('Calkiní', m, 'sin-deuda', [], i < 2 ? 'validado' : 'enviado')))
  // Champotón: sin movimientos, saldo de 3 M.
  ;[jul, ago, sep].forEach((m) =>
    poner(construir('Champotón', m, 'sin-movimientos', [{ ...oblig('cha-a', 'Banco de prueba A', 3_000_000, 0, 0, m), intereses: null, fechaMovimiento: '' }], 'validado')),
  )
  // Escárcega: julio validado, agosto observado, septiembre sin iniciar.
  poner(construir('Escárcega', jul, 'con-obligaciones', [oblig('esc-a', 'Banco de prueba A', 5_000_000, 100_000, 40_000, jul)], 'validado'))
  poner(construir('Escárcega', ago, 'con-obligaciones', [oblig('esc-a', 'Banco de prueba A', 4_900_000, 100_000, 39_000, ago)], 'observado'))
  // Hopelchén: septiembre en borrador.
  poner(construir('Hopelchén', sep, 'con-obligaciones', [oblig('hop-a', 'Banco de prueba B', 2_000_000, 50_000, 16_000, sep)], 'borrador'))

  return { periodos: [...MESES_ESCENARIO], capturas }
}
