// Number of minutes in one day.
export const MINUTES_PER_DAY = 1440

// Milliseconds in one day (used only to convert between dates and day numbers).
const MS_PER_DAY = 86_400_000

// A time span on a single continuous minute scale.
export interface TimeRange {
  // First minute of the span (inclusive).
  start: number
  // Minute where the span ends (exclusive): the end itself is NOT part of
  // the span, so an appointment ending at 15:00 and one starting at 15:00
  // do not overlap.
  end: number
}

// The fields of an appointment that are needed to know when it happens.
// (A full Appointment from types.ts can be passed in directly.)
export interface AppointmentTime {
  date: string
  startMinute: number
  durationMinutes: number
}

// Converts a calendar date "YYYY-MM-DD" into a day number
// (days since 1970-01-01).
// The date is treated as a pure calendar date, with no time zone. Date.UTC
// is used on purpose: unlike local-time functions, it gives the same answer
// on every computer and is never affected by the user's time zone settings.
// Throws an Error if the text is not a real date (for example 2026-02-31),
// because silently accepting a wrong date would corrupt conflict checks.
export function dayNumberFromDate(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) {
    throw new Error(`Invalid date "${date}". Expected format YYYY-MM-DD.`)
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  const timestamp = Date.UTC(year, month - 1, day)

  // Date.UTC "rolls over" impossible dates (2026-02-31 becomes 2026-03-03),
  // so convert back and compare to detect them.
  const check = new Date(timestamp)
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid date "${date}": this day does not exist.`)
  }

  return timestamp / MS_PER_DAY
}

// Returns the date that is `days` days after `date` (use a negative number
// to go back). Example: addDays('2026-10-31', 1) -> '2026-11-01'.
// Used to find the previous and next day when checking appointments that
// run past midnight.
export function addDays(date: string, days: number): string {
  const timestamp = (dayNumberFromDate(date) + days) * MS_PER_DAY
  return new Date(timestamp).toISOString().slice(0, 10)
}

// Places an appointment on one continuous minute scale that does not reset
// at midnight: start = (day number x 1440) + startMinute.
// Because of this, an appointment that starts at 23:30 and lasts 60 minutes
// simply ends 60 minutes later, and can be compared directly with an
// appointment on the next day.
export function getAbsoluteRange(appointment: AppointmentTime): TimeRange {
  const start =
    dayNumberFromDate(appointment.date) * MINUTES_PER_DAY +
    appointment.startMinute
  return { start, end: start + appointment.durationMinutes }
}

// True if the two spans share any time. The end is exclusive, so spans that
// only touch at one point (A ends exactly when B starts) are NOT overlapping,
// which is allowed by the business rules.
export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.start < b.end && b.start < a.end
}