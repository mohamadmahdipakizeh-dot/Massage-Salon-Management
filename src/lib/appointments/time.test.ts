import { describe, expect, it } from 'vitest'
import {
  addDays,
  dayNumberFromDate,
  getAbsoluteRange,
  rangesOverlap,
} from './time'

describe('dayNumberFromDate', () => {
  it('returns 0 for 1970-01-01', () => {
    expect(dayNumberFromDate('1970-01-01')).toBe(0)
  })

  it('gives consecutive dates numbers that differ by exactly 1', () => {
    const difference =
      dayNumberFromDate('2026-11-02') - dayNumberFromDate('2026-11-01')
    expect(difference).toBe(1)
  })

  it('handles a leap day', () => {
    const difference =
      dayNumberFromDate('2028-03-01') - dayNumberFromDate('2028-02-29')
    expect(difference).toBe(1)
  })

  it('throws for text that is not a real date', () => {
    const badDates = [
      '2026-02-31',
      '2026-04-31',
      '2026-13-01',
      '2026-00-10',
      '2026-1-1',
      '0099-01-01',
      'abc',
      '',
    ]
    for (const badDate of badDates) {
      expect(() => dayNumberFromDate(badDate)).toThrow()
    }
  })
})

describe('addDays', () => {
  it('moves across a month boundary', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01')
  })

  it('moves backwards across a year boundary', () => {
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('knows February 29 exists in a leap year', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('skips February 29 in a non-leap year', () => {
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
  })

  it('returns the same date for 0 days', () => {
    expect(addDays('2026-11-01', 0)).toBe('2026-11-01')
  })
})

describe('getAbsoluteRange', () => {
  it('keeps the duration and start for an appointment inside one day', () => {
    // 14:30 is minute 870 of the day.
    const range = getAbsoluteRange({
      date: '2026-11-01',
      startMinute: 870,
      durationMinutes: 60,
    })
    expect(range.end - range.start).toBe(60)
    expect(range.start).toBe(dayNumberFromDate('2026-11-01') * 1440 + 870)
  })

  it('ends exactly at the start of the next day plus the spill-over', () => {
    // 23:30 + 60 minutes ends at 00:30 of the next day.
    const late = getAbsoluteRange({
      date: '2026-11-01',
      startMinute: 1410,
      durationMinutes: 60,
    })
    // The next day at 00:30 (minute 30) must start exactly where `late` ends.
    const nextDay = getAbsoluteRange({
      date: '2026-11-02',
      startMinute: 30,
      durationMinutes: 1,
    })
    expect(late.end).toBe(nextDay.start)
  })
})

describe('rangesOverlap', () => {
  const base = { start: 100, end: 160 }

  it('detects a partial overlap in both directions', () => {
    const other = { start: 150, end: 200 }
    expect(rangesOverlap(base, other)).toBe(true)
    expect(rangesOverlap(other, base)).toBe(true)
  })

  it('allows spans that only touch at an endpoint', () => {
    const after = { start: 160, end: 220 }
    const before = { start: 40, end: 100 }
    expect(rangesOverlap(base, after)).toBe(false)
    expect(rangesOverlap(after, base)).toBe(false)
    expect(rangesOverlap(base, before)).toBe(false)
  })

  it('detects one span fully inside another', () => {
    const inside = { start: 110, end: 120 }
    expect(rangesOverlap(base, inside)).toBe(true)
    expect(rangesOverlap(inside, base)).toBe(true)
  })

  it('detects identical spans', () => {
    expect(rangesOverlap(base, { ...base })).toBe(true)
  })

  it('detects an overlap across midnight', () => {
    // 23:30 for 60 minutes (until 00:30) vs next day 00:15 for 30 minutes.
    const late = getAbsoluteRange({
      date: '2026-11-01',
      startMinute: 1410,
      durationMinutes: 60,
    })
    const early = getAbsoluteRange({
      date: '2026-11-02',
      startMinute: 15,
      durationMinutes: 30,
    })
    expect(rangesOverlap(late, early)).toBe(true)
  })

  it('allows touching across midnight', () => {
    // The first one ends at 00:30; the second starts at exactly 00:30.
    const late = getAbsoluteRange({
      date: '2026-11-01',
      startMinute: 1410,
      durationMinutes: 60,
    })
    const early = getAbsoluteRange({
      date: '2026-11-02',
      startMinute: 30,
      durationMinutes: 30,
    })
    expect(rangesOverlap(late, early)).toBe(false)
  })
})