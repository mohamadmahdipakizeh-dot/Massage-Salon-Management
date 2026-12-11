import { describe, expect, it } from 'vitest'
import {
  addDaysToDate,
  getPeriodOf,
  listDatesInPeriod,
  shiftPeriod,
} from './reportPeriods'

describe('addDaysToDate', () => {
  it('moves forward and backward, across months and years', () => {
    expect(addDaysToDate('2026-12-09', 1)).toBe('2026-12-10')
    expect(addDaysToDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysToDate('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDaysToDate('2028-02-28', 1)).toBe('2028-02-29')
  })
})

describe('getPeriodOf', () => {
  it('a day is just that day', () => {
    expect(getPeriodOf('day', '2026-12-09')).toEqual({
      kind: 'day',
      start: '2026-12-09',
      end: '2026-12-09',
    })
  })

  it('a week runs from Saturday to Friday', () => {
    // 2026-12-09 is a Wednesday; its week is Sat 5 Dec - Fri 11 Dec.
    const week = { kind: 'week', start: '2026-12-05', end: '2026-12-11' }
    expect(getPeriodOf('week', '2026-12-09')).toEqual(week)
    // The Saturday and the Friday belong to the same week.
    expect(getPeriodOf('week', '2026-12-05')).toEqual(week)
    expect(getPeriodOf('week', '2026-12-11')).toEqual(week)
    // The next Saturday starts a new week.
    expect(getPeriodOf('week', '2026-12-12').start).toBe('2026-12-12')
  })

  it('a month is the whole Jalali month', () => {
    // Azar 1405 (30 days).
    expect(getPeriodOf('month', '2026-12-09')).toEqual({
      kind: 'month',
      start: '2026-11-22',
      end: '2026-12-21',
    })
    // Aban 1405 (30 days).
    expect(getPeriodOf('month', '2026-11-10')).toMatchObject({
      start: '2026-10-23',
      end: '2026-11-21',
    })
    // Farvardin 1405 (31 days).
    expect(getPeriodOf('month', '2026-04-01')).toMatchObject({
      start: '2026-03-21',
      end: '2026-04-20',
    })
  })

  it('knows the 30-day Esfand of a leap year (1403)', () => {
    const esfand = getPeriodOf('month', '2025-03-10')
    expect(esfand.end).toBe('2025-03-20')
    expect(listDatesInPeriod(esfand)).toHaveLength(30)
  })

  it('the first and last day of a month belong to that month', () => {
    expect(getPeriodOf('month', '2026-11-22').start).toBe('2026-11-22')
    expect(getPeriodOf('month', '2026-12-21').end).toBe('2026-12-21')
    expect(getPeriodOf('month', '2026-12-22').start).toBe('2026-12-22')
  })
})

describe('shiftPeriod', () => {
  it('moves a day by one day', () => {
    const day = getPeriodOf('day', '2026-12-09')
    expect(shiftPeriod(day, 1).start).toBe('2026-12-10')
    expect(shiftPeriod(day, -1).start).toBe('2026-12-08')
  })

  it('moves a week by seven days and stays Saturday to Friday', () => {
    const week = getPeriodOf('week', '2026-12-09')
    expect(shiftPeriod(week, 1)).toMatchObject({ start: '2026-12-12', end: '2026-12-18' })
    expect(shiftPeriod(week, -1)).toMatchObject({ start: '2026-11-28', end: '2026-12-04' })
  })

  it('moves a month by one Jalali month, whatever its length', () => {
    const azar = getPeriodOf('month', '2026-12-09')
    expect(shiftPeriod(azar, 1)).toMatchObject({ start: '2026-12-22', end: '2027-01-20' })
    expect(shiftPeriod(azar, -1)).toMatchObject({ start: '2026-10-23', end: '2026-11-21' })
    expect(shiftPeriod(azar, 2).start).toBe('2027-01-21')
  })

  it('crosses the end of a Jalali year', () => {
    const esfand = getPeriodOf('month', '2025-03-10')
    expect(shiftPeriod(esfand, 1)).toMatchObject({ start: '2025-03-21', end: '2025-04-20' })
    expect(shiftPeriod(shiftPeriod(esfand, 1), -1)).toEqual(esfand)
  })

  it('does not move with 0', () => {
    const azar = getPeriodOf('month', '2026-12-09')
    expect(shiftPeriod(azar, 0)).toEqual(azar)
  })
})

describe('listDatesInPeriod', () => {
  it('lists every date, both ends included', () => {
    expect(listDatesInPeriod(getPeriodOf('day', '2026-12-09'))).toEqual(['2026-12-09'])
    const week = listDatesInPeriod(getPeriodOf('week', '2026-12-09'))
    expect(week).toHaveLength(7)
    expect(week[0]).toBe('2026-12-05')
    expect(week[6]).toBe('2026-12-11')
  })
})

describe('months over several years', () => {
  it('every date is inside its month, months are 29-31 days and chain without gaps', () => {
    for (let date = '2024-01-01'; date <= '2028-12-31'; date = addDaysToDate(date, 1)) {
      const month = getPeriodOf('month', date)
      expect(month.start <= date && date <= month.end).toBe(true)

      const length = listDatesInPeriod(month).length
      expect(length >= 29 && length <= 31).toBe(true)

      // The next month starts the day after this one ends, and going back
      // returns to this month.
      const next = shiftPeriod(month, 1)
      expect(next.start).toBe(addDaysToDate(month.end, 1))
      expect(shiftPeriod(next, -1)).toEqual(month)
    }
  })
})
