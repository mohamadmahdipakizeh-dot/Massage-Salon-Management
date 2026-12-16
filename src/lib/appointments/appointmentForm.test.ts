import { describe, expect, it } from 'vitest'
import {
  checkAppointmentForm,
  checkAppointmentTimeFields,
  convertDigitsToEnglish,
  CUSTOM_DURATION_CHOICE,
  DEFAULT_DURATION_CHOICE,
  DEFAULT_REMINDER_CHOICE,
  getFormDuration,
  getFormValuesFromAppointment,
  getReminderChoiceFromMinutes,
  getReminderFromChoice,
  isLegacyReminderChoice,
  parseCustomDuration,
  parseStartTime,
  REMINDER_OFF_CHOICE,
} from './appointmentForm'
import type { AppointmentFormValues } from './appointmentForm'

// A valid form; each test changes only what it wants to check.
function makeValues(
  overrides: Partial<AppointmentFormValues> = {},
): AppointmentFormValues {
  return {
    customerId: 'customer-1',
    date: '2026-11-11',
    startTime: '10:30',
    durationChoice: DEFAULT_DURATION_CHOICE,
    customDuration: '',
    massageType: '',
    notes: '',
    reminderChoice: DEFAULT_REMINDER_CHOICE,
    ...overrides,
  }
}

describe('convertDigitsToEnglish', () => {
  it('converts Persian and Arabic-Indic digits', () => {
    expect(convertDigitsToEnglish('۱۲:۳۴')).toBe('12:34')
    expect(convertDigitsToEnglish('٠٩:٥٦')).toBe('09:56')
  })

  it('leaves other characters alone', () => {
    expect(convertDigitsToEnglish('abc 7')).toBe('abc 7')
  })
})

describe('parseStartTime', () => {
  it('parses a normal time', () => {
    expect(parseStartTime('14:30')).toBe(870)
  })

  it('accepts a one-digit hour', () => {
    expect(parseStartTime('9:05')).toBe(545)
  })

  it('accepts the limits of the day', () => {
    expect(parseStartTime('00:00')).toBe(0)
    expect(parseStartTime('23:59')).toBe(1439)
  })

  it('accepts Persian digits and surrounding spaces', () => {
    expect(parseStartTime(' ۱۴:۳۰ ')).toBe(870)
  })

  it('ignores invisible direction marks', () => {
    expect(parseStartTime('\u200E14:30\u200F')).toBe(870)
  })

  it.each(['', '  ', '24:00', '12:60', '9:5', '1430', '10.30', '10:30:00', 'ab:cd', '-1:30'])(
    'rejects "%s"',
    (text: string) => {
      expect(parseStartTime(text)).toBeNull()
    },
  )
})

describe('parseCustomDuration', () => {
  it('parses whole minutes', () => {
    expect(parseCustomDuration('75')).toBe(75)
    expect(parseCustomDuration(' ۷۵ ')).toBe(75)
  })

  it('accepts the limits 1 and 1440', () => {
    expect(parseCustomDuration('1')).toBe(1)
    expect(parseCustomDuration('1440')).toBe(1440)
  })

  it.each(['', '0', '1441', '12.5', '-5', '+5', '1e2', 'abc', '00000'])(
    'rejects "%s"',
    (text: string) => {
      expect(parseCustomDuration(text)).toBeNull()
    },
  )
})

describe('getFormDuration', () => {
  it('returns a preset as a number', () => {
    expect(getFormDuration({ durationChoice: '45', customDuration: '' })).toBe(45)
  })

  it('returns the typed minutes for the custom choice', () => {
    expect(
      getFormDuration({
        durationChoice: CUSTOM_DURATION_CHOICE,
        customDuration: '75',
      }),
    ).toBe(75)
  })

  it('ignores the typed minutes when a preset is chosen', () => {
    expect(getFormDuration({ durationChoice: '30', customDuration: 'abc' })).toBe(30)
  })

  it('returns null for an unknown choice', () => {
    expect(getFormDuration({ durationChoice: '999', customDuration: '' })).toBeNull()
  })

  it('returns null for an invalid custom value', () => {
    expect(
      getFormDuration({
        durationChoice: CUSTOM_DURATION_CHOICE,
        customDuration: '0',
      }),
    ).toBeNull()
  })
})

describe('checkAppointmentForm', () => {
  it('accepts a valid form', () => {
    const result = checkAppointmentForm(
      makeValues({ massageType: 'سوئدی', notes: 'یادداشت' }),
    )
    expect(result).toEqual({
      ok: true,
      value: {
        customerId: 'customer-1',
        date: '2026-11-11',
        startMinute: 630,
        durationMinutes: 60,
        massageType: 'سوئدی',
        notes: 'یادداشت',
        reminderMinutes: 60,
      },
    })
  })

  it('uses a custom duration', () => {
    const result = checkAppointmentForm(
      makeValues({ durationChoice: CUSTOM_DURATION_CHOICE, customDuration: '75' }),
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.durationMinutes).toBe(75)
    }
  })

  it('requires a customer', () => {
    const result = checkAppointmentForm(makeValues({ customerId: null }))
    expect(result).toEqual({ ok: false, errors: { customer: 'customer_required' } })
  })

  it('tells an empty start time from a wrong one', () => {
    expect(checkAppointmentForm(makeValues({ startTime: ' ' }))).toEqual({
      ok: false,
      errors: { startTime: 'start_required' },
    })
    expect(checkAppointmentForm(makeValues({ startTime: '25:00' }))).toEqual({
      ok: false,
      errors: { startTime: 'start_invalid' },
    })
  })

  it('tells an empty custom duration from a wrong one', () => {
    expect(
      checkAppointmentForm(
        makeValues({ durationChoice: CUSTOM_DURATION_CHOICE, customDuration: '' }),
      ),
    ).toEqual({ ok: false, errors: { duration: 'duration_required' } })
    expect(
      checkAppointmentForm(
        makeValues({ durationChoice: CUSTOM_DURATION_CHOICE, customDuration: '2000' }),
      ),
    ).toEqual({ ok: false, errors: { duration: 'duration_invalid' } })
  })

  it('reports every wrong field at once', () => {
    const result = checkAppointmentForm(
      makeValues({
        customerId: null,
        startTime: '',
        durationChoice: CUSTOM_DURATION_CHOICE,
        customDuration: '0',
      }),
    )
    expect(result).toEqual({
      ok: false,
      errors: {
        customer: 'customer_required',
        startTime: 'start_required',
        duration: 'duration_invalid',
      },
    })
  })
})

