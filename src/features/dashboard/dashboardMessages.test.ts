import { describe, expect, it } from 'vitest'
import { formatCount, getDashboardSubtitle } from './dashboardMessages'

describe('getDashboardSubtitle', () => {
  it('starts with "امروز" and shows the Jalali date', () => {
    // 2026-12-09 is Wednesday, 18 Azar 1405.
    const text = getDashboardSubtitle('2026-12-09')
    expect(text).toMatch(/^امروز، /)
    expect(text).toContain('چهارشنبه')
    expect(text).toContain('۱۸')
    expect(text).toContain('۱۴۰۵')
  })
})

describe('formatCount', () => {
  it('uses Persian digits', () => {
    expect(formatCount(0)).toBe('۰')
    expect(formatCount(12)).toBe('۱۲')
  })
})
