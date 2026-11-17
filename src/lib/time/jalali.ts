import { addDays, dayNumberFromDate } from '../appointments/time'
import { toPersianDigits } from './format'

// Jalali (Persian) calendar math for the Appointments screen: converting
// between stored Gregorian dates and Jalali dates, month lengths and the
// month grid of the calendar.
//
// Stored dates never change: they stay "YYYY-MM-DD" (Gregorian). This file
// only converts them for the screen.
//
// Method: the 33-year leap-year rule, counted from a known anchor (1 Farvardin
// 1400 = 2021-03-21). It is plain arithmetic, so the result does not depend on
// the browser or the device time zone. The automated tests compare it with
// the browser's built-in Persian calendar (Intl) for every day of the
// supported years.
//
// Limitation: the official Iranian calendar is decided by astronomy, and the
// 33-year rule can differ from it in some far years. Only the years
// MIN_JALALI_YEAR..MAX_JALALI_YEAR are supported; other years throw an error
// instead of returning an unverified result.

// A Jalali date. month is 1-12 (1 = Farvardin), day starts at 1.
export interface JalaliDate {
  year: number
  month: number
  day: number
}

// One day cell of the month grid.
export interface MonthGridDay {
  // Day of the Jalali month (1-31).
  day: number
  // The same day as a stored date: "YYYY-MM-DD" (Gregorian).
  date: string
}

export const MIN_JALALI_YEAR = 1300
export const MAX_JALALI_YEAR = 1500

// The anchor of all calculations: 1 Farvardin 1400 is 2021-03-21.
const ANCHOR_YEAR = 1400
const ANCHOR_DATE = '2021-03-21'

// Short weekday names for the calendar header. The Iranian week starts on
// Saturday, so index 0 = Saturday ... index 6 = Friday.
export const JALALI_WEEKDAY_LABELS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const

const JALALI_WEEKDAY_NAMES = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
] as const

const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const

// ===== Years and months =====

// True when the Jalali year is a leap year (Esfand has 30 days).
// 33-year rule: 8 leap years in every cycle of 33 years.
export function isJalaliLeapYear(year: number): boolean {
  return (25 * year + 11) % 33 < 8
}

// Number of days in a Jalali month: Farvardin-Shahrivar 31, Mehr-Bahman 30,
// Esfand 29 (30 in a leap year).
export function getJalaliMonthLength(year: number, month: number): number {
  assertValidYear(year)
  assertValidMonth(month)
  if (month <= 6) {
    return 31
  }
  if (month <= 11) {
    return 30
  }
  return isJalaliLeapYear(year) ? 30 : 29
}

// Persian name of a month, for example 5 -> "مرداد".
export function getJalaliMonthName(month: number): string {
  assertValidMonth(month)
  return JALALI_MONTH_NAMES[month - 1] as string
}

// Title of a month for the calendar header, for example "مرداد ۱۴۰۵".
export function formatJalaliMonthTitle(year: number, month: number): string {
  return `${getJalaliMonthName(month)} ${toPersianDigits(year)}`
}

// Moves a month forward or backward, crossing year borders:
// (1405, 12) + 1 -> (1406, 1) and (1405, 1) - 1 -> (1404, 12).
export function shiftJalaliMonth(
  year: number,
  month: number,
  monthsToAdd: number,
): { year: number; month: number } {
  assertValidYear(year)
  assertValidMonth(month)
  // Count months from year 0 so the arithmetic is a simple division.
  const total = year * 12 + (month - 1) + monthsToAdd
  return { year: Math.floor(total / 12), month: (total % 12) + 1 }
}

// ===== Conversion =====

// Number of leap years among the Jalali years 1 .. year-1.
function countLeapYearsBefore(year: number): number {
  const lastYear = year - 1
  // Every block of 33 years (1-33, 34-66, ...) contains exactly 8 leap years.
  const fullBlocks = Math.floor(lastYear / 33)
  let count = fullBlocks * 8
  for (let y = fullBlocks * 33 + 1; y <= lastYear; y += 1) {
    if (isJalaliLeapYear(y)) {
      count += 1
    }
  }
  return count
}

// Day number (see dayNumberFromDate) of 1 Farvardin of the given year.
function getYearStartDayNumber(year: number): number {
  const yearsFromAnchor = year - ANCHOR_YEAR
  const leapDays = countLeapYearsBefore(year) - countLeapYearsBefore(ANCHOR_YEAR)
  return dayNumberFromDate(ANCHOR_DATE) + yearsFromAnchor * 365 + leapDays
}

// Days from 1 Farvardin to the first day of the month (0 for Farvardin).
function getDaysBeforeMonth(month: number): number {
  return month <= 7 ? (month - 1) * 31 : 6 * 31 + (month - 7) * 30
}

