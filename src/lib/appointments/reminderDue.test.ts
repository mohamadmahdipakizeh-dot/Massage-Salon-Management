import { describe, expect, it } from 'vitest'
import type { Appointment } from '../db/types'
import {
  findDueReminders,
  getMinutesUntilStart,
  getNowAbsoluteMinute,
  getReminderKey,
  isReminderDue,
} from './reminderDue'
import type { ReminderCandidate } from './reminderDue'
import { dayNumberFromDate } from './time'

// The start of 2026-12-09 on the continuous minute scale.
const DAY = dayNumberFromDate('2026-12-09') * 1440

// An 18:00 (minute 1080) appointment with a 60-minute reminder: the reminder
// moment is DAY + 1020 (17:00).
function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'a1',
    customerId: 'c1',
    date: '2026-12-09',
    startMinute: 1080,
    durationMinutes: 60,
    status: 'reserved',
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 60,
    createdAt: 1,
    updatedAt: 2,
    ...overrides,
  }
}

function makeCandidate(
  overrides: Partial<Appointment> = {},
  customerName = 'سارا',
): ReminderCandidate {
  return { appointment: makeAppointment(overrides), customerName }
}

describe('getNowAbsoluteMinute', () => {
  it('uses Tehran time, not the time zone of the device', () => {
    // 07:00 UTC is 10:30 in Tehran (UTC+03:30).
    const now = new Date('2026-12-09T07:00:00Z')
    expect(getNowAbsoluteMinute(now)).toBe(DAY + 630)
  })

  it('moves to the next Tehran day after 20:30 UTC', () => {
    // 21:00 UTC is 00:30 of the next day in Tehran.
    const now = new Date('2026-12-09T21:00:00Z')
    expect(getNowAbsoluteMinute(now)).toBe(DAY + 1440 + 30)
  })
})

describe('getReminderKey', () => {
  it('changes when the start time or the reminder changes', () => {
    const base = getReminderKey(makeAppointment())
    expect(getReminderKey(makeAppointment({ startMinute: 1140 }))).not.toBe(base)
    expect(getReminderKey(makeAppointment({ reminderMinutes: 15 }))).not.toBe(base)
    expect(getReminderKey(makeAppointment({ date: '2026-12-10' }))).not.toBe(base)
  })

  it('starts with the date, so old keys can be cleaned by date', () => {
    expect(getReminderKey(makeAppointment()).startsWith('2026-12-09|')).toBe(true)
  })
})

describe('isReminderDue', () => {
  it('is false before the reminder moment', () => {
    expect(isReminderDue(makeAppointment(), DAY + 1019)).toBe(false)
  })

  it('is true from the reminder moment until the start', () => {
    expect(isReminderDue(makeAppointment(), DAY + 1020)).toBe(true)
    expect(isReminderDue(makeAppointment(), DAY + 1079)).toBe(true)
  })

  it('is false once the appointment has started', () => {
    expect(isReminderDue(makeAppointment(), DAY + 1080)).toBe(false)
    expect(isReminderDue(makeAppointment(), DAY + 1200)).toBe(false)
  })

  it('uses the 15-minute reminder moment', () => {
    const appointment = makeAppointment({ reminderMinutes: 15 })
    expect(isReminderDue(appointment, DAY + 1064)).toBe(false)
    expect(isReminderDue(appointment, DAY + 1065)).toBe(true)
  })

  it('still works for the legacy 30-minute reminder', () => {
    const appointment = makeAppointment({ reminderMinutes: 30 })
    expect(isReminderDue(appointment, DAY + 1049)).toBe(false)
    expect(isReminderDue(appointment, DAY + 1050)).toBe(true)
  })

  it('is false when the reminder is off', () => {
    expect(isReminderDue(makeAppointment({ reminderMinutes: null }), DAY + 1050)).toBe(
      false,
    )
  })

  it('is false for every status except reserved', () => {
    for (const status of ['completed', 'cancelled', 'no_show'] as const) {
      expect(isReminderDue(makeAppointment({ status }), DAY + 1050)).toBe(false)
    }
  })

  it('works across midnight: 00:30 tomorrow with a 60-minute reminder', () => {
    // The reminder moment is 23:30 of today (DAY + 1410).
    const appointment = makeAppointment({ date: '2026-12-10', startMinute: 30 })
    expect(isReminderDue(appointment, DAY + 1409)).toBe(false)
    expect(isReminderDue(appointment, DAY + 1410)).toBe(true)
    expect(isReminderDue(appointment, DAY + 1440 + 30)).toBe(false)
  })
})

describe('findDueReminders', () => {
  it('returns only the due reminders', () => {
    const due = makeCandidate({ id: 'due' })
    const early = makeCandidate({ id: 'early', startMinute: 1400 })
    const result = findDueReminders([due, early], DAY + 1050, new Set())
    expect(result.map((item) => item.appointment.id)).toEqual(['due'])
  })

  it('skips a reminder that was already shown', () => {
    const candidate = makeCandidate()
    const notified = new Set([getReminderKey(candidate.appointment)])
    expect(findDueReminders([candidate], DAY + 1050, notified)).toEqual([])
  })

  it('shows the reminder again after the appointment time was changed', () => {
    const before = makeAppointment()
    const notified = new Set([getReminderKey(before)])
    // The user moved the appointment from 18:00 to 18:30 (reminder at 17:30).
    const moved = makeCandidate({ startMinute: 1110 })
    expect(findDueReminders([moved], DAY + 1050, notified)).toHaveLength(1)
  })

  it('puts the earliest appointment first', () => {
    const later = makeCandidate({ id: 'later', startMinute: 1100 })
    const earlier = makeCandidate({ id: 'earlier', startMinute: 1080 })
    const result = findDueReminders([later, earlier], DAY + 1050, new Set())
    expect(result.map((item) => item.appointment.id)).toEqual(['earlier', 'later'])
  })

  it('keeps the customer name', () => {
    const result = findDueReminders(
      [makeCandidate({}, 'مریم')],
      DAY + 1050,
      new Set(),
    )
    expect(result[0]?.customerName).toBe('مریم')
  })
})

describe('getMinutesUntilStart', () => {
  it('counts the minutes to the start', () => {
    expect(getMinutesUntilStart(makeAppointment(), DAY + 1020)).toBe(60)
    expect(getMinutesUntilStart(makeAppointment(), DAY + 1070)).toBe(10)
  })

  it('is never negative', () => {
    expect(getMinutesUntilStart(makeAppointment(), DAY + 1200)).toBe(0)
  })
})
