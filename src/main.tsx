import { StrictMode, type AnchorHTMLAttributes } from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter, Link } from 'react-router-dom'
import '@ds/styles.css'
import { LinkProvider, SnackbarProvider, ThemeProvider } from '@ds/index'
import { TemaPapel } from '@/theme/TemaPapel'
import { usePeriodoEnEnlaces } from '@/context/AppStateContext'
import { conPeriodo } from '@/navegacion/enlaces'
import App from './App'
import { iniciarTemporales } from '@/data/simulacion/temporales'
import { MODO_PRUEBAS } from '@/pruebas/habilitado'
import './index.css'

/**
 * Conecta los enlaces del design system (Button href, NavigationList, migas…) con el router.
 * Todo enlace interno lleva el periodo compartido (?periodo=) para mantener el mismo corte.
 */
function RouterLink({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const periodo = usePeriodoEnEnlaces()
  return <Link to={conPeriodo(href, periodo)} {...rest} />
}

// Créditos DEMO temporales del asistente: limpia los de pestañas cerradas antes de pintar.
iniciarTemporales()

// Modo de pruebas: errores técnicos no controlados a la bitácora (solo en una pestaña en evaluación).
if (MODO_PRUEBAS) void import('@/pruebas/sesion').then((m) => m.iniciarSeguimientoErrores())

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <TemaPapel />
      <HashRouter>
        <LinkProvider component={RouterLink}>
          <SnackbarProvider>
            <App />
          </SnackbarProvider>
        </LinkProvider>
      </HashRouter>
    </ThemeProvider>
  </StrictMode>,
)
