import type {
  CustomerInputError,
  DuplicateMatch,
} from '../../lib/customers/customersLogic'
import { toPersianDigits } from '../../lib/time/format'

// Persian texts for the Customers page. The data layer only returns English
// reason codes; this file turns them into messages for the user.

// Every reason a customer can be refused that the form can show.
export type CustomerErrorCode = CustomerInputError | 'not_found'

// Message for each error code. `Record<CustomerErrorCode, string>` makes
// TypeScript report an error here if a new code is added and forgotten.
const CUSTOMER_ERROR_MESSAGES: Record<CustomerErrorCode, string> = {
  name_required: 'نام مشتری را وارد کنید.',
  phone_required: 'شماره تماس را وارد کنید.',
  // No full stop at the end: after an English number it would jump to the
  // wrong side of the line in right-to-left text.
  phone_invalid: 'شماره تماس باید ۱۱ رقم باشد و با ۰ شروع شود؛ نمونه: 09123456789',
  not_found: 'این مشتری پیدا نشد؛ ممکن است قبلاً حذف شده باشد.',
}

export function getCustomerErrorMessage(error: CustomerErrorCode): string {
  return CUSTOMER_ERROR_MESSAGES[error]
}

// Shown when saving fails unexpectedly (for example the browser refuses to
// write to its local database).
export const SAVE_ERROR_MESSAGE =
  'ذخیره‌ی اطلاعات انجام نشد. دوباره تلاش کنید.'

  // Shown when deleting fails unexpectedly (for example the browser refuses to
// write to its local database).
export const DELETE_ERROR_MESSAGE = '.حذف مشتری انجام نشد. دوباره تلاش کنید'

// Shown in place of the list when the customers cannot be read.
export const LOAD_ERROR_MESSAGE = 'خواندن اطلاعات مشتریان انجام نشد.'

// Explains why a possible duplicate was found, for example in the warning
// shown before saving.
export function describeDuplicateMatch(
  match: Pick<DuplicateMatch, 'matchesPhone' | 'matchesName'>,
): string {
  if (match.matchesPhone && match.matchesName) {
    return 'نام و شماره تماس یکسان'
  }
  if (match.matchesPhone) {
    return 'شماره تماس یکسان'
  }
  return 'نام یکسان'
}

// Message shown when a customer cannot be deleted because of reserved
// appointments that are still ahead.
export function getDeleteBlockedMessage(appointmentCount: number): string {
  return `این مشتری ${toPersianDigits(appointmentCount)} نوبت رزروشده‌ی آینده دارد. برای حذف، ابتدا آن‌ها را لغو کنید.`
}

// Badge on a customer card: how many appointments the customer has.
export function getAppointmentCountLabel(count: number): string {
  if (count === 0) {
    return 'بدون نوبت'
  }
  return `${toPersianDigits(count)} نوبت ثبت‌شده`
}

// Line under the search field. Without a search it shows how many customers
// exist; while searching it shows how many matched out of all customers.
export function getResultsCountLabel(
  shownCount: number,
  totalCount: number,
  isSearching: boolean,
): string {
  if (!isSearching) {
    return `${toPersianDigits(totalCount)} مشتری`
  }
  return `${toPersianDigits(shownCount)} نتیجه از ${toPersianDigits(totalCount)} مشتری`
}