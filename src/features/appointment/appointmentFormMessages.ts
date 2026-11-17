import type { AppointmentFormErrors } from '../../lib/appointments/appointmentForm'
import {
  MAX_MASSAGE_TYPE_LENGTH,
  MAX_NOTES_LENGTH,
} from '../../lib/appointments/appointmentLogic'
import type {
  SaveAppointmentResult,
  SaveAppointmentWithNewCustomerResult,
} from '../../lib/appointments/appointmentService'
import { toPersianDigits } from '../../lib/time/format'
import { getCustomerErrorMessage } from '../customers/messages'

// Persian texts of the New Appointment dialog. The data layer only returns
// English codes; this file turns them into messages for the user.

// ===== Field errors found by the form itself =====

// Every code that appointmentForm.ts can report, with its message. The
// Record type makes TypeScript report an error here if a new code is added
// and forgotten.
type FormErrorCode = NonNullable<
  AppointmentFormErrors[keyof AppointmentFormErrors]
>

const FORM_ERROR_MESSAGES: Record<FormErrorCode, string> = {
  customer_required: 'یک مشتری انتخاب کنید.',
  start_required: 'ساعت شروع را وارد کنید.',
  start_invalid: 'ساعت را درست و به شکل 14:30 وارد کنید.',
  duration_required: 'مدت نوبت را به دقیقه وارد کنید.',
  duration_invalid: 'مدت باید یک عدد صحیح بین 1 تا 1440 دقیقه باشد.',
}

export function getFormErrorMessage(code: FormErrorCode): string {
  return FORM_ERROR_MESSAGES[code]
}

// ===== Failures reported when saving =====

// Shown when saving fails unexpectedly (for example the browser refuses to
// write to its local database).
export const SAVE_ERROR_MESSAGE = 'ثبت نوبت انجام نشد. دوباره تلاش کنید.'

// The part of the dialog a save failure belongs to. `null` means the whole
// form (the message is shown above the buttons).
export type FailureField =
  | 'customer'
  | 'customerName'
  | 'customerPhone'
  | 'startTime'
  | 'duration'
  | 'massageType'
  | 'notes'
  | null

export interface SaveFailureMessage {
  field: FailureField
  message: string
}

// The failed cases of both ways of saving (existing customer / new customer).
type SaveFailure = Exclude<
  SaveAppointmentResult | SaveAppointmentWithNewCustomerResult,
  { ok: true }
>

// Turns a refused save into a Persian message and the field it belongs to.
// The switches have no default branch on purpose: if a new error code is
// added to the service, TypeScript reports the missing case here.
export function describeSaveFailure(failure: SaveFailure): SaveFailureMessage {
  if (failure.error === 'rule_violation') {
    const violation = failure.violation
    switch (violation.reason) {
      case 'invalid_date':
        return { field: null, message: 'تاریخ نوبت معتبر نیست. یک روز دیگر انتخاب کنید.' }
      case 'invalid_start_minute':
        return { field: 'startTime', message: FORM_ERROR_MESSAGES.start_invalid }
      case 'invalid_duration':
        return { field: 'duration', message: FORM_ERROR_MESSAGES.duration_invalid }
      case 'daily_limit_reached':
        return {
          field: null,
          message: `در یک روز حداکثر ${toPersianDigits(violation.limit)} نوبت می‌توان ثبت کرد و ظرفیت این روز پر است. روز دیگری انتخاب کنید.`,
        }
      case 'time_conflict':
        return {
          field: null,
          message:
            'این زمان با نوبت دیگری تداخل دارد. ساعت شروع یا مدت نوبت را تغییر دهید.',
        }
    }
  }

  switch (failure.error) {
    case 'massage_type_too_long':
      return {
        field: 'massageType',
        message: `نوع ماساژ حداکثر ${toPersianDigits(MAX_MASSAGE_TYPE_LENGTH)} نویسه باشد.`,
      }
    case 'notes_too_long':
      return {
        field: 'notes',
        message: `توضیحات حداکثر ${toPersianDigits(MAX_NOTES_LENGTH)} نویسه باشد.`,
      }
    // Customer fields typed in the "new customer" tab. The dialog checks them
    // before saving, so this only happens if the service disagrees.
    case 'name_required':
      return { field: 'customerName', message: getCustomerErrorMessage('name_required') }
    case 'phone_required':
    case 'phone_invalid':
      return { field: 'customerPhone', message: getCustomerErrorMessage(failure.error) }
    case 'customer_not_found':
      return {
        field: 'customer',
        message: 'این مشتری پیدا نشد؛ ممکن است حذف شده باشد. مشتری دیگری انتخاب کنید.',
      }
    // The dialog always sends a valid amount and reminder, and never edits
    // an existing appointment, so these cannot normally happen here.
    case 'amount_invalid':
    case 'reminder_invalid':
    case 'not_found':
      return { field: null, message: SAVE_ERROR_MESSAGE }
  }
}
