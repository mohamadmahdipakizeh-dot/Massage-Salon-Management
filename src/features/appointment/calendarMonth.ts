import {
  getJalaliMonthLength,
  gregorianToJalali,
  shiftJalaliMonth,
} from '../../lib/time/jalali'

// Small helpers about "which Jalali month does a calendar show". They are
// shared by the Appointments page and by the date picker inside the New
// Appointment dialog, so both calendars behave the same.

// The Jalali month shown by a calendar.
export interface ShownMonth {
  year: number
  month: number
}

// The month that contains a stored date ("YYYY-MM-DD").
export function getShownMonthOf(date: string): ShownMonth {
  const { year, month } = gregorianToJalali(date)
  return { year, month }
}

// True when a calendar can move by `monthsToAdd` months without leaving the
// years the Jalali code supports (1300-1500). The arrows are disabled
// otherwise.
export function canShiftMonth(shown: ShownMonth, monthsToAdd: number): boolean {
  try {
    const target = shiftJalaliMonth(shown.year, shown.month, monthsToAdd)
    // Throws for a year outside the supported range.
    getJalaliMonthLength(target.year, target.month)
    return true
  } catch {
    return false
  }
}
