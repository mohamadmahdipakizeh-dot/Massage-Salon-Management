import { Link } from 'react-router-dom'
import { AppointmentsIcon } from '../../app/icons'
import { getTimeRangeText } from '../../lib/appointments/appointmentDisplay'
import type { DayAppointmentItem } from '../../lib/appointments/appointmentQueries'
import {
  STATUS_LABELS,
  UNKNOWN_CUSTOMER_NAME,
} from '../appointment/appointmentMessages'
import { APPOINTMENTS_PATH } from './dashboardLinks'
import {
  TODAY_LIST_EMPTY_TEXT,
  TODAY_LIST_EMPTY_TITLE,
  TODAY_LIST_TITLE,
  VIEW_ALL_LINK,
} from './dashboardMessages'
// The status badges use the classes (and colors) of the Appointments cards.
import '../appointment/AppointmentCard.css'

interface TodayListProps {
  // Every appointment that starts today, earliest first.
  items: readonly DayAppointmentItem[]
}

// The compact list of today's appointments: time, customer and status badge,
// with a link to the Appointments screen for the full details. Cancelled and
// no-show appointments are listed too (calmer text), like on the Appointments
// screen.
function TodayList({ items }: TodayListProps) {
  return (
    <section className="dashboard-card" aria-labelledby="dashboard-today-title">
      <div className="dashboard-list-head">
        <h2 id="dashboard-today-title" className="dashboard-section-title">
          {TODAY_LIST_TITLE}
        </h2>
        <Link className="dashboard-link" to={APPOINTMENTS_PATH}>
          {VIEW_ALL_LINK}
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="appointments-empty dashboard-empty">
          <span className="appointments-empty__icon">
            <AppointmentsIcon />
          </span>
          <p className="appointments-empty__title">{TODAY_LIST_EMPTY_TITLE}</p>
          <p className="appointments-empty__text">{TODAY_LIST_EMPTY_TEXT}</p>
        </div>
      ) : (
        <ul className="dashboard-list">
          {items.map(({ appointment, customer }) => {
            const time = getTimeRangeText(
              appointment.startMinute,
              appointment.durationMinutes,
            )
            // Cancelled and no-show appointments get a calmer look.
            const isMuted =
              appointment.status === 'cancelled' || appointment.status === 'no_show'
            return (
              <li
                key={appointment.id}
                className={isMuted ? 'dashboard-row dashboard-row--muted' : 'dashboard-row'}
              >
                <span className="dashboard-row__time" dir="ltr">
                  {time.start} - {time.end}
                </span>
                <span className="dashboard-row__name">
                  {customer ? customer.name : UNKNOWN_CUSTOMER_NAME}
                </span>
                <span
                  className={`appointment-badge appointment-badge--${appointment.status}`}
                >
                  {STATUS_LABELS[appointment.status]}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default TodayList
