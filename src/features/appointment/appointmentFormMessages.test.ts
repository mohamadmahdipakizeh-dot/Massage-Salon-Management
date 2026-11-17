import { describe, expect, it } from 'vitest'
import {
  describeSaveFailure,
  getFormErrorMessage,
  SAVE_ERROR_MESSAGE,
} from './appointmentFormMessages'

describe('getFormErrorMessage', () => {
  it('returns a Persian message for every form error', () => {
    for (const code of [
      'customer_required',
      'start_required',
      'start_invalid',
      'duration_required',
      'duration_invalid',
    ] as const) {
      expect(getFormErrorMessage(code).length).toBeGreaterThan(0)
    }
  })
})

describe('describeSaveFailure', () => {
  it('puts a limit failure on the whole form, with the limit in Persian digits', () => {
    const result = describeSaveFailure({
      ok: false,
      error: 'rule_violation',
      violation: { reason: 'daily_limit_reached', limit: 20 },
    })
    expect(result.field).toBeNull()
    expect(result.message).toContain('۲۰')
  })

  it('puts a conflict on the whole form', () => {
    const result = describeSaveFailure({
      ok: false,
      error: 'rule_violation',
      violation: { reason: 'time_conflict', conflictingAppointmentId: 'x' },
    })
    expect(result.field).toBeNull()
    expect(result.message).toContain('تداخل')
  })

  it('puts invalid time values on their fields', () => {
    expect(
      describeSaveFailure({
        ok: false,
        error: 'rule_violation',
        violation: { reason: 'invalid_start_minute' },
      }).field,
    ).toBe('startTime')
    expect(
      describeSaveFailure({
        ok: false,
        error: 'rule_violation',
        violation: { reason: 'invalid_duration' },
      }).field,
    ).toBe('duration')
  })

  it('puts text-length failures on their fields', () => {
    expect(
      describeSaveFailure({ ok: false, error: 'massage_type_too_long' }).field,
    ).toBe('massageType')
    expect(
      describeSaveFailure({ ok: false, error: 'notes_too_long' }).field,
    ).toBe('notes')
  })

  it('puts new-customer field problems on the name and phone fields', () => {
    expect(
      describeSaveFailure({ ok: false, error: 'name_required' }).field,
    ).toBe('customerName')
    expect(
      describeSaveFailure({ ok: false, error: 'phone_required' }).field,
    ).toBe('customerPhone')
    const invalid = describeSaveFailure({ ok: false, error: 'phone_invalid' })
    expect(invalid.field).toBe('customerPhone')
    expect(invalid.message).toContain('۱۱ رقم')
  })

  it('puts a missing customer on the customer field', () => {
    expect(
      describeSaveFailure({ ok: false, error: 'customer_not_found' }).field,
    ).toBe('customer')
  })

  it('uses the general message for failures the dialog cannot cause', () => {
    for (const error of ['amount_invalid', 'reminder_invalid', 'not_found'] as const) {
      expect(describeSaveFailure({ ok: false, error })).toEqual({
        field: null,
        message: SAVE_ERROR_MESSAGE,
      })
    }
  })
})
