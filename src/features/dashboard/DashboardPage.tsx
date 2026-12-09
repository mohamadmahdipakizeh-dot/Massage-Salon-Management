import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertIcon } from '../../app/icons'
import { formatToman } from '../../lib/appointments/appointmentMoney'
import NewAppointmentDialog from '../appointment/NewAppointmentDialog'
import { CUSTOMERS_PATH } from './dashboardLinks'
import {
  CUSTOMERS_LINK,
  formatCount,
  getDashboardSubtitle,
  LOADING_MESSAGE,
  LOAD_ERROR_MESSAGE,
  NEW_APPOINTMENT_BUTTON,
  RETRY_BUTTON,
  STAT_REMAINING_HINT,
  STAT_REMAINING_LABEL,
  STAT_REVENUE_HINT,
  STAT_REVENUE_LABEL,
  STAT_TODAY_HINT,
  STAT_TODAY_LABEL,
  STAT_UNPAID_HINT,
  STAT_UNPAID_LABEL,
} from './dashboardMessages'
import NextAppointmentCard from './NextAppointmentCard'
import StatCard from './StatCard'
import TodayList from './TodayList'
import { useDashboardPage } from './useDashboardPage'
import './DashboardPage.css'

// The Dashboard (Phase 8.12): today's date, the next appointment, four numbers
// about today, the list of today's appointments and two shortcuts.
// It has no <h1>: the top bar (AppShell) already shows the page title.
//
// The root also has the class "appointments-page". That class defines the
// status colors and the general spacing, so the Dashboard looks like the other
// screens, and the message, error and empty-state classes below come from it.
function DashboardPage() {
  const { status, data, reload, retry } = useDashboardPage()
  // True while the "new appointment" dialog is open.
  const [isNewAppointmentOpen, setIsNewAppointmentOpen] = useState(false)

  return (
    <section className="appointments-page dashboard-page">
      {data !== null && (
        <p className="appointments-page__subtitle">{getDashboardSubtitle(data.today)}</p>
      )}

      {status === 'loading' && (
        <p className="appointments-page__message" role="status">
          {LOADING_MESSAGE}
        </p>
      )}

      {status === 'error' && (
        <div className="appointments-error" role="alert">
          <AlertIcon />
          <p className="appointments-error__text">{LOAD_ERROR_MESSAGE}</p>
          <button type="button" className="button button--secondary" onClick={retry}>
            {RETRY_BUTTON}
          </button>
        </div>
      )}

      {status === 'ready' && data !== null && (
        <>
          <NextAppointmentCard item={data.nextItem} />

          <div className="dashboard-stats">
            <StatCard
              label={STAT_TODAY_LABEL}
              value={formatCount(data.todayCount)}
              hint={STAT_TODAY_HINT}
            />
            <StatCard
              label={STAT_REMAINING_LABEL}
              value={formatCount(data.remainingCount)}
              hint={STAT_REMAINING_HINT}
            />
            <StatCard
              label={STAT_REVENUE_LABEL}
              value={formatToman(data.todayRevenueToman)}
              hint={STAT_REVENUE_HINT}
            />
            <StatCard
              label={STAT_UNPAID_LABEL}
              value={formatToman(data.unpaidToman)}
              hint={STAT_UNPAID_HINT}
            />
          </div>

          <TodayList items={data.todayItems} />

          <div className="dashboard-shortcuts">
            <button
              type="button"
              className="button button--primary"
              onClick={() => setIsNewAppointmentOpen(true)}
            >
              {NEW_APPOINTMENT_BUTTON}
            </button>
            <Link className="button button--secondary" to={CUSTOMERS_PATH}>
              {CUSTOMERS_LINK}
            </Link>
          </div>
        </>
      )}

      {/* The dialog is inside the page root on purpose: the status colors
          come from .appointments-page. It opens on today; after saving, the
          dashboard reads its data again. */}
      {isNewAppointmentOpen && data !== null && (
        <NewAppointmentDialog
          initialDate={data.today}
          onClose={() => setIsNewAppointmentOpen(false)}
          onSaved={() => {
            setIsNewAppointmentOpen(false)
            void reload()
          }}
        />
      )}
    </section>
  )
}

export default DashboardPage
