import { describe, expect, it } from 'vitest'
import { addDays } from '../appointments/time'
import {
  MAX_JALALI_YEAR,
  MIN_JALALI_YEAR,
  buildJalaliMonthGrid,
  formatJalaliLongDate,
  formatJalaliMonthTitle,
  getJalaliMonthLength,
  getJalaliMonthName,
  getJalaliMonthRange,
  getWeekdayIndex,
  gregorianToJalali,
  isJalaliLeapYear,
  jalaliToGregorian,
  shiftJalaliMonth,
} from './jalali'

// The browser's own Persian calendar, used as an independent reference.
const intlFormatter = new Intl.DateTimeFormat('en-US', {
  calendar: 'persian',
  numberingSystem: 'latn',
  timeZone: 'UTC',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
})

function jalaliFromIntl(date: string) {
  const parts = intlFormatter.formatToParts(new Date(`${date}T00:00:00Z`))
  const pick = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value)
  return { year: pick('year'), month: pick('month'), day: pick('day') }
}

describe('isJalaliLeapYear', () => {
  it('knows the leap years around the present', () => {
    expect(isJalaliLeapYear(1399)).toBe(true)
    expect(isJalaliLeapYear(1403)).toBe(true)
    expect(isJalaliLeapYear(1408)).toBe(true)
  })

  it('knows the common years around the present', () => {
    expect(isJalaliLeapYear(1400)).toBe(false)
    expect(isJalaliLeapYear(1401)).toBe(false)
    expect(isJalaliLeapYear(1402)).toBe(false)
    expect(isJalaliLeapYear(1404)).toBe(false)
    expect(isJalaliLeapYear(1405)).toBe(false)
  })
})

describe('getJalaliMonthLength', () => {
  it('gives 31, 30 and 29/30 days by month', () => {
    expect(getJalaliMonthLength(1405, 1)).toBe(31)
    expect(getJalaliMonthLength(1405, 6)).toBe(31)
    expect(getJalaliMonthLength(1405, 7)).toBe(30)
    expect(getJalaliMonthLength(1405, 11)).toBe(30)
    expect(getJalaliMonthLength(1405, 12)).toBe(29)
    expect(getJalaliMonthLength(1403, 12)).toBe(30)
  })

  it('rejects an invalid month or an unsupported year', () => {
    expect(() => getJalaliMonthLength(1405, 0)).toThrow(RangeError)
    expect(() => getJalaliMonthLength(1405, 13)).toThrow(RangeError)
    expect(() => getJalaliMonthLength(MIN_JALALI_YEAR - 1, 1)).toThrow(RangeError)
    expect(() => getJalaliMonthLength(MAX_JALALI_YEAR + 1, 1)).toThrow(RangeError)
  })
})

describe('gregorianToJalali and jalaliToGregorian', () => {
  it('converts known dates', () => {
    expect(gregorianToJalali('2021-03-21')).toEqual({ year: 1400, month: 1, day: 1 })
    expect(gregorianToJalali('2024-03-20')).toEqual({ year: 1403, month: 1, day: 1 })
    expect(jalaliToGregorian({ year: 1400, month: 1, day: 1 })).toBe('2021-03-21')
    expect(jalaliToGregorian({ year: 1403, month: 12, day: 30 })).toBe('2025-03-20')
  })

  it('handles the end of a common year and the start of the next', () => {
    expect(jalaliToGregorian({ year: 1404, month: 12, day: 29 })).toBe('2026-03-20')
    expect(jalaliToGregorian({ year: 1405, month: 1, day: 1 })).toBe('2026-03-21')
    expect(gregorianToJalali('2026-03-20')).toEqual({ year: 1404, month: 12, day: 29 })
    expect(gregorianToJalali('2026-03-21')).toEqual({ year: 1405, month: 1, day: 1 })
  })

  it('rejects days that do not exist', () => {
    expect(() => jalaliToGregorian({ year: 1405, month: 12, day: 30 })).toThrow(RangeError)
    expect(() => jalaliToGregorian({ year: 1405, month: 7, day: 31 })).toThrow(RangeError)
    expect(() => jalaliToGregorian({ year: 1405, month: 1, day: 0 })).toThrow(RangeError)
  })

  it('rejects text that is not a real date', () => {
    expect(() => gregorianToJalali('2026-02-30')).toThrow()
    expect(() => gregorianToJalali('not-a-date')).toThrow()
  })

  it('rejects dates outside the supported years', () => {
    expect(() => gregorianToJalali('1900-01-01')).toThrow(RangeError)
    expect(() => gregorianToJalali('2200-01-01')).toThrow(RangeError)
  })

  // Every day of the years 1380-1450 must match the browser's calendar, and
  // converting back must return the same stored date.
  it('matches the browser calendar for every day of 1380-1450', () => {
    const first = jalaliToGregorian({ year: 1380, month: 1, day: 1 })
    const last = jalaliToGregorian({ year: 1450, month: 12, day: 29 })
    let date = first
    let checked = 0
    while (date <= last) {
      const expected = jalaliFromIntl(date)
      const actual = gregorianToJalali(date)
      if (
        actual.year !== expected.year ||
        actual.month !== expected.month ||
        actual.day !== expected.day
      ) {
        throw new Error(
          `Mismatch on ${date}: ours ${JSON.stringify(actual)}, Intl ${JSON.stringify(expected)}`,
        )
      }
      if (jalaliToGregorian(actual) !== date) {
        throw new Error(`Round trip failed on ${date}`)
      }
      checked += 1
      date = addDays(date, 1)
    }
    // About 71 years of days were compared.
    expect(checked).toBeGreaterThan(25000)
  })
})

