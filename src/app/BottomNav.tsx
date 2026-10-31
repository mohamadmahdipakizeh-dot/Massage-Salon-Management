import { NavLink } from 'react-router-dom'
import { bottomNavItems } from './navItems'
import '../styles/BottomNav.css'

// Bottom navigation bar with the five main sections (see navItems.ts).
// It is rendered once by AppShell, so it stays visible on every page.
function BottomNav() {
  return (
    // aria-label tells screen readers this is the main navigation landmark.
    <nav className="bottom-nav" aria-label="ناوبری اصلی">
      <ul className="bottom-nav__list">
        {bottomNavItems.map((item) => {
          // A component stored in a variable must start with a capital letter
          // to be used as a JSX tag.
          const Icon = item.icon

          return (
            <li key={item.path} className="bottom-nav__item">
              {/* NavLink is a router link that knows whether its path is the
                  current page. It also adds aria-current="page" automatically
                  to the active link, which helps screen readers.
                  `end` is needed only for "/": without it, "/" would count as
                  active on every page because every path starts with "/". */}
              <NavLink
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  isActive
                    ? 'bottom-nav__link bottom-nav__link--active'
                    : 'bottom-nav__link'
                }
              >
                <Icon className="bottom-nav__icon" />
                <span className="bottom-nav__label">{item.label}</span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export default BottomNav