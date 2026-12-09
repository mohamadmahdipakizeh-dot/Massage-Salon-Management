import { toPersianDigits } from '../../lib/time/format'

// Persian texts of the History screen (Phase 8.11).

export const HISTORY_SUBTITLE = 'سابقهٔ نوبت‌های گذشته'

// ===== Loading =====

export const LOADING_MESSAGE = 'در حال بارگذاری…'
export const LOAD_ERROR_MESSAGE =
  'خواندن تاریخچه انجام نشد. دوباره تلاش کنید.'
export const RETRY_BUTTON = 'تلاش دوباره'

// ===== Search =====

export const SEARCH_LABEL = 'جستجو در تاریخچه'
export const SEARCH_PLACEHOLDER = 'جستجو بر اساس نام یا شماره تماس...'

// ===== Result count =====

// "۱۲ نوبت" or, while a search is active, "۱۲ نوبت پیدا شد".
export function getResultCountText(count: number, isSearching: boolean): string {
  const base = `${toPersianDigits(count)} نوبت`
  return isSearching ? `${base} پیدا شد` : base
}

// ===== Empty states =====

export const EMPTY_TITLE = 'هنوز نوبتی در تاریخچه نیست'
export const EMPTY_TEXT = 'نوبت‌های روزهای گذشته اینجا نشان داده می‌شوند.'
export const NO_RESULTS_TITLE = 'نتیجه‌ای پیدا نشد'
export const NO_RESULTS_TEXT = 'نام یا شماره دیگری را امتحان کنید.'
export const CLEAR_SEARCH_BUTTON = 'پاک کردن جستجو'

// ===== Paging =====

export const SHOW_MORE_BUTTON = 'نمایش بیشتر'

// ===== Card =====

export const DELETED_CUSTOMER_TAG = 'مشتری حذف‌شده'
export const DETAILS_BUTTON = 'مشاهده جزئیات'
