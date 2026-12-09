import {
  MAX_EDIT_REASON_LENGTH,
  MIN_EDIT_REASON_LENGTH,
} from '../../lib/appointments/historyEditReason'
import type { EditReasonError } from '../../lib/appointments/historyEditReason'
import { getTehranDateAndMinute } from '../../lib/backup/lastBackup'
import type { AppointmentStatus, PaymentStatus } from '../../lib/db/types'
import { formatTime, toPersianDigits } from '../../lib/time/format'
import { formatJalaliLongDate } from '../../lib/time/jalali'
import { PAYMENT_LABELS, STATUS_LABELS } from './appointmentMessages'

// Persian texts of the "edit reason" (Phase 8.11): the reason that must be
// written when an appointment is changed from the History screen, and the
// "last edit" note that is shown afterwards. The data layer only returns
// English codes; this file turns them into messages.

// ===== The reason field =====

export const REASON_LABEL = 'دلیل تغییر (الزامی)'
export const REASON_PLACEHOLDER = 'مثلاً: مبلغ اشتباه ثبت شده بود'
export const REASON_HINT =
  'دلیل همراه با تاریخ و ساعت این تغییر روی نوبت ذخیره می‌شود. فقط آخرین ویرایش نگه داشته می‌شود.'

// Shown at the top of the details dialog when it is opened from History.
export const HISTORY_DIALOG_HINT =
  'این نوبت در تاریخچه است. برای هر تغییر باید دلیل آن را بنویسید.'

// Message of every reason code. The Record type makes TypeScript report an
// error here if a new code is added and forgotten.
const REASON_ERROR_MESSAGES: Record<EditReasonError, string> = {
  edit_reason_required: 'دلیل تغییر را بنویسید.',
  edit_reason_too_short: `دلیل باید دست‌کم ${toPersianDigits(MIN_EDIT_REASON_LENGTH)} نویسه باشد.`,
  edit_reason_too_long: `دلیل نباید بیشتر از ${toPersianDigits(MAX_EDIT_REASON_LENGTH)} نویسه باشد.`,
}

export function getEditReasonErrorMessage(code: EditReasonError): string {
  return REASON_ERROR_MESSAGES[code]
}

// ===== The reason panel of the details dialog =====

export const CONFIRM_CHANGE_BUTTON = 'ثبت تغییر'
export const CANCEL_CHANGE_BUTTON = 'انصراف'
// Used instead of CONFIRM_CHANGE_BUTTON when the change is "cancel the
// appointment".
export const CONFIRM_CANCELLING_BUTTON = 'بله، لغو شود'

// "تغییر وضعیت نوبت به «انجام شد»"
export function getStatusChangeTitle(status: AppointmentStatus): string {
  return `تغییر وضعیت نوبت به «${STATUS_LABELS[status]}»`
}

// "تغییر وضعیت پرداخت به «پرداخت‌شده»"
export function getPaymentChangeTitle(payment: PaymentStatus): string {
  return `تغییر وضعیت پرداخت به «${PAYMENT_LABELS[payment]}»`
}

// ===== The last edit made from History =====

export const LAST_EDIT_LABEL = 'آخرین ویرایش'
export const LAST_EDIT_REASON_LABEL = 'دلیل ویرایش'

// "یکشنبه ۸ آذر ۱۴۰۵، ساعت 20:15" for a moment in milliseconds, in Tehran time.
export function formatEditMoment(at: number): string {
  const { date, minute } = getTehranDateAndMinute(new Date(at))
  return `${formatJalaliLongDate(date)}، ساعت ${formatTime(minute)}`
}

// The one-line note of a History card: when the appointment was last changed
// from History and why.
export function getLastEditText(edit: { at: number; reason: string }): string {
  return `آخرین ویرایش: ${formatEditMoment(edit.at)} — دلیل: ${edit.reason}`
}
