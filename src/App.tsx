import { Routes, Route } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { AppStateProvider } from '@/context/AppStateContext'
import Inicio from '@/pages/Inicio'
import Composicion from '@/pages/Composicion'
import FichasTecnicas from '@/pages/FichasTecnicas'
import SistemaAlertas from '@/pages/SistemaAlertas'
import CostoFinanciero from '@/pages/CostoFinanciero'
import Proyeccion from '@/pages/Proyeccion'
import CapturaMunicipal from '@/pages/municipal/CapturaMunicipal'
import ExploradorDeuda from '@/pages/deuda/ExploradorDeuda'
import DetalleCredito from '@/pages/deuda/DetalleCredito'
import DetalleDisposicion from '@/pages/deuda/DetalleDisposicion'
import ConsultaPersonalizada from '@/pages/ConsultaPersonalizada'
import Historico from '@/pages/Historico'
import CatalogoReportes from '@/pages/reportes/CatalogoReportes'
import DetalleReporte from '@/pages/reportes/DetalleReporte'
import ReporteEjecutivo from '@/pages/reportes/ReporteEjecutivo'
import VistaSeccion from '@/pages/reportes/VistaSeccion'
import Cargas from '@/pages/Cargas'

export default function App() {
  return (
    <AppStateProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Inicio />} />
          <Route path="/composicion" element={<Composicion />} />
          <Route path="/deuda" element={<ExploradorDeuda />} />
          <Route path="/deuda/:creditoId" element={<DetalleCredito />} />
          <Route path="/deuda/:creditoId/:disposicionId" element={<DetalleDisposicion />} />
          <Route path="/pagos" element={<ConsultaPersonalizada />} />
          <Route path="/historico" element={<Historico />} />
          <Route path="/reportes" element={<CatalogoReportes />} />
          <Route path="/reportes/ejecutivo" element={<ReporteEjecutivo />} />
          <Route path="/reportes/seccion/:id" element={<VistaSeccion />} />
          <Route path="/reportes/:reporteId" element={<DetalleReporte />} />
          <Route path="/cargas" element={<Cargas />} />
          <Route path="/fichas" element={<FichasTecnicas />} />
          <Route path="/alertas" element={<SistemaAlertas />} />
          <Route path="/costo" element={<CostoFinanciero />} />
          <Route path="/proyeccion" element={<Proyeccion />} />
          <Route path="/municipal" element={<CapturaMunicipal />} />
        </Route>
      </Routes>
    </AppStateProvider>
  )
}
