import type { ReporteDef } from '@/types'

export const REPORTES: ReporteDef[] = [
  {
    id: 'formato-02',
    nombre: 'Disciplina Financiera',
    formato: 'Formato 02',
    periodicidad: 'Trimestral',
    descripcion:
      'Resumen del saldo de la deuda pública y del servicio de la deuda (capital e intereses) del trimestre, para la Ley de Disciplina Financiera.',
  },
  {
    id: 'formato-01',
    nombre: 'Registro de deuda',
    formato: 'Formato 01',
    periodicidad: 'Mensual',
    descripcion:
      'Inventario de créditos vigentes con monto contratado, saldo y movimientos del periodo, por acreedor.',
  },
]

export const FIRMANTES_PREDETERMINADOS = [
  'Titular de la Unidad de Deuda Pública',
  'Director(a) de Administración de la Deuda',
  'Secretario(a) de Finanzas',
]
