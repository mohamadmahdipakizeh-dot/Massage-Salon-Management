import { describe, expect, it } from 'vitest'
import type { Appointment, AppointmentStatus } from '../../lib/db/types'
import {
  checkAppointmentRules,
  getDatesToCheck,
  occupiesTime,
  validateAppointmentTime,
} from './rules'
import type { AppointmentCandidate } from './rules'

// ===== Helpers =====

// Builds a saved appointment with default values, so each test only has to
// set the fields that matter for that test.
function makeAppointment(
  id: string,
  date: string,
  startMinute: number,
  durationMinutes: number,
  status: AppointmentStatus = 'reserved',
): Appointment {
  return {
    id,
    customerId: 'customer-1',
    date,
    startMinute,
    durationMinutes,
    status,
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 0,
    updatedAt: 0,
  }
}

// Builds the appointment we want to create (or edit, when `id` is given).
function makeCandidate(
  date: string,
  startMinute: number,
  durationMinutes: number,
  status: AppointmentStatus = 'reserved',
  id?: string,
): AppointmentCandidate {
  return { date, startMinute, durationMinutes, status, id }
}

// 20 appointments on the same day, one per hour from 00:00 to 19:00, each
// 30 minutes long. They never overlap each other, so the day is full only
// because of the daily limit. Tests use the free evening time (minute 1300,
// which is 21:40) for the extra appointment.
function makeFullDay(date: string): Appointment[] {
  return Array.from({ length: 20 }, (_, index) =>
    makeAppointment(`full-${index}`, date, index * 60, 30),
  )
}

const DAY = '2026-11-01'
const NEXT_DAY = '2026-11-02'

// ===== Tests =====

describe('occupiesTime', () => {
  it('is true for reserved and completed appointments', () => {
    expect(occupiesTime({ status: 'reserved' })).toBe(true)
    expect(occupiesTime({ status: 'completed' })).toBe(true)
  })

  it('is false for cancelled and no-show appointments', () => {
    expect(occupiesTime({ status: 'cancelled' })).toBe(false)
    expect(occupiesTime({ status: 'no_show' })).toBe(false)
  })
})

describe('validateAppointmentTime', () => {
  it('accepts a normal appointment', () => {
    expect(validateAppointmentTime(makeCandidate(DAY, 870, 60))).toEqual({
      ok: true,
    })
  })

  it('accepts the boundary values', () => {
    expect(validateAppointmentTime(makeCandidate(DAY, 0, 1))).toEqual({
      ok: true,
    })
    expect(validateAppointmentTime(makeCandidate(DAY, 1439, 1440))).toEqual({
      ok: true,
    })
  })

  it('rejects a date that does not exist', () => {
    expect(validateAppointmentTime(makeCandidate('2026-02-31', 0, 60))).toEqual(
      { ok: false, violation: { reason: 'invalid_date' } },
    )
  })

  it('rejects a start minute outside 0-1439 or not a whole number', () => {
    for (const startMinute of [-1, 1440, 1.5]) {
      expect(
        validateAppointmentTime(makeCandidate(DAY, startMinute, 60)),
      ).toEqual({ ok: false, violation: { reason: 'invalid_start_minute' } })
    }
  })

  it('rejects a duration outside 1-1440 or not a whole number', () => {
    for (const durationMinutes of [0, 1441, 30.5, Number.NaN]) {
      expect(
        validateAppointmentTime(makeCandidate(DAY, 600, durationMinutes)),
      ).toEqual({ ok: false, violation: { reason: 'invalid_duration' } })
    }
  })
})

describe('getDatesToCheck', () => {
  it('returns the previous day, the day itself and the next day', () => {
    expect(getDatesToCheck('2026-10-31')).toEqual([
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
    ])
  })
})

describe('checkAppointmentRules: time conflicts', () => {
  it('allows an appointment on an empty day', () => {
    expect(checkAppointmentRules(makeCandidate(DAY, 600, 60), [])).toEqual({
      ok: true,
    })
  })

  it('rejects an overlap on the same day and names the conflict', () => {
    const existing = [makeAppointment('a', DAY, 600, 60)]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 630, 60), existing),
    ).toEqual({
      ok: false,
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'a' },
    })
  })

  it('allows back-to-back appointments on both sides', () => {
    const existing = [makeAppointment('a', DAY, 600, 60)]
    // Starts exactly when 'a' ends (11:00).
    expect(
      checkAppointmentRules(makeCandidate(DAY, 660, 60), existing),
    ).toEqual({ ok: true })
    // Ends exactly when 'a' starts (10:00).
    expect(
      checkAppointmentRules(makeCandidate(DAY, 540, 60), existing),
    ).toEqual({ ok: true })
  })

  it('rejects an overlap with a previous-day appointment that runs past midnight', () => {
    // 23:30 for 60 minutes ends at 00:30 of the next day.
    const existing = [makeAppointment('late', DAY, 1410, 60)]
    expect(
      checkAppointmentRules(makeCandidate(NEXT_DAY, 15, 30), existing),
    ).toEqual({
      ok: false,
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'late' },
    })
  })

  it('allows touching exactly at 00:30 after a past-midnight appointment', () => {
    const existing = [makeAppointment('late', DAY, 1410, 60)]
    expect(
      checkAppointmentRules(makeCandidate(NEXT_DAY, 30, 30), existing),
    ).toEqual({ ok: true })
  })

  it('rejects a new late appointment that runs into a next-day appointment', () => {
    const existing = [makeAppointment('early', NEXT_DAY, 15, 30)]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 1410, 60), existing),
    ).toEqual({
      ok: false,
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'early' },
    })
  })

  it('reports the earliest conflict when there are several', () => {
    const existing = [
      makeAppointment('late', DAY, 800, 30),
      makeAppointment('early', DAY, 650, 30),
    ]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 600, 300), existing),
    ).toEqual({
      ok: false,
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'early' },
    })
  })

  it('detects a 1440-minute appointment reaching the next day', () => {
    const existing = [makeAppointment('n', NEXT_DAY, 1400, 10)]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 1439, 1440), existing),
    ).toEqual({
      ok: false,
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'n' },
    })
  })

  it('detects a 1440-minute appointment from the previous day', () => {
    const existing = [makeAppointment('p', DAY, 1439, 1440)]
    expect(
      checkAppointmentRules(makeCandidate(NEXT_DAY, 0, 10), existing),
    ).toEqual({
      ok: false,
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'p' },
    })
  })
})

