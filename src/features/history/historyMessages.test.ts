import { describe, expect, it } from 'vitest'
import { getResultCountText } from './historyMessages'

describe('getResultCountText', () => {
  it('uses Persian digits', () => {
    expect(getResultCountText(12, false)).toBe('۱۲ نوبت')
  })

  it('says "found" while a search is active', () => {
    expect(getResultCountText(3, true)).toBe('۳ نوبت پیدا شد')
  })
})
