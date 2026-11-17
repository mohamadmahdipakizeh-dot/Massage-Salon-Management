import { describe, expect, it } from 'vitest'
import {
  getDayCountLabel,
  getDayHeading,
  getSelectedDayLabel,
  PAYMENT_LABELS,
  STATUS_LABELS,
} from './appointmentMessages'

describe('labels', () => {
  it('has the approved Persian status labels', () => {
    expect(STATUS_LABELS).toEqual({
      reserved: 'رزرو شده',
      completed: 'انجام شده',
      cancelled: 'لغو شده',
      no_show: 'عدم حضور',
    })
  })

  it('has the approved Persian payment labels', () => {
    expect(PAYMENT_LABELS).toEqual({
      paid: 'پرداخت شده',
      unpaid: 'پرداخت نشده',
    })
  })
})

describe('getDayCountLabel', () => {
  it('writes the count out of the daily limit with Persian digits', () => {
    expect(getDayCountLabel(0)).toBe('۰ از ۲۰ نوبت')
    expect(getDayCountLabel(3)).toBe('۳ از ۲۰ نوبت')
    expect(getDayCountLabel(20)).toBe('۲۰ از ۲۰ نوبت')
  })
})

describe('getDayHeading and getSelectedDayLabel', () => {
  it('builds the heading of the day list', () => {
    expect(getDayHeading('چهارشنبه ۲۰ آبان ۱۴۰۵')).toBe(
      'نوبت‌های چهارشنبه ۲۰ آبان ۱۴۰۵',
    )
  })

  it('says "today" for today and "selected day" for another day', () => {
    expect(getSelectedDayLabel('چهارشنبه ۲۰ آبان ۱۴۰۵', true)).toBe(
      'امروز: چهارشنبه ۲۰ آبان ۱۴۰۵',
    )
    expect(getSelectedDayLabel('پنجشنبه ۲۱ آبان ۱۴۰۵', false)).toBe(
      'روز انتخاب‌شده: پنجشنبه ۲۱ آبان ۱۴۰۵',
    )
  })
})
