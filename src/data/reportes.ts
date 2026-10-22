import type { ReporteDef } from '@/types'

export const REPORTES: ReporteDef[] = [
  {
    id: 'ejecutivo',
    nombre: 'Reporte ejecutivo',
    formato: 'Ejecutivo',
    periodicidad: 'A demanda',
    descripcion:
      'Arma un reporte con las gráficas y tablas que elijas (composición, comparativos, resumen del periodo) y descárgalo en PDF o Excel.',
  },
  {
    id: 'formato-02',
    nombre: 'Estado de la deuda pública',
    formato: 'Formato 02',
    periodicidad: 'Trimestral',
    descripcion:
      'Por crédito y clasificación: saldo al 31 de diciembre anterior, endeudamiento, desendeudamiento e intereses acumulados, y saldo al corte. Incluye apartado municipal.',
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
