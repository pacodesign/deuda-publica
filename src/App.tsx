import { Navigate, Routes, Route, useLocation } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { AppStateProvider } from '@/context/AppStateContext'
import Inicio from '@/pages/Inicio'
import Composicion from '@/pages/Composicion'
import FichasTecnicas from '@/pages/FichasTecnicas'
import InteligenciaFinanciera from '@/pages/InteligenciaFinanciera'
import { seccionDeRutaAnterior } from '@/navegacion/mapa'
import CapturaMunicipal from '@/pages/municipal/CapturaMunicipal'
import ExploradorDeuda from '@/pages/deuda/ExploradorDeuda'
import DetalleCredito from '@/pages/deuda/DetalleCredito'
import DetalleDisposicion from '@/pages/deuda/DetalleDisposicion'
import OperacionMensual from '@/pages/deuda/OperacionMensual'
import ConsultaPersonalizada from '@/pages/ConsultaPersonalizada'
import Historico from '@/pages/Historico'
import CatalogoReportes from '@/pages/reportes/CatalogoReportes'
import DetalleReporte from '@/pages/reportes/DetalleReporte'
import ReporteEjecutivo from '@/pages/reportes/ReporteEjecutivo'
import VistaSeccion from '@/pages/reportes/VistaSeccion'
import ReporteOperacionMensual from '@/pages/reportes/ReporteOperacionMensual'
import Cargas from '@/pages/Cargas'
import NuevoCreditoDemo from '@/pages/simulacion/NuevoCreditoDemo'
import ExpedienteDemo from '@/pages/simulacion/ExpedienteDemo'
import OperacionDemo from '@/pages/simulacion/OperacionDemo'
import ReporteDemo from '@/pages/simulacion/ReporteDemo'

export default function App() {
  return (
    <AppStateProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Inicio />} />
          <Route path="/composicion" element={<Composicion />} />
          <Route path="/deuda" element={<ExploradorDeuda />} />
          <Route path="/deuda/demo/nuevo" element={<NuevoCreditoDemo />} />
          <Route path="/deuda/demo/:demoId" element={<ExpedienteDemo />} />
          <Route path="/deuda/demo/:demoId/operacion-mensual" element={<OperacionDemo />} />
          <Route path="/deuda/demo/:demoId/reporte" element={<ReporteDemo />} />
          <Route path="/deuda/:creditoId" element={<DetalleCredito />} />
          <Route path="/deuda/:creditoId/operacion-mensual" element={<OperacionMensual />} />
          <Route path="/deuda/:creditoId/:disposicionId" element={<DetalleDisposicion />} />
          <Route path="/pagos" element={<ConsultaPersonalizada />} />
          <Route path="/historico" element={<Historico />} />
          <Route path="/reportes" element={<CatalogoReportes />} />
          <Route path="/reportes/ejecutivo" element={<ReporteEjecutivo />} />
          <Route path="/reportes/operacion-mensual" element={<ReporteOperacionMensual />} />
          <Route path="/reportes/seccion/:id" element={<VistaSeccion />} />
          <Route path="/reportes/:reporteId" element={<DetalleReporte />} />
          <Route path="/cargas" element={<Cargas />} />
          <Route path="/fichas" element={<FichasTecnicas />} />
          <Route path="/inteligencia" element={<InteligenciaFinanciera />} />
          {/* Rutas anteriores: redirigen a su sección de la página única (conservan periodo y enlaces). */}
          <Route path="/alertas" element={<ARutaInteligencia />} />
          <Route path="/costo" element={<ARutaInteligencia />} />
          <Route path="/proyeccion" element={<ARutaInteligencia />} />
          <Route path="/municipal" element={<CapturaMunicipal />} />
        </Route>
      </Routes>
    </AppStateProvider>
  )
}

/** Redirige /alertas, /alertas?vista=comparativo, /costo y /proyeccion a /inteligencia?seccion=…, con los demás parámetros. */
function ARutaInteligencia() {
  const { pathname, search } = useLocation()
  const params = new URLSearchParams(search)
  params.delete('vista')
  params.set('seccion', seccionDeRutaAnterior(pathname, search) ?? 'alertas')
  return <Navigate to={`/inteligencia?${params.toString()}`} replace />
}
