import { describe, expect, it } from 'vitest'
import { normalizePhone } from './phone'

describe('normalizePhone', () => {
  it('converts Persian digits to English digits', () => {
    expect(normalizePhone('۰۹۱۲۳۴۵۶۷۸۹')).toBe('09123456789')
  })

  it('converts Arabic-Indic digits to English digits', () => {
    expect(normalizePhone('٠٩١٢٣٤٥٦٧٨٩')).toBe('09123456789')
  })

  it('removes spaces, dashes, dots and parentheses', () => {
    expect(normalizePhone('0912 345-6789')).toBe('09123456789')
    expect(normalizePhone('(021) 1234.5678')).toBe('02112345678')
  })

  it('keeps a leading plus', () => {
    expect(normalizePhone('+98 912 345 6789')).toBe('+989123456789')
  })

  it('keeps a leading plus even after spaces or invisible marks', () => {
    expect(normalizePhone('   +98912')).toBe('+98912')
    expect(normalizePhone('\u200F+98 912')).toBe('+98912')
  })

  it('drops a plus that is not at the start', () => {
    expect(normalizePhone('0912+345')).toBe('0912345')
  })

  it('handles a mix of Persian and English digits', () => {
    expect(normalizePhone('۰۹12 ۳۴۵۶۷۸۹')).toBe('09123456789')
  })

  it('ignores invisible marks inside the number', () => {
    expect(normalizePhone('۰۹۱۲\u200C۳۴۵')).toBe('0912345')
    expect(normalizePhone('\u200F۰۹۱۲\u200E')).toBe('0912')
  })

  it('returns an empty text when there are no digits', () => {
    expect(normalizePhone('')).toBe('')
    expect(normalizePhone('   ')).toBe('')
    expect(normalizePhone('abc')).toBe('')
    expect(normalizePhone('+')).toBe('')
  })

  it('gives the same result when applied twice', () => {
    const once = normalizePhone('+۹۸ (۹۱۲) ۳۴۵-۶۷۸۹')
    expect(normalizePhone(once)).toBe(once)
  })
})