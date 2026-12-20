import { NavLink, Outlet, useLocation } from 'react-router-dom'
import BottomNav from './BottomNav'
import ReminderBanner from '../features/reminders/ReminderBanner'
import { useReminderWatcher } from '../features/reminders/useReminderWatcher'
import { getSectionTitle, settingsNavItem } from './navItems'
import '../styles/AppShell.css'

// Common frame of every page: top bar, page content, bottom navigation.
// App.tsx uses it as a "layout route": the router renders the current page
// where <Outlet /> is placed, while the top bar and bottom bar stay in place.
function AppShell() {
  // useLocation gives the current URL; the component re-renders when it changes.
  const { pathname } = useLocation()
  const title = getSectionTitle(pathname)

  // Checks for due appointment reminders while the app is open (Phase 8.15).
  // It lives here, in the frame of every page, so it keeps running when the
  // user moves between screens.
  const { items: reminderItems, dismiss: dismissReminder } = useReminderWatcher()

  // Capitalized variable so it can be used as a JSX tag.
  const SettingsIcon = settingsNavItem.icon

  return (
    <div className="app-shell">
      <header className="app-shell__header">
        {/* The only <h1> of the page: it names the current section. */}
        <h1 className="app-shell__title">{title}</h1>

        {/* Settings is not a bottom tab; it is opened from this top-bar icon.
            The icon has no visible text, so aria-label names the link for
            screen readers. NavLink adds aria-current="page" when active. */}
        <NavLink
          to={settingsNavItem.path}
          aria-label={settingsNavItem.label}
          className={({ isActive }) =>
            isActive
              ? 'app-shell__settings-link app-shell__settings-link--active'
              : 'app-shell__settings-link'
          }
        >
          <SettingsIcon />
        </NavLink>
      </header>

      {/* The current page is rendered here by the router. */}
      <main className="app-shell__content">
        {/* Due reminders, at the top of every page. */}
        <ReminderBanner items={reminderItems} onDismiss={dismissReminder} />
        <Outlet />
      </main>

      <BottomNav />
    </div>
  )
}

export default AppShell