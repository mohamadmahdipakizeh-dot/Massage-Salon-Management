import type { AppointmentFormErrors } from '../../lib/appointments/appointmentForm'
import type { AmountInputError } from '../../lib/appointments/appointmentMoney'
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

// Messages for the amount field of the edit form.
const AMOUNT_ERROR_MESSAGES: Record<AmountInputError, string> = {
  amount_required: 'مبلغ را وارد کنید. اگر مبلغی ندارد، 0 بنویسید.',
  amount_invalid: 'مبلغ باید یک عدد صحیح و بدون اعشار به تومان باشد.',
}

export function getAmountErrorMessage(code: AmountInputError): string {
  return AMOUNT_ERROR_MESSAGES[code]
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
  | 'amount'
  | null

// Error messages of the form fields, by field. A missing key means "no
// error" for that field.
export type FieldMessages = Partial<Record<Exclude<FailureField, null>, string>>

// Turns the codes found by the form check into messages per field.
export function messagesFromFormErrors(
  errors: AppointmentFormErrors,
): FieldMessages {
  const messages: FieldMessages = {}
  if (errors.customer) {
    messages.customer = getFormErrorMessage(errors.customer)
  }
  if (errors.startTime) {
    messages.startTime = getFormErrorMessage(errors.startTime)
  }
  if (errors.duration) {
    messages.duration = getFormErrorMessage(errors.duration)
  }
  return messages
}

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
    // The forms check the amount before saving, so this only happens if the
    // service disagrees.
    case 'amount_invalid':
      return { field: 'amount', message: AMOUNT_ERROR_MESSAGES.amount_invalid }
    // The forms never send a reminder that is not allowed.
    case 'reminder_invalid':
      return { field: null, message: SAVE_ERROR_MESSAGE }
    // The appointment was removed or changed elsewhere while the form was
    // open.
    case 'not_found':
      return {
        field: null,
        message: 'این نوبت دیگر پیدا نمی‌شود. صفحه را دوباره بارگذاری کنید.',
      }
  }
}
