import type { AppointmentStatus, PaymentStatus } from '../../lib/db/types'
import { MAX_APPOINTMENTS_PER_DAY } from '../../lib/appointments/rules'
import { toPersianDigits } from '../../lib/time/format'

// Persian texts of the Appointments screen. The data layer only returns
// English codes (statuses, error reasons); this file turns them into text.

// Label of each appointment status. Record<...> makes TypeScript report an
// error here if a new status is added and forgotten.
export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  reserved: 'رزرو شده',
  completed: 'انجام شده',
  cancelled: 'لغو شده',
  no_show: 'عدم حضور',
}

// Label of each payment status. It is shown separately from the appointment
// status, and never guessed from it.
export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  paid: 'پرداخت شده',
  unpaid: 'پرداخت نشده',
}

// Shown for an appointment whose customer record cannot be found (damaged
// data; normally every appointment has a customer, even a deleted one).
export const UNKNOWN_CUSTOMER_NAME = 'مشتری نامشخص'

// Shown in place of the screen when the appointments cannot be read.
export const LOAD_ERROR_MESSAGE = 'خواندن اطلاعات نوبت‌ها انجام نشد.'

// "3 out of 20 appointments" under the heading of the day list. `count` is
// the number of appointments that occupy time (they count toward the limit).
export function getDayCountLabel(count: number): string {
  return `${toPersianDigits(count)} از ${toPersianDigits(MAX_APPOINTMENTS_PER_DAY)} نوبت`
}

// Heading of the day list, for example "نوبت‌های چهارشنبه ۲۰ آبان ۱۴۰۵".
export function getDayHeading(longDate: string): string {
  return `نوبت‌های ${longDate}`
}

// The line under the calendar: it says which day is selected. For today it
// says "امروز".
export function getSelectedDayLabel(
  longDate: string,
  isToday: boolean,
): string {
  return `${isToday ? 'امروز' : 'روز انتخاب‌شده'}: ${longDate}`
}
