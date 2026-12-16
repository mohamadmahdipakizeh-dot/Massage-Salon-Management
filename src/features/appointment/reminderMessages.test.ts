import { describe, expect, it } from 'vitest'
import { getReminderLabel, NO_REMINDER_LABEL } from './reminderMessages'

describe('getReminderLabel', () => {
  it('describes the two offered reminders', () => {
    expect(getReminderLabel(15)).toBe('15 دقیقه قبل')
    expect(getReminderLabel(60)).toBe('60 دقیقه قبل')
  })

  it('marks the old 30-minute reminder as legacy', () => {
    expect(getReminderLabel(30)).toBe('30 دقیقه قبل (قدیمی)')
  })

  it('describes a missing reminder', () => {
    expect(getReminderLabel(null)).toBe(NO_REMINDER_LABEL)
    expect(NO_REMINDER_LABEL).toBe('بدون یادآور')
  })
})
