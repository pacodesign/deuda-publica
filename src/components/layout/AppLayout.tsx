import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'

export function AppLayout() {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-surface-container-low print:block print:h-auto print:overflow-visible print:bg-tile">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col print:block">
        <Header />
        <main className="flex-1 overflow-y-auto print:overflow-visible">
          <div className="mx-auto max-w-[1400px] px-6 py-6 print:max-w-none print:p-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
