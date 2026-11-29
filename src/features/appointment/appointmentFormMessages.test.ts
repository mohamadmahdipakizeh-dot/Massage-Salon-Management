import { describe, expect, it } from 'vitest'
import {
  describeSaveFailure,
  getAmountErrorMessage,
  getFormErrorMessage,
  messagesFromFormErrors,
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

  it('puts an invalid amount on the amount field', () => {
    expect(describeSaveFailure({ ok: false, error: 'amount_invalid' }).field).toBe(
      'amount',
    )
  })

  it('explains a missing appointment on the whole form', () => {
    const result = describeSaveFailure({ ok: false, error: 'not_found' })
    expect(result.field).toBeNull()
    expect(result.message).toContain('پیدا نمی‌شود')
  })

  it('uses the general message for a reminder the forms cannot send', () => {
    expect(describeSaveFailure({ ok: false, error: 'reminder_invalid' })).toEqual({
      field: null,
      message: SAVE_ERROR_MESSAGE,
    })
  })
})

describe('getAmountErrorMessage', () => {
  it('returns a message for each amount error', () => {
    expect(getAmountErrorMessage('amount_required')).toContain('0')
    expect(getAmountErrorMessage('amount_invalid')).toContain('عدد صحیح')
  })
})

describe('messagesFromFormErrors', () => {
  it('returns no messages when there are no errors', () => {
    expect(messagesFromFormErrors({})).toEqual({})
  })

  it('maps every error to its field', () => {
    const messages = messagesFromFormErrors({
      customer: 'customer_required',
      startTime: 'start_invalid',
      duration: 'duration_required',
    })
    expect(Object.keys(messages).sort()).toEqual(['customer', 'duration', 'startTime'])
    expect(messages.customer).toBe(getFormErrorMessage('customer_required'))
  })
})
