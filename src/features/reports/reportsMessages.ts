import { toPersianDigits } from '../../lib/time/format'
import type { PeriodKind, ReportPeriod } from '../../lib/reports/reportPeriods'

// Persian texts and text helpers of the Reports screen (Phase 8.13).

// ===== Period picker =====

export const PERIOD_KIND_LABELS: Record<PeriodKind, string> = {
  day: 'روزانه',
  week: 'هفتگی',
  month: 'ماهانه',
}
export const PERIOD_KIND_ORDER: readonly PeriodKind[] = ['day', 'week', 'month']
export const PERIOD_KIND_GROUP_LABEL = 'نوع بازه'
export const PREVIOUS_PERIOD_LABEL = 'بازهٔ قبل'
export const NEXT_PERIOD_LABEL = 'بازهٔ بعد'

// ===== Loading =====

export const LOADING_MESSAGE = 'در حال بارگذاری…'
export const LOAD_ERROR_MESSAGE = 'خواندن گزارش انجام نشد. دوباره تلاش کنید.'
export const RETRY_BUTTON = 'تلاش دوباره'

// ===== Summary cards =====

export const CARD_REVENUE_LABEL = 'درآمد'
export const CARD_REVENUE_HINT = 'انجام شده و پرداخت شده'
export const CARD_UNPAID_LABEL = 'پرداخت‌نشده'
export const CARD_UNPAID_HINT = 'انجام شده، پرداخت نشده'
export const CARD_COMPLETED_LABEL = 'نوبت‌های انجام شده'
export const CARD_COMPLETED_HINT = 'در این بازه'
export const CARD_LOST_LABEL = 'لغو و عدم‌حضور'

// "لغو: ۲، عدم‌حضور: ۱"
export function getLostHint(cancelled: number, noShow: number): string {
  return `لغو: ${toPersianDigits(cancelled)}، عدم‌حضور: ${toPersianDigits(noShow)}`
}

// ===== Chart =====

export const CHART_TITLE = 'درآمد روزانه'
export const CHART_UNIT_NOTE = 'مبلغ به تومان'
export const CHART_EMPTY = 'در این بازه درآمدی ثبت نشده است.'

// "۱۸ آذر: 1,500,000 تومان" (the tooltip of one point).
export function getChartPointText(date: string, revenueToman: number): string {
  return `${formatShortJalaliDate(date)}: ${formatAmount(revenueToman)} تومان`
}

// The text a screen reader reads for the whole chart.
export function getChartDescription(period: ReportPeriod): string {
  return `نمودار خطی درآمد روزانه، ${getPeriodTitle(period)}`
}

// ===== Daily table =====

export const TABLE_TITLE = 'روزبه‌روز'
export const TABLE_EMPTY = 'در این بازه نوبت انجام‌شده‌ای نیست.'
export const TABLE_COLUMN_DATE = 'تاریخ'
export const TABLE_COLUMN_COMPLETED = 'انجام شده'
export const TABLE_COLUMN_REVENUE = 'درآمد'
export const TABLE_COLUMN_UNPAID = 'پرداخت‌نشده'
export const TABLE_TOTAL = 'جمع'
export const TABLE_UNIT_NOTE = 'مبالغ به تومان'

// ===== Numbers =====

// A count with Persian digits ("۳").
export function formatCount(count: number): string {
  return toPersianDigits(count)
}

// An amount with English digits and thousands separators ("1,500,000"), like
// every money value of the app.
export function formatAmount(amountToman: number): string {
  return amountToman.toLocaleString('en-US')
}

// ===== Jalali dates =====

const JALALI_FORMAT = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

interface JalaliText {
  weekday: string
  day: string
  month: string
  year: string
}

// The Jalali weekday, day, month name and year of a "YYYY-MM-DD" date, as
// Persian text. The parts are picked one by one so the order never depends on
// how the browser joins them.
function getJalaliText(date: string): JalaliText {
  const parts = JALALI_FORMAT.formatToParts(new Date(`${date}T00:00:00Z`))
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return {
    weekday: pick('weekday'),
    day: pick('day'),
    month: pick('month'),
    year: pick('year'),
  }
}

// "۱۸ آذر"
export function formatShortJalaliDate(date: string): string {
  const { day, month } = getJalaliText(date)
  return `${day} ${month}`
}

// "۱۸" (the day of the Jalali month, for the chart axis).
export function formatJalaliDayNumber(date: string): string {
  return getJalaliText(date).day
}

// The title shown between the arrows of the period picker:
//  - day:   "چهارشنبه ۱۸ آذر ۱۴۰۵"
//  - week:  "۱۴ آذر تا ۲۰ آذر ۱۴۰۵"
//  - month: "آذر ۱۴۰۵"
export function getPeriodTitle(period: ReportPeriod): string {
  if (period.kind === 'day') {
    const { weekday, day, month, year } = getJalaliText(period.start)
    return `${weekday} ${day} ${month} ${year}`
  }
  if (period.kind === 'week') {
    return `${formatShortJalaliDate(period.start)} تا ${formatShortJalaliDate(period.end)} ${getJalaliText(period.end).year}`
  }
  const { month, year } = getJalaliText(period.start)
  return `${month} ${year}`
}
