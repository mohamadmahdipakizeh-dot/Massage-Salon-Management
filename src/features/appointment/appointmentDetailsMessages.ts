import type { AppointmentStatus, PaymentStatus } from '../../lib/db/types'
import type { SaveAppointmentResult } from '../../lib/appointments/appointmentService'
import { toPersianDigits } from '../../lib/time/format'

// Persian texts and fixed lists of the Appointment Details dialog.

// The order of the status buttons in the dialog (right to left).
export const STATUS_ORDER: readonly AppointmentStatus[] = [
  'reserved',
  'completed',
  'cancelled',
  'no_show',
]

// The order of the payment buttons in the dialog.
export const PAYMENT_ORDER: readonly PaymentStatus[] = ['paid', 'unpaid']

// Shown when a change fails for an unexpected reason (for example the
// browser refuses to write to its local database).
export const CHANGE_ERROR_MESSAGE = 'تغییر انجام نشد. دوباره تلاش کنید.'

// The confirmation shown before an appointment is cancelled.
export const CANCEL_CONFIRM_TITLE = 'این نوبت لغو شود؟'
export const CANCEL_CONFIRM_TEXT =
  'نوبت لغوشده از ظرفیت روزانه حساب نمی‌شود و زمانش آزاد می‌شود. اطلاعات آن نگه داشته می‌شود و می‌توانید بعداً وضعیتش را عوض کنید.'

// The failed case of SaveAppointmentResult.
type SaveFailure = Exclude<SaveAppointmentResult, { ok: true }>

// Turns a refused status/payment change into a Persian message.
//
// A change can be refused only when an appointment comes back from
// "cancelled" or "no-show" to "reserved" or "completed": it then needs time
// again, so the daily limit and the time conflicts are checked once more.
export function describeChangeFailure(failure: SaveFailure): string {
  if (failure.error === 'not_found') {
    return 'این نوبت دیگر پیدا نمی‌شود. صفحه را دوباره بارگذاری کنید.'
  }

  if (failure.error === 'rule_violation') {
    const violation = failure.violation
    switch (violation.reason) {
      case 'daily_limit_reached':
        return `ظرفیت این روز پر است (حداکثر ${toPersianDigits(violation.limit)} نوبت)، پس وضعیت تغییر نکرد. ابتدا یکی از نوبت‌های دیگر آن روز را لغو کنید.`
      case 'time_conflict':
        return 'زمان این نوبت اکنون با نوبت دیگری تداخل دارد، پس وضعیت تغییر نکرد.'
      // The stored time of an appointment is always valid, so the remaining
      // reasons cannot normally happen here.
      case 'invalid_date':
      case 'invalid_start_minute':
      case 'invalid_duration':
        return CHANGE_ERROR_MESSAGE
    }
  }

  return CHANGE_ERROR_MESSAGE
}