describe('checkAppointmentRules: statuses', () => {
  it('ignores a cancelled appointment as if it never existed', () => {
    const existing = [makeAppointment('a', DAY, 600, 60, 'cancelled')]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 600, 60), existing),
    ).toEqual({ ok: true })
  })

  it('ignores a no-show appointment', () => {
    const existing = [makeAppointment('a', DAY, 600, 60, 'no_show')]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 600, 60), existing),
    ).toEqual({ ok: true })
  })

  it('still blocks time for a completed appointment', () => {
    const existing = [makeAppointment('a', DAY, 600, 60, 'completed')]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 600, 60), existing),
    ).toEqual({
      ok: false,
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'a' },
    })
  })

  it('always allows saving a cancelled appointment', () => {
    const existing = [makeAppointment('a', DAY, 600, 60)]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 600, 60, 'cancelled'), existing),
    ).toEqual({ ok: true })
  })

  it('always allows saving a no-show appointment, even on a full day', () => {
    expect(
      checkAppointmentRules(
        makeCandidate(DAY, 1300, 30, 'no_show'),
        makeFullDay(DAY),
      ),
    ).toEqual({ ok: true })
  })
})

describe('checkAppointmentRules: daily limit', () => {
  it('allows the 20th appointment of a day', () => {
    const nineteen = makeFullDay(DAY).slice(0, 19)
    expect(
      checkAppointmentRules(makeCandidate(DAY, 1300, 30), nineteen),
    ).toEqual({ ok: true })
  })

  it('rejects the 21st appointment of a day', () => {
    expect(
      checkAppointmentRules(makeCandidate(DAY, 1300, 30), makeFullDay(DAY)),
    ).toEqual({
      ok: false,
      violation: { reason: 'daily_limit_reached', limit: 20 },
    })
  })

  it('does not count a cancelled appointment toward the limit', () => {
    const existing = [
      ...makeFullDay(DAY).slice(0, 19),
      makeAppointment('cancelled-one', DAY, 1200, 30, 'cancelled'),
    ]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 1300, 30), existing),
    ).toEqual({ ok: true })
  })

  it('counts by start date only', () => {
    // The next day is full, but the new appointment starts on DAY.
    expect(
      checkAppointmentRules(
        makeCandidate(DAY, 1300, 30),
        makeFullDay(NEXT_DAY),
      ),
    ).toEqual({ ok: true })
  })

  it('reports the daily limit before a time conflict', () => {
    // Minute 0 overlaps 'full-0' too, but the limit reason wins.
    expect(
      checkAppointmentRules(makeCandidate(DAY, 0, 30), makeFullDay(DAY)),
    ).toEqual({
      ok: false,
      violation: { reason: 'daily_limit_reached', limit: 20 },
    })
  })
})

describe('checkAppointmentRules: editing', () => {
  it('does not treat the edited appointment as a conflict with itself', () => {
    const existing = [makeAppointment('a', DAY, 600, 60)]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 600, 60, 'reserved', 'a'), existing),
    ).toEqual({ ok: true })
  })

  it('allows editing an appointment of a full day', () => {
    // 'full-0' is one of the 20; editing it must not count it twice.
    expect(
      checkAppointmentRules(
        makeCandidate(DAY, 0, 30, 'reserved', 'full-0'),
        makeFullDay(DAY),
      ),
    ).toEqual({ ok: true })
  })

  it('rejects moving an appointment into a full day', () => {
    expect(
      checkAppointmentRules(
        makeCandidate(DAY, 1300, 30, 'reserved', 'moved-from-elsewhere'),
        makeFullDay(DAY),
      ),
    ).toEqual({
      ok: false,
      violation: { reason: 'daily_limit_reached', limit: 20 },
    })
  })

  it('checks a cancelled appointment again when it is set back to reserved', () => {
    const existing = [
      makeAppointment('a', DAY, 600, 60, 'cancelled'),
      makeAppointment('b', DAY, 630, 60),
    ]
    expect(
      checkAppointmentRules(makeCandidate(DAY, 600, 60, 'reserved', 'a'), existing),
    ).toEqual({
      ok: false,
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'b' },
    })
  })
})