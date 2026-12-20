import { describe, expect, it } from 'vitest'
import { getReminderText } from './reminderTexts'

describe('getReminderText', () => {
  it('writes the name, the time and the minutes left', () => {
    expect(
      getReminderText({
        customerName: 'سارا',
        startMinute: 1080,
        minutesUntil: 45,
        startsTomorrow: false,
      }),
    ).toBe('سارا: نوبت ساعت 18:00 (45 دقیقه دیگر)')
  })

  it('leaves the name out when it is unknown', () => {
    expect(
      getReminderText({
        customerName: '',
        startMinute: 545,
        minutesUntil: 15,
        startsTomorrow: false,
      }),
    ).toBe('نوبت ساعت 09:05 (15 دقیقه دیگر)')
  })

  it('says "tomorrow" for an appointment of the next day', () => {
    expect(
      getReminderText({
        customerName: '',
        startMinute: 30,
        minutesUntil: 50,
        startsTomorrow: true,
      }),
    ).toBe('نوبت ساعت 00:30 فردا (50 دقیقه دیگر)')
  })
})
