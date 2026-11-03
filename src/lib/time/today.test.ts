import { describe, expect, it } from 'vitest'
import { getTodayInTehran } from './today'

// Tehran is UTC+03:30 all year (Iran no longer uses daylight saving time).
describe('getTodayInTehran', () => {
  it('returns the Tehran date for a normal moment', () => {
    expect(getTodayInTehran(new Date('2026-10-31T09:00:00Z'))).toBe(
      '2026-10-31',
    )
  })

  it('is still the same day one second before Tehran midnight', () => {
    // 20:29:59 UTC = 23:59:59 in Tehran.
    expect(getTodayInTehran(new Date('2026-10-31T20:29:59Z'))).toBe(
      '2026-10-31',
    )
  })

  it('becomes the next day exactly at Tehran midnight', () => {
    // 20:30:00 UTC = 00:00:00 the next day in Tehran.
    expect(getTodayInTehran(new Date('2026-10-31T20:30:00Z'))).toBe(
      '2026-11-01',
    )
  })

  it('differs from the UTC date while Tehran is already on the next day', () => {
    // The UTC date is still 2026-10-31, but it is 01:30 in Tehran.
    expect(getTodayInTehran(new Date('2026-10-31T22:00:00Z'))).toBe(
      '2026-11-01',
    )
  })

  it('uses the same +03:30 offset in summer', () => {
    expect(getTodayInTehran(new Date('2026-07-01T20:29:59Z'))).toBe(
      '2026-07-01',
    )
    expect(getTodayInTehran(new Date('2026-07-01T20:30:00Z'))).toBe(
      '2026-07-02',
    )
  })

  it('moves to the next year at Tehran midnight', () => {
    expect(getTodayInTehran(new Date('2026-12-31T20:30:00Z'))).toBe(
      '2027-01-01',
    )
  })

  it('returns a valid date text for the current moment', () => {
    expect(getTodayInTehran()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})