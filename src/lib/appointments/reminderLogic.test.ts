import { describe, expect, it } from 'vitest'
import { dayNumberFromDate } from './time'
import {
  SELECTABLE_REMINDER_MINUTES,
  getReminderAbsoluteMinute,
  getReminderTime,
  isLegacyReminder,
  needsCalendarNoticeForEdit,
  needsCalendarNoticeForStatusChange,
} from './reminderLogic'

describe('SELECTABLE_REMINDER_MINUTES and isLegacyReminder', () => {
  it('offers only 15 and 60 minutes', () => {
    expect(SELECTABLE_REMINDER_MINUTES).toEqual([15, 60])
  })

  it('treats only 30 as a legacy value', () => {
    expect(isLegacyReminder(30)).toBe(true)
    expect(isLegacyReminder(15)).toBe(false)
    expect(isLegacyReminder(60)).toBe(false)
    expect(isLegacyReminder(null)).toBe(false)
  })
})

describe('getReminderTime', () => {
  // 18:00 = minute 1080.
  const base = { date: '2026-11-05', startMinute: 1080, durationMinutes: 60 }

  it('gives 17:00 for a 60-minute reminder', () => {
    expect(getReminderTime({ ...base, reminderMinutes: 60 })).toEqual({
      date: '2026-11-05',
      minute: 1020,
    })
  })

  it('gives 17:45 for a 15-minute reminder', () => {
    expect(getReminderTime({ ...base, reminderMinutes: 15 })).toEqual({
      date: '2026-11-05',
      minute: 1065,
    })
  })

  it('still works for the legacy 30-minute value', () => {
    expect(getReminderTime({ ...base, reminderMinutes: 30 })).toEqual({
      date: '2026-11-05',
      minute: 1050,
    })
  })

  it('returns null when the reminder is off', () => {
    expect(getReminderTime({ ...base, reminderMinutes: null })).toBeNull()
    expect(getReminderAbsoluteMinute({ ...base, reminderMinutes: null })).toBeNull()
  })

  it('moves to the previous day when the reminder is before midnight', () => {
    // 00:30 with a 60-minute reminder -> 23:30 of the day before.
    expect(
      getReminderTime({
        date: '2026-11-05',
        startMinute: 30,
        durationMinutes: 60,
        reminderMinutes: 60,
      }),
    ).toEqual({ date: '2026-11-04', minute: 1410 })
  })

  it('crosses a month border', () => {
    expect(
      getReminderTime({
        date: '2026-12-01',
        startMinute: 30,
        durationMinutes: 60,
        reminderMinutes: 60,
      }),
    ).toEqual({ date: '2026-11-30', minute: 1410 })
  })

  it('handles a reminder that lands exactly on midnight', () => {
    expect(
      getReminderTime({
        date: '2026-11-05',
        startMinute: 60,
        durationMinutes: 30,
        reminderMinutes: 60,
      }),
    ).toEqual({ date: '2026-11-05', minute: 0 })
  })

  it('handles a 15-minute reminder for an appointment at 00:00', () => {
    expect(
      getReminderTime({
        date: '2026-11-05',
        startMinute: 0,
        durationMinutes: 30,
        reminderMinutes: 15,
      }),
    ).toEqual({ date: '2026-11-04', minute: 1425 })
  })
})

describe('getReminderAbsoluteMinute', () => {
  it('uses the same minute scale as time.ts', () => {
    const result = getReminderAbsoluteMinute({
      date: '2026-11-05',
      startMinute: 1080,
      durationMinutes: 60,
      reminderMinutes: 60,
    })
    expect(result).toBe(dayNumberFromDate('2026-11-05') * 1440 + 1020)
  })
})

describe('needsCalendarNoticeForStatusChange', () => {
  it('is true when a reserved appointment with a reminder is cancelled', () => {
    expect(
      needsCalendarNoticeForStatusChange(
        { status: 'reserved', reminderMinutes: 60 },
        'cancelled',
      ),
    ).toBe(true)
  })

  it('is true for no-show as well', () => {
    expect(
      needsCalendarNoticeForStatusChange(
        { status: 'reserved', reminderMinutes: 15 },
        'no_show',
      ),
    ).toBe(true)
  })

  it('is false when the reminder is off', () => {
    expect(
      needsCalendarNoticeForStatusChange(
        { status: 'reserved', reminderMinutes: null },
        'cancelled',
      ),
    ).toBe(false)
  })

  it('is false for statuses other than cancelled and no-show', () => {
    expect(
      needsCalendarNoticeForStatusChange(
        { status: 'reserved', reminderMinutes: 60 },
        'completed',
      ),
    ).toBe(false)
    expect(
      needsCalendarNoticeForStatusChange(
        { status: 'cancelled', reminderMinutes: 60 },
        'reserved',
      ),
    ).toBe(false)
  })

  it('is false when the appointment was already cancelled or no-show', () => {
    expect(
      needsCalendarNoticeForStatusChange(
        { status: 'cancelled', reminderMinutes: 60 },
        'no_show',
      ),
    ).toBe(false)
  })
})

describe('needsCalendarNoticeForEdit', () => {
  const before = {
    status: 'reserved' as const,
    reminderMinutes: 60 as const,
    date: '2026-11-05',
    startMinute: 1080,
    durationMinutes: 60,
  }

  it('is true when the date changes', () => {
    expect(
      needsCalendarNoticeForEdit(before, {
        date: '2026-11-06',
        startMinute: 1080,
        durationMinutes: 60,
      }),
    ).toBe(true)
  })

  it('is true when the start time changes', () => {
    expect(
      needsCalendarNoticeForEdit(before, {
        date: '2026-11-05',
        startMinute: 1140,
        durationMinutes: 60,
      }),
    ).toBe(true)
  })

  it('is true when the duration changes', () => {
    expect(
      needsCalendarNoticeForEdit(before, {
        date: '2026-11-05',
        startMinute: 1080,
        durationMinutes: 90,
      }),
    ).toBe(true)
  })

  it('is false when only other details change (time stays the same)', () => {
    expect(
      needsCalendarNoticeForEdit(before, {
        date: '2026-11-05',
        startMinute: 1080,
        durationMinutes: 60,
      }),
    ).toBe(false)
  })

  it('is false when the reminder was off before the edit', () => {
    expect(
      needsCalendarNoticeForEdit(
        { ...before, reminderMinutes: null },
        { date: '2026-11-06', startMinute: 1080, durationMinutes: 60 },
      ),
    ).toBe(false)
  })

  it('is false for a cancelled appointment', () => {
    expect(
      needsCalendarNoticeForEdit(
        { ...before, status: 'cancelled' },
        { date: '2026-11-06', startMinute: 1080, durationMinutes: 60 },
      ),
    ).toBe(false)
  })
})
