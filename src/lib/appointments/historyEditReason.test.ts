import { describe, expect, it } from 'vitest'
import {
  MAX_EDIT_REASON_LENGTH,
  MIN_EDIT_REASON_LENGTH,
  cleanEditReason,
  isEditReasonError,
} from './historyEditReason'

describe('cleanEditReason', () => {
  it('accepts a normal reason', () => {
    expect(cleanEditReason('پرداخت نقدی بعداً دریافت شد')).toEqual({
      ok: true,
      value: 'پرداخت نقدی بعداً دریافت شد',
    })
  })

  it('trims and collapses spaces and line breaks', () => {
    expect(cleanEditReason('  اشتباه   در\n\nثبت  ')).toEqual({ ok: true, value: 'اشتباه در ثبت' })
  })

  it('removes invisible direction marks but keeps the zero-width non-joiner', () => {
    const result = cleanEditReason('‏می‌خواهم‎')
    expect(result).toEqual({ ok: true, value: 'می‌خواهم' })
  })

  it.each(['', '   ', '\n\t', '‏‎'])('requires a reason: "%s"', (text) => {
    expect(cleanEditReason(text)).toEqual({ ok: false, error: 'edit_reason_required' })
  })

  it('rejects a reason that is too short', () => {
    expect(cleanEditReason('ab')).toEqual({ ok: false, error: 'edit_reason_too_short' })
    expect(cleanEditReason('a'.repeat(MIN_EDIT_REASON_LENGTH)).ok).toBe(true)
  })

  it('rejects a reason that is too long', () => {
    expect(cleanEditReason('a'.repeat(MAX_EDIT_REASON_LENGTH)).ok).toBe(true)
    expect(cleanEditReason('a'.repeat(MAX_EDIT_REASON_LENGTH + 1))).toEqual({
      ok: false,
      error: 'edit_reason_too_long',
    })
  })
})

describe('isEditReasonError', () => {
  it('recognizes the three reason codes', () => {
    expect(isEditReasonError({ ok: false, error: 'edit_reason_required' })).toBe(true)
    expect(isEditReasonError({ ok: false, error: 'edit_reason_too_short' })).toBe(true)
    expect(isEditReasonError({ ok: false, error: 'edit_reason_too_long' })).toBe(true)
  })

  it('does not take appointment errors for reason errors', () => {
    expect(isEditReasonError({ ok: false, error: 'not_found' })).toBe(false)
    expect(isEditReasonError({ ok: false, error: 'rule_violation' })).toBe(false)
  })
})