// Converts a stored date ("YYYY-MM-DD", Gregorian) to a Jalali date.
// Throws if the text is not a real date or the year is outside the supported
// range.
export function gregorianToJalali(date: string): JalaliDate {
  const dayNumber = dayNumberFromDate(date)

  // A first guess of the year, then corrected by comparing with the real
  // year starts (the guess can be off by one because years have 365/366 days).
  const anchorDayNumber = dayNumberFromDate(ANCHOR_DATE)
  let year = ANCHOR_YEAR + Math.floor((dayNumber - anchorDayNumber) / 365.2422)
  while (getYearStartDayNumber(year) > dayNumber) {
    year -= 1
  }
  while (getYearStartDayNumber(year + 1) <= dayNumber) {
    year += 1
  }
  assertValidYear(year)

  const dayOfYear = dayNumber - getYearStartDayNumber(year)
  if (dayOfYear < 6 * 31) {
    return {
      year,
      month: Math.floor(dayOfYear / 31) + 1,
      day: (dayOfYear % 31) + 1,
    }
  }
  const dayAfterShahrivar = dayOfYear - 6 * 31
  return {
    year,
    month: 7 + Math.floor(dayAfterShahrivar / 30),
    day: (dayAfterShahrivar % 30) + 1,
  }
}

// Converts a Jalali date to a stored date ("YYYY-MM-DD", Gregorian).
// Throws a RangeError if the year, month or day does not exist.
export function jalaliToGregorian(jalali: JalaliDate): string {
  const { year, month, day } = jalali
  if (
    !Number.isInteger(day) ||
    day < 1 ||
    day > getJalaliMonthLength(year, month)
  ) {
    throw new RangeError(`Invalid Jalali day: ${year}/${month}/${day}`)
  }

  const dayNumber =
    getYearStartDayNumber(year) + getDaysBeforeMonth(month) + (day - 1)
  return addDays(ANCHOR_DATE, dayNumber - dayNumberFromDate(ANCHOR_DATE))
}

// ===== Weekday and display =====

// Weekday of a stored date, counted from Saturday: 0 = Saturday ...
// 6 = Friday (the Iranian week).
export function getWeekdayIndex(date: string): number {
  // Day number 0 is 1970-01-01, a Thursday, which is index 5.
  return (((dayNumberFromDate(date) + 5) % 7) + 7) % 7
}

// A long Jalali date for headings, for example "چهارشنبه ۱۴ مرداد ۱۴۰۵".
export function formatJalaliLongDate(date: string): string {
  const { year, month, day } = gregorianToJalali(date)
  const weekday = JALALI_WEEKDAY_NAMES[getWeekdayIndex(date)] as string
  return `${weekday} ${toPersianDigits(day)} ${getJalaliMonthName(month)} ${toPersianDigits(year)}`
}

// ===== Month grid =====

// First and last day of a Jalali month as stored dates. Used to ask the
// database for every appointment of the month shown in the calendar.
export function getJalaliMonthRange(
  year: number,
  month: number,
): { start: string; end: string } {
  return {
    start: jalaliToGregorian({ year, month, day: 1 }),
    end: jalaliToGregorian({
      year,
      month,
      day: getJalaliMonthLength(year, month),
    }),
  }
}

// Builds the calendar of one Jalali month as rows of 7 cells, Saturday first.
// A cell is null where the row is padded before the 1st or after the last
// day of the month.
export function buildJalaliMonthGrid(
  year: number,
  month: number,
): Array<Array<MonthGridDay | null>> {
  const length = getJalaliMonthLength(year, month)
  const firstDate = jalaliToGregorian({ year, month, day: 1 })
  const leadingBlanks = getWeekdayIndex(firstDate)

  const cells: Array<MonthGridDay | null> = Array.from(
    { length: leadingBlanks },
    () => null,
  )
  for (let day = 1; day <= length; day += 1) {
    cells.push({ day, date: addDays(firstDate, day - 1) })
  }
  // Pad the last row to a full week.
  while (cells.length % 7 !== 0) {
    cells.push(null)
  }

  const weeks: Array<Array<MonthGridDay | null>> = []
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7))
  }
  return weeks
}

// ===== Validation helpers =====

function assertValidYear(year: number): void {
  if (!Number.isInteger(year) || year < MIN_JALALI_YEAR || year > MAX_JALALI_YEAR) {
    throw new RangeError(
      `Unsupported Jalali year: ${year}. Supported: ${MIN_JALALI_YEAR}-${MAX_JALALI_YEAR}.`,
    )
  }
}

function assertValidMonth(month: number): void {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid Jalali month: ${month}`)
  }
}