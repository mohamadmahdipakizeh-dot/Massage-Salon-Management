import {
  formatDuration,
  getTimeRangeText,
} from '../../lib/appointments/appointmentDisplay'
import type { DayAppointmentItem } from '../../lib/appointments/appointmentQueries'
import { UNKNOWN_CUSTOMER_NAME } from '../appointment/appointmentMessages'
import { NEXT_EMPTY, NEXT_TITLE } from './dashboardMessages'

interface NextAppointmentCardProps {
  // The next appointment of today, or null when there is none.
  item: DayAppointmentItem | null
}

// The highlighted card with the next appointment of today: time, customer,
// duration and (when filled) the massage type.
function NextAppointmentCard({ item }: NextAppointmentCardProps) {
  if (item === null) {
    return (
      <section className="dashboard-card dashboard-next" aria-labelledby="dashboard-next-title">
        <h2 id="dashboard-next-title" className="dashboard-section-title">
          {NEXT_TITLE}
        </h2>
        <p className="dashboard-next__empty">{NEXT_EMPTY}</p>
      </section>
    )
  }

  const { appointment, customer } = item
  const time = getTimeRangeText(appointment.startMinute, appointment.durationMinutes)

  return (
    <section
      className="dashboard-card dashboard-next dashboard-next--filled"
      aria-labelledby="dashboard-next-title"
    >
      <h2 id="dashboard-next-title" className="dashboard-section-title">
        {NEXT_TITLE}
      </h2>
      <p className="dashboard-next__time" dir="ltr">
        {time.start} - {time.end}
      </p>
      <p className="dashboard-next__name">
        {customer ? customer.name : UNKNOWN_CUSTOMER_NAME}
      </p>
      <p className="dashboard-next__meta">
        {formatDuration(appointment.durationMinutes)}
        {appointment.massageType ? ` · ${appointment.massageType}` : ''}
      </p>
    </section>
  )
}

export default NextAppointmentCard
