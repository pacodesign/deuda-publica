import { NavLink } from 'react-router-dom'
import { IconHome, IconChart, IconInfo, IconAlert, IconPercent, IconTrend, IconLayers, IconCoins, IconClock, IconFileText, IconUpload, IconFolder } from '@/components/icons'

const NAV_ITEMS = [
  { to: '/', label: 'Inicio', icon: IconHome, end: true },
  { to: '/composicion', label: 'Composición', icon: IconChart },
  { to: '/deuda', label: 'Deuda', icon: IconLayers },
  { to: '/alertas', label: 'Sistema de Alertas', icon: IconAlert },
  { to: '/costo', label: 'Costo financiero', icon: IconPercent },
  { to: '/proyeccion', label: 'Proyección · simulación', icon: IconTrend },
  { to: '/pagos', label: 'Pagos', icon: IconCoins },
  { to: '/historico', label: 'Histórico', icon: IconClock },
  { to: '/reportes', label: 'Reportes', icon: IconFileText },
  { to: '/cargas', label: 'Cargas', icon: IconUpload },
  { to: '/municipal', label: 'Captura municipal', icon: IconFolder },
  { to: '/fichas', label: 'Fichas técnicas', icon: IconInfo },
]

export function Sidebar() {
  return (
    <aside data-no-imprimir className="hidden md:flex w-60 shrink-0 flex-col border-r border-outline-variant bg-tile">
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-outline-variant">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-on-primary font-mono text-sm font-semibold">
          DP
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold text-on-surface">Deuda Pública</div>
          <div className="text-[11px] text-on-surface-variant">Plataforma de consulta</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary-container text-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface',
              ].join(' ')
            }
          >
            <Icon className="shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-outline-variant text-[11px] leading-relaxed text-on-surface-variant">
        <span className="font-semibold uppercase tracking-wide text-on-surface-variant">Demostración</span>
        <br />
        Datos no oficiales, simulados para validar la experiencia.
      </div>
    </aside>
  )
}
