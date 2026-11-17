import type { Appointment, Customer } from '../../lib/db/types'
import {
  formatDuration,
  getTimeRangeText,
} from '../../lib/appointments/appointmentDisplay'
import {
  PAYMENT_LABELS,
  STATUS_LABELS,
  UNKNOWN_CUSTOMER_NAME,
} from './appointmentMessages'
import './AppointmentCard.css'

interface AppointmentCardProps {
  appointment: Appointment
  // undefined only when the customer record is missing (damaged data).
  customer: Customer | undefined
}

// One appointment in the day list: time, duration, customer, optional
// massage type and notes, and two separate badges (appointment status and
// payment status; one never implies the other).
function AppointmentCard({ appointment, customer }: AppointmentCardProps) {
  const time = getTimeRangeText(
    appointment.startMinute,
    appointment.durationMinutes,
  )

  return (
    // The status is part of the class name: it colors the side stripe.
    <li className={`appointment-card appointment-card--${appointment.status}`}>
      <div className="appointment-card__time">
        {/* Times are written left to right ("09:00 - 10:00"), also inside the
            right-to-left page. */}
        <span className="appointment-card__range" dir="ltr">
          {time.start} - {time.end}
        </span>
        {time.endsNextDay && (
          <span className="appointment-card__next-day">پایان: فردا</span>
        )}
        <span className="appointment-card__duration">
          {formatDuration(appointment.durationMinutes)}
        </span>
      </div>

      <div className="appointment-card__body">
        <p className="appointment-card__name">
          {customer ? customer.name : UNKNOWN_CUSTOMER_NAME}
        </p>
        {/* Only shown when the user filled them in. */}
        {appointment.massageType && (
          <p className="appointment-card__massage">{appointment.massageType}</p>
        )}
        {appointment.notes && (
          <p className="appointment-card__notes">{appointment.notes}</p>
        )}
      </div>

      <div className="appointment-card__badges">
        <span
          className={`appointment-badge appointment-badge--${appointment.status}`}
        >
          {STATUS_LABELS[appointment.status]}
        </span>
        <span
          className={`appointment-badge appointment-badge--${appointment.paymentStatus}`}
        >
          {PAYMENT_LABELS[appointment.paymentStatus]}
        </span>
      </div>
    </li>
  )
}

export default AppointmentCard