describe('getWeekdayIndex', () => {
  it('counts the week from Saturday', () => {
    expect(getWeekdayIndex('2026-11-07')).toBe(0) // Saturday
    expect(getWeekdayIndex('2026-11-08')).toBe(1) // Sunday
    expect(getWeekdayIndex('2026-11-11')).toBe(4) // Wednesday
    expect(getWeekdayIndex('2026-11-13')).toBe(6) // Friday
    expect(getWeekdayIndex('1970-01-01')).toBe(5) // Thursday
  })
})

describe('shiftJalaliMonth', () => {
  it('moves inside a year', () => {
    expect(shiftJalaliMonth(1405, 5, 1)).toEqual({ year: 1405, month: 6 })
    expect(shiftJalaliMonth(1405, 5, -1)).toEqual({ year: 1405, month: 4 })
  })

  it('crosses year borders', () => {
    expect(shiftJalaliMonth(1405, 12, 1)).toEqual({ year: 1406, month: 1 })
    expect(shiftJalaliMonth(1405, 1, -1)).toEqual({ year: 1404, month: 12 })
    expect(shiftJalaliMonth(1405, 8, 14)).toEqual({ year: 1406, month: 10 })
  })
})

describe('formatting', () => {
  it('names months and formats titles with Persian digits', () => {
    expect(getJalaliMonthName(5)).toBe('مرداد')
    expect(getJalaliMonthName(8)).toBe('آبان')
    expect(formatJalaliMonthTitle(1405, 5)).toBe('مرداد ۱۴۰۵')
  })

  it('formats a long date with the weekday', () => {
    // 2026-11-11 is a Wednesday, 20 Aban 1405.
    expect(formatJalaliLongDate('2026-11-11')).toBe('چهارشنبه ۲۰ آبان ۱۴۰۵')
  })
})

describe('getJalaliMonthRange', () => {
  it('returns the first and last day as stored dates', () => {
    expect(getJalaliMonthRange(1405, 8)).toEqual({
      start: '2026-10-23',
      end: '2026-11-21',
    })
  })
})

describe('buildJalaliMonthGrid', () => {
  it('builds full weeks with every day of the month once', () => {
    const grid = buildJalaliMonthGrid(1405, 8)
    for (const week of grid) {
      expect(week.length).toBe(7)
    }
    const days = grid.flat().filter((cell) => cell !== null)
    expect(days.length).toBe(30)
    expect(days[0]).toEqual({ day: 1, date: '2026-10-23' })
    expect(days[29]).toEqual({ day: 30, date: '2026-11-21' })
  })

  it('puts each day in the column of its weekday (Saturday first)', () => {
    // 1 Aban 1405 = 2026-10-23, a Friday: six empty cells, then the 1st.
    const grid = buildJalaliMonthGrid(1405, 8)
    const firstWeek = grid[0] ?? []
    expect(firstWeek.slice(0, 6).every((cell) => cell === null)).toBe(true)
    expect(firstWeek[6]).toEqual({ day: 1, date: '2026-10-23' })

    for (const week of grid) {
      week.forEach((cell, column) => {
        if (cell !== null) {
          expect(getWeekdayIndex(cell.date)).toBe(column)
        }
      })
    }
  })

  it('handles the 29-day month of a common year', () => {
    // Esfand 1405 has 29 days.
    const grid = buildJalaliMonthGrid(1405, 12)
    const days = grid.flat().filter((cell) => cell !== null)
    expect(days.length).toBe(29)
    for (const week of grid) {
      expect(week.length).toBe(7)
    }
  })
})
