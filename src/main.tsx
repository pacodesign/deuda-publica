import { StrictMode, type AnchorHTMLAttributes } from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter, Link } from 'react-router-dom'
import '@ds/styles.css'
import { LinkProvider, SnackbarProvider, ThemeProvider } from '@ds/index'
import { TemaPapel } from '@/theme/TemaPapel'
import App from './App'
import './index.css'

/** Conecta los enlaces del design system (Button href, NavigationList…) con el router. */
function RouterLink({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <Link to={href} {...rest} />
}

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
