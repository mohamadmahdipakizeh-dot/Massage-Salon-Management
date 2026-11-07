import { dayNumberFromDate, MINUTES_PER_DAY } from '../appointments/time'

// Display helpers for digits, clock times and Jalali (Persian) dates.
// They only produce text for the screen; stored data never changes
// (dates stay "YYYY-MM-DD" Gregorian, times stay minutes after midnight).

// ===== Digits =====

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']

// Replaces English digits (0-9) with Persian digits (۰-۹) in a text or number.
// Everything else (letters, slashes, already-Persian digits) is left as it is.
export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit)
}

// ===== Clock time =====

// Turns "minutes after midnight" into "HH:mm" with English digits
// (the approved format for times), for example 600 -> "10:00".
// Values of 1440 or more wrap around, so the end of an appointment that runs
// past midnight reads naturally: 1500 -> "01:00" (the next day).
export function formatTime(minuteOfDay: number): string {
  if (!Number.isInteger(minuteOfDay) || minuteOfDay < 0) {
    throw new RangeError(`Invalid minute of day: ${minuteOfDay}`)
  }
  const wrapped = minuteOfDay % MINUTES_PER_DAY
  const hours = String(Math.floor(wrapped / 60)).padStart(2, '0')
  const minutes = String(wrapped % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

// ===== Jalali date =====

// Formats a Gregorian date with the Persian calendar, using the browser's
// built-in Intl (no library). English digits and a fixed UTC time zone are
// requested so the result does not depend on the device settings.
const jalaliFormatter = new Intl.DateTimeFormat('en-US', {
  calendar: 'persian',
  numberingSystem: 'latn',
  timeZone: 'UTC',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Converts a stored date ("YYYY-MM-DD", Gregorian) into a Jalali date text
// like "1405/08/12" (English digits). Use toPersianDigits on the result when
// Persian digits are wanted. Throws if the date is not a real calendar date.
export function formatJalaliDate(date: string): string {
  // Validates the format and that the day really exists (throws otherwise).
  dayNumberFromDate(date)

  const parts = jalaliFormatter.formatToParts(new Date(`${date}T00:00:00Z`))
  // The formatter also returns separators and an era ("AP"); only these
  // three parts are needed.
  const pick = (type: string) => parts.find((part) => part.type === type)?.value
  const year = pick('year')
  const month = pick('month')
  const day = pick('day')
  if (!year || !month || !day) {
    throw new Error(`Could not format the date "${date}" with the Persian calendar.`)
  }
  return `${year}/${month}/${day}`
}