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
    <aside data-no-imprimir className="hidden md:flex w-60 shrink-0 flex-col border-r border-ink-200 bg-white">
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-ink-100">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-800 text-white font-mono text-sm font-semibold">
          DP
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold text-ink-900">Deuda Pública</div>
          <div className="text-[11px] text-ink-500">Plataforma de consulta</div>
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
                  ? 'bg-brand-50 text-brand-800'
                  : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
              ].join(' ')
            }
          >
            <Icon className="shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-ink-100 text-[11px] leading-relaxed text-ink-400">
        <span className="font-semibold uppercase tracking-wide text-ink-500">Demostración</span>
        <br />
        Datos no oficiales, simulados para validar la experiencia.
      </div>
    </aside>
  )
}
