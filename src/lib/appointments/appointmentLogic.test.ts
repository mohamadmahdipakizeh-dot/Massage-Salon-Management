import { describe, expect, it } from 'vitest'
import {
  cleanAppointmentDetails,
  DEFAULT_REMINDER_MINUTES,
  MAX_MASSAGE_TYPE_LENGTH,
  MAX_NOTES_LENGTH,
  statusChangeNeedsRuleCheck,
} from './appointmentLogic'

describe('cleanAppointmentDetails', () => {
  it('accepts valid details', () => {
    const result = cleanAppointmentDetails({
      massageType: 'ماساژ سوئدی',
      amountToman: 450000,
      reminderMinutes: 60,
    })
    expect(result).toEqual({
      ok: true,
      value: {
        massageType: 'ماساژ سوئدی',
        notes: null,
        amountToman: 450000,
        reminderMinutes: 60,
      },
    })
  })

  it('uses the default reminder when none is given', () => {
    const result = cleanAppointmentDetails({ amountToman: 0 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.reminderMinutes).toBe(DEFAULT_REMINDER_MINUTES)
    expect(DEFAULT_REMINDER_MINUTES).toBe(60)
  })

  it('keeps null as "reminder off"', () => {
    const result = cleanAppointmentDetails({ amountToman: 0, reminderMinutes: null })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.reminderMinutes).toBeNull()
  })

  // 30 is a legacy value: it must stay valid so old appointments can be edited.
  it.each([15, 30, 60])('accepts reminder %i', (minutes) => {
    const result = cleanAppointmentDetails({ amountToman: 0, reminderMinutes: minutes })
    expect(result.ok).toBe(true)
  })

  it.each([0, 10, 45, 90, -30, NaN])('rejects reminder %s', (minutes) => {
    const result = cleanAppointmentDetails({ amountToman: 0, reminderMinutes: minutes })
    expect(result).toEqual({ ok: false, error: 'reminder_invalid' })
  })

  it('trims the massage type and collapses extra spaces', () => {
    const result = cleanAppointmentDetails({
      massageType: '  ماساژ   سنگ \n گرم  ',
      amountToman: 0,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.massageType).toBe('ماساژ سنگ گرم')
  })

  it('removes invisible direction marks but keeps the zero-width non-joiner', () => {
    const result = cleanAppointmentDetails({
      massageType: '‏ماساژ‎ می‌خواهم',
      amountToman: 0,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.massageType).toBe('ماساژ می‌خواهم')
  })

  it('treats an empty or blank massage type as not set (null)', () => {
    for (const massageType of [undefined, '', '   ', '‏']) {
      const result = cleanAppointmentDetails({ massageType, amountToman: 0 })
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.value.massageType).toBeNull()
    }
  })

  it('accepts a massage type of exactly the maximum length', () => {
    const result = cleanAppointmentDetails({
      massageType: 'a'.repeat(MAX_MASSAGE_TYPE_LENGTH),
      amountToman: 0,
    })
    expect(result.ok).toBe(true)
  })

  it('rejects a massage type that is too long', () => {
    const result = cleanAppointmentDetails({
      massageType: 'a'.repeat(MAX_MASSAGE_TYPE_LENGTH + 1),
      amountToman: 0,
    })
    expect(result).toEqual({ ok: false, error: 'massage_type_too_long' })
  })

  it('keeps line breaks in the notes but tidies each line', () => {
    const result = cleanAppointmentDetails({
      notes: '  حساسیت به روغن   \r\n\r\n\r\n\r\n  پشت گردن درد دارد  ',
      amountToman: 0,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // CRLF becomes \n, extra spaces go, and the 3 blank lines shrink to 1.
    expect(result.value.notes).toBe('حساسیت به روغن\n\nپشت گردن درد دارد')
  })

  it('removes invisible direction marks from the notes', () => {
    const result = cleanAppointmentDetails({
      notes: '‏توضیح‎ می‌خواهم',
      amountToman: 0,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.notes).toBe('توضیح می‌خواهم')
  })

  it('treats empty or blank notes as not set (null)', () => {
    for (const notes of [undefined, '', '   ', '\n\n \r\n']) {
      const result = cleanAppointmentDetails({ notes, amountToman: 0 })
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.value.notes).toBeNull()
    }
  })

  it('accepts notes of exactly the maximum length and rejects longer notes', () => {
    expect(
      cleanAppointmentDetails({
        notes: 'a'.repeat(MAX_NOTES_LENGTH),
        amountToman: 0,
      }).ok,
    ).toBe(true)
    expect(
      cleanAppointmentDetails({
        notes: 'a'.repeat(MAX_NOTES_LENGTH + 1),
        amountToman: 0,
      }),
    ).toEqual({ ok: false, error: 'notes_too_long' })
  })

  it('accepts amount 0 and a normal amount', () => {
    expect(cleanAppointmentDetails({ amountToman: 0 }).ok).toBe(true)
    expect(cleanAppointmentDetails({ amountToman: 1200000 }).ok).toBe(true)
  })

  it('stores negative zero as 0', () => {
    const result = cleanAppointmentDetails({ amountToman: -0 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(Object.is(result.value.amountToman, 0)).toBe(true)
  })

  it.each([-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects amount %s',
    (amountToman) => {
      const result = cleanAppointmentDetails({ amountToman })
      expect(result).toEqual({ ok: false, error: 'amount_invalid' })
    },
  )

  it('reports errors in form order (massage type, notes, amount, reminder)', () => {
    const tooLong = 'a'.repeat(MAX_MASSAGE_TYPE_LENGTH + 1)
    const notesTooLong = 'a'.repeat(MAX_NOTES_LENGTH + 1)
    expect(
      cleanAppointmentDetails({ notes: notesTooLong, amountToman: -1, reminderMinutes: 5 }),
    ).toEqual({ ok: false, error: 'notes_too_long' })
    expect(
      cleanAppointmentDetails({ massageType: tooLong, amountToman: -1, reminderMinutes: 5 }),
    ).toEqual({ ok: false, error: 'massage_type_too_long' })
    expect(cleanAppointmentDetails({ amountToman: -1, reminderMinutes: 5 })).toEqual({
      ok: false,
      error: 'amount_invalid',
    })
  })
})

describe('statusChangeNeedsRuleCheck', () => {
  it('needs a check when a cancelled appointment comes back', () => {
    expect(statusChangeNeedsRuleCheck('cancelled', 'reserved')).toBe(true)
    expect(statusChangeNeedsRuleCheck('cancelled', 'completed')).toBe(true)
  })

  it('needs a check when a no-show appointment comes back', () => {
    expect(statusChangeNeedsRuleCheck('no_show', 'reserved')).toBe(true)
    expect(statusChangeNeedsRuleCheck('no_show', 'completed')).toBe(true)
  })

  it('needs no check between reserved and completed', () => {
    expect(statusChangeNeedsRuleCheck('reserved', 'completed')).toBe(false)
    expect(statusChangeNeedsRuleCheck('completed', 'reserved')).toBe(false)
  })

  it('needs no check when the appointment stops occupying time', () => {
    expect(statusChangeNeedsRuleCheck('reserved', 'cancelled')).toBe(false)
    expect(statusChangeNeedsRuleCheck('completed', 'no_show')).toBe(false)
  })

  it('needs no check between two non-occupying statuses', () => {
    expect(statusChangeNeedsRuleCheck('cancelled', 'no_show')).toBe(false)
    expect(statusChangeNeedsRuleCheck('no_show', 'cancelled')).toBe(false)
  })
})
