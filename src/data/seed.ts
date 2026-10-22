/**
 * Definiciones editables de créditos y disposiciones.
 * Este archivo es la única fuente que hay que tocar para cambiar los datos mock:
 * el resto (pagos, saldos, cortes, agregados) se calcula a partir de aquí
 * en generate.ts, así que los números permanecen consistentes entre pantallas.
 */
import type { CategoriaAcreedor } from '@/types'

export interface DisposicionSeed {
  numero: string
  fechaDisposicion: string
  monto: number
}

export interface CreditoSeed {
  id: string
  nombre: string
  acreedor: string
  categoria: CategoriaAcreedor
  tipoFinanciamiento: string
  srpu: string
  fechaContratacion: string
  fechaVencimiento: string
  tasaReferenciaNombre: string
  sobretasa: number
  /** Cambios posteriores de sobretasa. Los de este prototipo son ilustrativos (DEMO). */
  cambiosSobretasa?: { desde: string; sobretasa: number; nota: string }[]
  disposiciones: DisposicionSeed[]
  esCuponCero?: boolean
}

// Horizonte de datos del prototipo.
export const HORIZONTE_INICIO = '2024-01-01'
export const HORIZONTE_FIN = '2026-08-31'
export const CORTE_ACTUAL = '2026-08'

// Fecha simbólica de inicio de la administración vigente, usada en la
// consulta "cuánto se ha pagado durante la administración".
export const INICIO_ADMINISTRACION = '2024-10-01'

