import { describe, expect, it } from 'vitest'
import {
  describeDuplicateMatch,
  getAppointmentCountLabel,
  getCustomerErrorMessage,
  getDeleteBlockedMessage,
  getResultsCountLabel,
} from './messages'

describe('getCustomerErrorMessage', () => {
  it.each(['name_required', 'phone_required', 'phone_invalid', 'not_found'] as const)(
    'has a Persian message for %s',
    (code) => {
      const message = getCustomerErrorMessage(code)
      expect(message.length).toBeGreaterThan(0)
      // Contains at least one Persian letter.
      expect(/[\u0600-\u06FF]/.test(message)).toBe(true)
    },
  )
})

describe('describeDuplicateMatch', () => {
  it('describes the three possible matches', () => {
    expect(describeDuplicateMatch({ matchesPhone: true, matchesName: true })).toBe(
      'نام و شماره تماس یکسان',
    )
    expect(describeDuplicateMatch({ matchesPhone: true, matchesName: false })).toBe(
      'شماره تماس یکسان',
    )
    expect(describeDuplicateMatch({ matchesPhone: false, matchesName: true })).toBe(
      'نام یکسان',
    )
  })
})

describe('getDeleteBlockedMessage', () => {
  it('shows the number with Persian digits', () => {
    expect(getDeleteBlockedMessage(3)).toContain('۳')
    expect(getDeleteBlockedMessage(12)).toContain('۱۲')
  })
})

describe('getAppointmentCountLabel', () => {
  it('says "no appointments" for zero', () => {
    expect(getAppointmentCountLabel(0)).toBe('بدون نوبت')
  })

  it('shows the count with Persian digits', () => {
    expect(getAppointmentCountLabel(5)).toBe('۵ نوبت ثبت‌شده')
    expect(getAppointmentCountLabel(12)).toBe('۱۲ نوبت ثبت‌شده')
  })
})

describe('getResultsCountLabel', () => {
  it('shows only the total when not searching', () => {
    expect(getResultsCountLabel(24, 24, false)).toBe('۲۴ مشتری')
  })

  it('shows matches out of the total while searching', () => {
    expect(getResultsCountLabel(3, 24, true)).toBe('۳ نتیجه از ۲۴ مشتری')
    expect(getResultsCountLabel(0, 24, true)).toBe('۰ نتیجه از ۲۴ مشتری')
  })
})