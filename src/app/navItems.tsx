import type { ComponentType } from 'react'
import {
  AppointmentsIcon,
  CustomersIcon,
  DashboardIcon,
  HistoryIcon,
  ReportsIcon,
  SettingsIcon,
} from './icons'
import type { IconProps } from './icons'

// Describes one top-level section of the app.
export interface NavItem {
  // URL path of the section. Must match the <Route> path defined in App.tsx.
  path: string
  // Persian label shown to the user.
  label: string
  // Icon component drawn above/next to the label.
  icon: ComponentType<IconProps>
}

// The five sections shown as tabs in the bottom navigation.
// Order matters: because the layout is RTL, the first item (Dashboard)
// appears on the right side of the bar.
export const bottomNavItems: NavItem[] = [
  { path: '/', label: 'داشبورد', icon: DashboardIcon },
  { path: '/appointments', label: 'نوبت‌ها', icon: AppointmentsIcon },
  { path: '/customers', label: 'مشتریان', icon: CustomersIcon },
  { path: '/history', label: 'تاریخچه', icon: HistoryIcon },
  { path: '/reports', label: 'گزارش‌ها', icon: ReportsIcon },
]

// Settings is not a bottom tab: it is opened from an icon in the top bar.
export const settingsNavItem: NavItem = {
  path: '/settings',
  label: 'تنظیمات',
  icon: SettingsIcon,
}

// All six sections together, used to look up a page title from the URL.
const allNavItems: NavItem[] = [...bottomNavItems, settingsNavItem]

// Returns the Persian title of the section that matches the current URL path.
// The top bar uses this to show the page title.
// Falls back to "MSM" if the path is unknown.
export function getSectionTitle(pathname: string): string {
  // Remove a trailing slash ("/customers/" -> "/customers"), but keep "/" as is.
  const normalizedPath =
    pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname

  const matchedItem = allNavItems.find((item) => item.path === normalizedPath)
  return matchedItem ? matchedItem.label : 'MSM'
}