describe('checkAppointmentTimeFields', () => {
  it('accepts valid time fields without any customer', () => {
    const result = checkAppointmentTimeFields(
      makeValues({ customerId: null, massageType: 'سوئدی' }),
    )
    expect(result).toEqual({
      ok: true,
      value: {
        date: '2026-11-11',
        startMinute: 630,
        durationMinutes: 60,
        massageType: 'سوئدی',
        notes: '',
        reminderMinutes: 60,
      },
    })
  })

  it('does not report the customer, only time problems', () => {
    const result = checkAppointmentTimeFields(
      makeValues({ customerId: null, startTime: '', customDuration: '' }),
    )
    expect(result).toEqual({ ok: false, errors: { startTime: 'start_required' } })
  })
})

describe('getFormValuesFromAppointment', () => {
  const stored = {
    customerId: 'customer-1',
    date: '2026-11-11',
    startMinute: 545,
    durationMinutes: 90,
    reminderMinutes: 60 as const,
  }

  it('fills the form from a stored appointment with a preset duration', () => {
    expect(
      getFormValuesFromAppointment({
        ...stored,
        massageType: 'سوئدی',
        notes: 'یادداشت',
      }),
    ).toEqual({
      customerId: 'customer-1',
      date: '2026-11-11',
      startTime: '09:05',
      durationChoice: '90',
      customDuration: '',
      massageType: 'سوئدی',
      notes: 'یادداشت',
      reminderChoice: '60',
    })
  })

  it('selects "custom" for a duration that is not in the list', () => {
    const values = getFormValuesFromAppointment({ ...stored, durationMinutes: 75 })
    expect(values.durationChoice).toBe(CUSTOM_DURATION_CHOICE)
    expect(values.customDuration).toBe('75')
  })

  it('shows missing massage type and notes as empty text', () => {
    const values = getFormValuesFromAppointment(stored)
    expect(values.massageType).toBe('')
    expect(values.notes).toBe('')
  })

  it('gives values that pass the form check again', () => {
    const values = getFormValuesFromAppointment({ ...stored, durationMinutes: 75 })
    const result = checkAppointmentForm(values)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.startMinute).toBe(545)
      expect(result.value.durationMinutes).toBe(75)
    }
  })
})

describe('reminder choice', () => {
  it('uses 60 minutes as the default choice', () => {
    expect(DEFAULT_REMINDER_CHOICE).toBe('60')
  })

  it('converts a stored reminder into a choice', () => {
    expect(getReminderChoiceFromMinutes(15)).toBe('15')
    expect(getReminderChoiceFromMinutes(60)).toBe('60')
    expect(getReminderChoiceFromMinutes(30)).toBe('30')
    expect(getReminderChoiceFromMinutes(null)).toBe(REMINDER_OFF_CHOICE)
  })

  it('converts a choice back into minutes', () => {
    expect(getReminderFromChoice('15')).toBe(15)
    expect(getReminderFromChoice('60')).toBe(60)
    expect(getReminderFromChoice(REMINDER_OFF_CHOICE)).toBeNull()
  })

  it('recognises only the old 30-minute value as legacy', () => {
    expect(isLegacyReminderChoice('30')).toBe(true)
    expect(isLegacyReminderChoice('15')).toBe(false)
    expect(isLegacyReminderChoice('60')).toBe(false)
    expect(isLegacyReminderChoice(REMINDER_OFF_CHOICE)).toBe(false)
  })

  it('puts the chosen reminder into the checked time fields', () => {
    const off = checkAppointmentTimeFields(
      makeValues({ reminderChoice: REMINDER_OFF_CHOICE }),
    )
    expect(off.ok && off.value.reminderMinutes).toBeNull()

    const fifteen = checkAppointmentTimeFields(makeValues({ reminderChoice: '15' }))
    expect(fifteen.ok && fifteen.value.reminderMinutes).toBe(15)

    // An old appointment that still has 30 keeps it when saved again.
    const legacy = checkAppointmentTimeFields(makeValues({ reminderChoice: '30' }))
    expect(legacy.ok && legacy.value.reminderMinutes).toBe(30)
  })

  it('fills the reminder choice from a stored appointment', () => {
    const base = {
      customerId: 'customer-1',
      date: '2026-11-11',
      startMinute: 545,
      durationMinutes: 90,
    }
    expect(
      getFormValuesFromAppointment({ ...base, reminderMinutes: null }).reminderChoice,
    ).toBe(REMINDER_OFF_CHOICE)
    expect(
      getFormValuesFromAppointment({ ...base, reminderMinutes: 30 }).reminderChoice,
    ).toBe('30')
  })
})