export const CREDITOS_SEED: CreditoSeed[] = [
  // ---- Banca comercial ----
  {
    id: 'bbva-806',
    nombre: 'BBVA 806',
    acreedor: 'BBVA',
    categoria: 'Banca comercial',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-BBVA-806',
    fechaContratacion: '2019-03-15',
    fechaVencimiento: '2029-03-15',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.45,
    disposiciones: [
      { numero: 'Primera', fechaDisposicion: '2019-03-20', monto: 400_000_000 },
      { numero: 'Segunda', fechaDisposicion: '2020-06-10', monto: 250_000_000 },
      { numero: 'Tercera', fechaDisposicion: '2021-01-15', monto: 156_000_000 },
    ],
  },
  {
    id: 'bx-537',
    nombre: 'Banamex BX 537',
    acreedor: 'Banamex',
    categoria: 'Banca comercial',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-BX-537',
    fechaContratacion: '2018-11-01',
    fechaVencimiento: '2028-11-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.55,
    cambiosSobretasa: [
      { desde: '2025-07-01', sobretasa: 0.7, nota: 'Ajuste por cambio de calificación crediticia' },
    ],
    disposiciones: [
      { numero: 'Primera', fechaDisposicion: '2018-11-10', monto: 320_000_000 },
      { numero: 'Segunda', fechaDisposicion: '2019-05-05', monto: 217_000_000 },
    ],
  },
  {
    id: 'bx-254',
    nombre: 'Banamex BX 254',
    acreedor: 'Banamex',
    categoria: 'Banca comercial',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-BX-254',
    fechaContratacion: '2020-05-01',
    fechaVencimiento: '2027-05-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.6,
    disposiciones: [
      { numero: 'Primera', fechaDisposicion: '2020-05-12', monto: 160_000_000 },
      { numero: 'Segunda', fechaDisposicion: '2021-02-20', monto: 94_000_000 },
    ],
  },
  {
    id: 'bx-120',
    nombre: 'Banamex BX 120',
    acreedor: 'Banamex',
    categoria: 'Banca comercial',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-BX-120',
    fechaContratacion: '2021-09-01',
    fechaVencimiento: '2026-09-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.5,
    disposiciones: [{ numero: 'Única', fechaDisposicion: '2021-09-08', monto: 120_000_000 }],
  },
  {
    id: 'santander-800',
    nombre: 'Santander 800',
    acreedor: 'Santander',
    categoria: 'Banca comercial',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-SAN-800',
    fechaContratacion: '2017-02-01',
    fechaVencimiento: '2032-02-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.4,
    cambiosSobretasa: [{ desde: '2024-11-01', sobretasa: 0.32, nota: 'Convenio modificatorio' }],
    disposiciones: [
      { numero: 'Primera', fechaDisposicion: '2017-02-15', monto: 500_000_000 },
      { numero: 'Segunda', fechaDisposicion: '2018-03-01', monto: 300_000_000 },
    ],
  },

  // ---- Banca de desarrollo ----
  {
    id: 'banobras-cero',
    nombre: 'Banobras — Bono cupón cero',
    acreedor: 'Banobras',
    categoria: 'Banca de desarrollo',
    tipoFinanciamiento: 'Bono cupón cero',
    srpu: 'SRPU-BANOBRAS-CC01',
    fechaContratacion: '2019-01-01',
    fechaVencimiento: '2029-01-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0,
    esCuponCero: true,
    disposiciones: [{ numero: 'Única', fechaDisposicion: '2019-01-10', monto: 350_000_000 }],
  },
  {
    id: 'fonrec-1',
    nombre: 'FONREC 2018',
    acreedor: 'FONREC',
    categoria: 'Banca de desarrollo',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-FONREC-01',
    fechaContratacion: '2018-04-01',
    fechaVencimiento: '2028-04-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.3,
    disposiciones: [{ numero: 'Única', fechaDisposicion: '2018-04-12', monto: 180_000_000 }],
  },
  {
    id: 'fonrec-2',
    nombre: 'FONREC 2022',
    acreedor: 'FONREC',
    categoria: 'Banca de desarrollo',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-FONREC-02',
    fechaContratacion: '2022-01-01',
    fechaVencimiento: '2027-01-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.35,
    disposiciones: [{ numero: 'Única', fechaDisposicion: '2022-01-18', monto: 95_000_000 }],
  },
  {
    id: 'profise-1',
    nombre: 'PROFISE 2019',
    acreedor: 'PROFISE',
    categoria: 'Banca de desarrollo',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-PROFISE-01',
    fechaContratacion: '2019-08-01',
    fechaVencimiento: '2029-08-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.38,
    disposiciones: [
      { numero: 'Primera', fechaDisposicion: '2019-08-09', monto: 140_000_000 },
      { numero: 'Segunda', fechaDisposicion: '2020-11-02', monto: 70_000_000 },
    ],
  },
  {
    id: 'profise-2',
    nombre: 'PROFISE 2021',
    acreedor: 'PROFISE',
    categoria: 'Banca de desarrollo',
    tipoFinanciamiento: 'Crédito simple',
    srpu: 'SRPU-PROFISE-02',
    fechaContratacion: '2021-03-01',
    fechaVencimiento: '2026-03-01',
    tasaReferenciaNombre: 'TIIE 28',
    sobretasa: 0.42,
    disposiciones: [{ numero: 'Única', fechaDisposicion: '2021-03-10', monto: 130_000_000 }],
  },
]

// Tabla mensual de TIIE 28 mock (%), enero 2024 - agosto 2026.
// Tendencia descendente suave para que las gráficas de tasa integrada
// muestren variación real sin necesidad de un cálculo financiero verdadero.
export const TIIE_MENSUAL: Record<string, number> = {
  '2024-01': 11.5, '2024-02': 11.5, '2024-03': 11.5, '2024-04': 11.5,
  '2024-05': 11.25, '2024-06': 11.25, '2024-07': 11.0, '2024-08': 10.75,
  '2024-09': 10.75, '2024-10': 10.5, '2024-11': 10.25, '2024-12': 10.0,
  '2025-01': 10.0, '2025-02': 9.75, '2025-03': 9.5, '2025-04': 9.5,
  '2025-05': 9.25, '2025-06': 9.0, '2025-07': 9.0, '2025-08': 8.75,
  '2025-09': 8.75, '2025-10': 8.5, '2025-11': 8.5, '2025-12': 8.25,
  '2026-01': 8.25, '2026-02': 8.0, '2026-03': 8.0, '2026-04': 7.75,
  '2026-05': 7.75, '2026-06': 7.5, '2026-07': 7.5, '2026-08': 7.25,
}
