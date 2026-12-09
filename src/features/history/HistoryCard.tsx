import {
  formatDuration,
  getTimeRangeText,
} from '../../lib/appointments/appointmentDisplay'
import { formatToman } from '../../lib/appointments/appointmentMoney'
import type { DayAppointmentItem } from '../../lib/appointments/appointmentQueries'
import { toPersianDigits } from '../../lib/time/format'
import { formatJalaliLongDate } from '../../lib/time/jalali'
import {
  PAYMENT_LABELS,
  STATUS_LABELS,
  UNKNOWN_CUSTOMER_NAME,
} from '../appointment/appointmentMessages'
import { getLastEditText } from '../appointment/editReasonMessages'
import { DELETED_CUSTOMER_TAG, DETAILS_BUTTON } from './historyMessages'
// The card looks like a card of the Appointments screen: it uses the same
// classes (and so the same status colors), plus a few History-only ones.
import '../appointment/AppointmentCard.css'
import './HistoryPage.css'

interface HistoryCardProps {
  item: DayAppointmentItem
  // Called when the user presses «مشاهده جزئیات».
  onViewDetails: () => void
}

// One past appointment in the History list: date, time, customer, optional
// massage type and notes, amount, the status and payment badges, and the note
// of the last edit made from History (when there is one), and a button that
// opens the details dialog.
function HistoryCard({ item, onViewDetails }: HistoryCardProps) {
  const { appointment, customer } = item
  const time = getTimeRangeText(
    appointment.startMinute,
    appointment.durationMinutes,
  )
  // The amount is shown only when one was entered.
  const hasAmount = appointment.amountToman > 0

  return (
    // The status is part of the class name: it colors the side stripe.
    <li className={`appointment-card appointment-card--${appointment.status}`}>
      <div className="appointment-card__time">
        <span className="history-card__date">
          {formatJalaliLongDate(appointment.date)}
        </span>
        {/* Times are written left to right, also inside the right-to-left page. */}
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
          {/* History keeps the appointments of deleted customers. */}
          {customer !== undefined && customer.deletedAt !== null && (
            <span className="history-card__tag">{DELETED_CUSTOMER_TAG}</span>
          )}
        </p>
        {customer && (
          <p className="history-card__phone">{toPersianDigits(customer.phone)}</p>
        )}
        {appointment.massageType && (
          <p className="appointment-card__massage">{appointment.massageType}</p>
        )}
        {appointment.notes && (
          <p className="appointment-card__notes">{appointment.notes}</p>
        )}
        {hasAmount && (
          <p className="history-card__amount">{formatToman(appointment.amountToman)}</p>
        )}
        {appointment.lastHistoryEdit && (
          <p className="history-card__edit">
            {getLastEditText(appointment.lastHistoryEdit)}
          </p>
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

      <div className="appointment-card__actions">
        <button
          type="button"
          className="button button--secondary appointment-card__details-button"
          onClick={onViewDetails}
        >
          {DETAILS_BUTTON}
        </button>
      </div>
    </li>
  )
}

export default HistoryCard
