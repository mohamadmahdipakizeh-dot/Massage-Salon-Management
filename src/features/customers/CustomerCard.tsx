import { ArrowLeftIcon } from '../../app/icons'
import type { CustomerSummary } from '../../lib/customers/customerSummaries'
import type { Customer } from '../../lib/db/types'
import { formatJalaliDate, toPersianDigits } from '../../lib/time/format'
import { getAppointmentCountLabel } from './messages'

interface CustomerCardProps {
  customer: Customer
  // Appointment count and last appointment date of this customer.
  summary: CustomerSummary
  // Called when the user presses "view details". While it is not given the
  // button is disabled (the details dialog is added in a later part of
  // Phase 8.8).
  onViewDetails?: (customer: Customer) => void
}

// Jalali date with Persian digits, for example "۱۴۰۵/۰۸/۱۲".
// A damaged date in the database must not crash the whole page, so if it
// cannot be converted the stored text is shown as it is.
function formatLastAppointment(date: string): string {
  try {
    return toPersianDigits(formatJalaliDate(date))
  } catch {
    return date
  }
}

// One customer in the list: name, phone, appointment count, last appointment
// date and a "view details" button. No photo or avatar (approved design).
function CustomerCard({ customer, summary, onViewDetails }: CustomerCardProps) {
  return (
    <li className="customer-card">
      <div className="customer-card__identity">
        {/* Decorative accent bar. */}
        <span className="customer-card__stripe" aria-hidden="true" />
        <div>
          <p className="customer-card__name">{customer.name}</p>
          {/* dir="ltr": a phone number reads left to right even inside
              right-to-left text. */}
          <span className="customer-card__phone" dir="ltr">
            {toPersianDigits(customer.phone)}
          </span>
        </div>
      </div>

      <div className="customer-card__meta">
        <span className="customer-card__badge">
          {getAppointmentCountLabel(summary.appointmentCount)}
        </span>
        {summary.lastAppointmentDate !== null && (
          <span className="customer-card__last">
            آخرین نوبت:{' '}
            <strong>{formatLastAppointment(summary.lastAppointmentDate)}</strong>
          </span>
        )}
      </div>

      <button
        type="button"
        className="button button--soft"
        disabled={!onViewDetails}
        onClick={() => onViewDetails?.(customer)}
      >
        مشاهده جزئیات
        <ArrowLeftIcon />
      </button>
    </li>
  )
}

export default CustomerCard