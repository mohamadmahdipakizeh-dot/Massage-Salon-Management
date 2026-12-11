import { describe, expect, it } from 'vitest'
import { getPeriodOf } from '../../lib/reports/reportPeriods'
import {
  formatAmount,
  formatCount,
  formatJalaliDayNumber,
  formatShortJalaliDate,
  getChartPointText,
  getLostHint,
  getPeriodTitle,
} from './reportsMessages'

describe('getPeriodTitle', () => {
  it('writes a day with its weekday', () => {
    expect(getPeriodTitle(getPeriodOf('day', '2026-12-09'))).toBe('چهارشنبه ۱۸ آذر ۱۴۰۵')
  })

  it('writes a week as "from to"', () => {
    expect(getPeriodTitle(getPeriodOf('week', '2026-12-09'))).toBe('۱۴ آذر تا ۲۰ آذر ۱۴۰۵')
  })

  it('writes a month with its name and year', () => {
    expect(getPeriodTitle(getPeriodOf('month', '2026-12-09'))).toBe('آذر ۱۴۰۵')
  })
})

describe('Jalali helpers', () => {
  it('writes short dates and day numbers', () => {
    expect(formatShortJalaliDate('2026-12-09')).toBe('۱۸ آذر')
    expect(formatJalaliDayNumber('2026-12-09')).toBe('۱۸')
  })
})

describe('numbers', () => {
  it('uses Persian digits for counts and English digits for money', () => {
    expect(formatCount(12)).toBe('۱۲')
    expect(formatAmount(1500000)).toBe('1,500,000')
    expect(formatAmount(0)).toBe('0')
  })

  it('writes the lost-appointments hint', () => {
    expect(getLostHint(2, 1)).toBe('لغو: ۲، عدم‌حضور: ۱')
  })

  it('writes the text of a chart point', () => {
    expect(getChartPointText('2026-12-09', 1500000)).toBe('۱۸ آذر: 1,500,000 تومان')
  })
})
