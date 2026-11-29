import { describe, expect, it } from 'vitest'
import {
  CHANGE_ERROR_MESSAGE,
  describeChangeFailure,
  PAYMENT_ORDER,
  STATUS_ORDER,
} from './appointmentDetailsMessages'

describe('lists', () => {
  it('offers all four statuses and both payments exactly once', () => {
    expect([...STATUS_ORDER].sort()).toEqual([
      'cancelled',
      'completed',
      'no_show',
      'reserved',
    ])
    expect([...PAYMENT_ORDER].sort()).toEqual(['paid', 'unpaid'])
  })
})

describe('describeChangeFailure', () => {
  it('explains a full day with the limit in Persian digits', () => {
    const message = describeChangeFailure({
      ok: false,
      error: 'rule_violation',
      violation: { reason: 'daily_limit_reached', limit: 20 },
    })
    expect(message).toContain('ظرفیت')
    expect(message).toContain('۲۰')
  })

  it('explains a time conflict', () => {
    const message = describeChangeFailure({
      ok: false,
      error: 'rule_violation',
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'x' },
    })
    expect(message).toContain('تداخل')
  })

  it('explains a missing appointment', () => {
    expect(describeChangeFailure({ ok: false, error: 'not_found' })).toContain(
      'پیدا نمی‌شود',
    )
  })

  it('uses the general message for anything else', () => {
    expect(
      describeChangeFailure({
        ok: false,
        error: 'rule_violation',
        violation: { reason: 'invalid_duration' },
      }),
    ).toBe(CHANGE_ERROR_MESSAGE)
    expect(
      describeChangeFailure({ ok: false, error: 'customer_not_found' }),
    ).toBe(CHANGE_ERROR_MESSAGE)
  })
})
