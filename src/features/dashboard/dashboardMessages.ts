import { toPersianDigits } from '../../lib/time/format'
import { formatJalaliLongDate } from '../../lib/time/jalali'

// Persian texts of the Dashboard (Phase 8.12).

// "امروز، چهارشنبه ۱۸ آذر ۱۴۰۵" for today's date ("YYYY-MM-DD").
export function getDashboardSubtitle(today: string): string {
  return `امروز، ${formatJalaliLongDate(today)}`
}

// ===== Loading =====

export const LOADING_MESSAGE = 'در حال بارگذاری…'
export const LOAD_ERROR_MESSAGE = 'خواندن اطلاعات داشبورد انجام نشد. دوباره تلاش کنید.'
export const RETRY_BUTTON = 'تلاش دوباره'

// ===== Next appointment =====

export const NEXT_TITLE = 'نوبت بعدی'
export const NEXT_EMPTY = 'نوبت دیگری برای امروز نیست.'

// ===== Stat cards =====

export const STAT_TODAY_LABEL = 'نوبت‌های امروز'
export const STAT_TODAY_HINT = 'رزرو شده و انجام شده'
export const STAT_REMAINING_LABEL = 'باقی‌مانده'
export const STAT_REMAINING_HINT = 'هنوز رزرو شده'
export const STAT_REVENUE_LABEL = 'درآمد امروز'
export const STAT_REVENUE_HINT = 'انجام شده و پرداخت شده'
export const STAT_UNPAID_LABEL = 'پرداخت‌نشده'
export const STAT_UNPAID_HINT = 'نوبت‌های انجام شده، همهٔ روزها'

// A count with Persian digits ("۳").
export function formatCount(count: number): string {
  return toPersianDigits(count)
}

// ===== Today's list =====

export const TODAY_LIST_TITLE = 'نوبت‌های امروز'
export const TODAY_LIST_EMPTY_TITLE = 'امروز نوبتی ثبت نشده است'
export const TODAY_LIST_EMPTY_TEXT = 'با «ثبت نوبت جدید» می‌توانید برای امروز نوبت بگیرید.'
export const VIEW_ALL_LINK = 'مشاهده همه'

// ===== Shortcuts =====

export const NEW_APPOINTMENT_BUTTON = 'ثبت نوبت جدید'
export const CUSTOMERS_LINK = 'مشتریان'
