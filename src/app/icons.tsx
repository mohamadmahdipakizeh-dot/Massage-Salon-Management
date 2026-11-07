import type { ReactNode } from 'react'

// Props shared by all icon components.
export interface IconProps {
  // Optional CSS class so the parent can control size/color.
  className?: string
}

interface IconBaseProps extends IconProps {
  children: ReactNode
}

// Shared <svg> wrapper used by every icon below.
// - stroke="currentColor": the icon takes the text color of its parent,
//   so active/inactive colors are controlled from CSS.
// - aria-hidden: icons are decorative; the text label next to them is what
//   screen readers read.
function IconBase({ className, children }: IconBaseProps) {
  return (
    <svg
      className={className}
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

// Four squares (dashboard / overview).
export function DashboardIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </IconBase>
  )
}

// Calendar (appointments).
export function AppointmentsIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </IconBase>
  )
}

// Single person (customers).
export function CustomersIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </IconBase>
  )
}

// Clock (history).
export function HistoryIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </IconBase>
  )
}

// Bar chart (reports).
export function ReportsIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M5 20v-8M12 20V5M19 20v-5" />
    </IconBase>
  )
}

// Sliders (settings). Used in the top bar, not in the bottom navigation.
export function SettingsIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </IconBase>
  )
}

// ===== Icons added for the Customers page (Phase 8.8) =====

// Magnifying glass (search field).
export function SearchIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </IconBase>
  )
}

// Plus sign (add buttons).
export function PlusIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M12 5v14M5 12h14" />
    </IconBase>
  )
}

// Cross (close dialog).
export function CloseIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </IconBase>
  )
}

// Person with a plus (empty state, "add first customer").
export function UserPlusIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <circle cx="10" cy="8" r="4" />
      <path d="M2.5 21c0-4 3.4-6.5 7.5-6.5 1.2 0 2.3.2 3.3.6" />
      <path d="M19 14v6M16 17h6" />
    </IconBase>
  )
}

// Arrow pointing left. In a right-to-left layout "forward" is the left side,
// so this arrow is used on "view details" actions.
export function ArrowLeftIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </IconBase>
  )
}

// Two people (total customers stat card).
export function UsersIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M17.5 14.2c2.4.3 4 2.1 4 5.3" />
    </IconBase>
  )
}

// Warning triangle (errors, duplicate warning, blocked delete).
export function AlertIcon({ className }: IconProps) {
  return (
    <IconBase className={className}>
      <path d="M10.3 4.2L2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v5M12 17.5v.01" />
    </IconBase>
  )
}