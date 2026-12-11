// Report periods (Phase 8.13): the day, the week (Saturday to Friday) and the
// Jalali month that a report covers. Pure functions: no database, no clock.
//
// Dates are "YYYY-MM-DD" text (Gregorian, the same form as appointment.date),
// and every period is INCLUSIVE: `start` and `end` are both part of it.
//
// The Jalali month borders come from the browser's `Intl` (calendar
// 'persian'), the same source the Customers screen uses to show Jalali dates.
// They are found by walking from a date to the first day of its month, so no
// calendar table is kept here.

export type PeriodKind = 'day' | 'week' | 'month'

export interface ReportPeriod {
  kind: PeriodKind
  // First and last day of the period, both included.
  start: string
  end: string
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

// Turns "YYYY-MM-DD" into a Date at midnight UTC. UTC is used on purpose: the
// device time zone (and daylight saving) can never move a calendar date.
function parseDate(date: string): Date {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

// Adds (or, with a negative number, subtracts) whole days to a date.
export function addDaysToDate(date: string, days: number): string {
  return formatDate(new Date(parseDate(date).getTime() + days * MS_PER_DAY))
}

// Position of a day in the Jalali week: Saturday = 0 ... Friday = 6.
function jalaliWeekdayIndex(date: string): number {
  // getUTCDay(): Sunday = 0 ... Saturday = 6.
  return (parseDate(date).getUTCDay() + 1) % 7
}

const JALALI_PARTS = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  timeZone: 'UTC',
})

// The Jalali day of the month (1-31) of a date.
function jalaliDayOfMonth(date: string): number {
  const part = JALALI_PARTS.formatToParts(parseDate(date)).find(
    (item) => item.type === 'day',
  )
  return Number(part?.value)
}

// The first day of the Jalali month that contains `date`.
function firstDayOfJalaliMonth(date: string): string {
  return addDaysToDate(date, -(jalaliDayOfMonth(date) - 1))
}

// The first day of the NEXT Jalali month. A month has 29 to 31 days, so 31 days
// after the first day is always inside the next month; from there we walk back
// to its first day.
function firstDayOfNextJalaliMonth(date: string): string {
  const insideNextMonth = addDaysToDate(firstDayOfJalaliMonth(date), 31)
  return firstDayOfJalaliMonth(insideNextMonth)
}

// The period of the given kind that contains `date`.
//  - day:   just that day.
//  - week:  Saturday to Friday (the Jalali week).
//  - month: the whole Jalali month.
export function getPeriodOf(kind: PeriodKind, date: string): ReportPeriod {
  if (kind === 'day') {
    return { kind, start: date, end: date }
  }
  if (kind === 'week') {
    const start = addDaysToDate(date, -jalaliWeekdayIndex(date))
    return { kind, start, end: addDaysToDate(start, 6) }
  }
  return {
    kind,
    start: firstDayOfJalaliMonth(date),
    end: addDaysToDate(firstDayOfNextJalaliMonth(date), -1),
  }
}

// The period before (delta = -1) or after (delta = +1) the given one; a bigger
// number moves several periods. A day moves by 1 day, a week by 7 days and a
// month by one Jalali month.
export function shiftPeriod(period: ReportPeriod, delta: number): ReportPeriod {
  if (period.kind === 'day') {
    return getPeriodOf('day', addDaysToDate(period.start, delta))
  }
  if (period.kind === 'week') {
    return getPeriodOf('week', addDaysToDate(period.start, delta * 7))
  }

  // Month: step one month at a time, because months have different lengths.
  let current = period
  const step = delta < 0 ? -1 : 1
  for (let moved = 0; moved < Math.abs(delta); moved += 1) {
    const nextDate =
      step === 1 ? addDaysToDate(current.end, 1) : addDaysToDate(current.start, -1)
    current = getPeriodOf('month', nextDate)
  }
  return current
}

// Every date of a period, in order (used for the chart and the daily table).
export function listDatesInPeriod(period: ReportPeriod): string[] {
  const dates: string[] = []
  for (let date = period.start; date <= period.end; date = addDaysToDate(date, 1)) {
    dates.push(date)
  }
  return dates
}
