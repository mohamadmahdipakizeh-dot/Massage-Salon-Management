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