import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './app/AppShell'
import AppointmentsPage from './features/appointment/AppointmentsPage'
import CustomersPage from './features/customers/CustomersPage'
import DashboardPage from './features/dashboard/DashboardPage'
import HistoryPage from './features/history/HistoryPage'
import ReportsPage from './features/reports/ReportsPage'
import SettingsPage from './features/settings/SettingsPage'

// Root component: defines which page is shown for which URL.
// BrowserRouter makes the router work with normal URLs (/customers, ...)
// and with the browser's Back/Forward buttons.
function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Layout route: it has no path of its own. AppShell (top bar +
            bottom bar) wraps every child route below, and the matching
            page is drawn inside its <Outlet />. */}
        <Route element={<AppShell />}>
          {/* "index" is the page shown at "/". */}
          <Route index element={<DashboardPage />} />

          {/* These paths must match the ones in app/navItems.ts
              (here they are written without the leading "/"). */}
          <Route path="appointments" element={<AppointmentsPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />

          {/* Unknown URL: go back to the Dashboard. `replace` swaps the bad
              URL in the history instead of adding a new entry, so the Back
              button does not bounce the user back to the broken address. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App