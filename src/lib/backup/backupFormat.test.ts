import { describe, expect, it } from 'vitest'
import type { Appointment, Customer } from '../db/types'
import {
  createBackupFile,
  getBackupFileName,
  parseBackup,
  serializeBackup,
} from './backupFormat'

// ===== Sample data =====

function makeCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 'c1',
    name: 'علی رضایی',
    phone: '09123456789',
    createdAt: 1000,
    updatedAt: 2000,
    deletedAt: null,
    ...overrides,
  }
}

function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'a1',
    customerId: 'c1',
    date: '2026-11-29',
    startMinute: 600,
    durationMinutes: 60,
    status: 'reserved',
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 3000,
    updatedAt: 4000,
    ...overrides,
  }
}

const NOW = new Date('2026-11-29T16:45:00Z')

// Builds the text of a valid backup, lets a test damage the parsed object,
// and returns the damaged text (as if the file had been broken on disk).
function damagedBackupText(damage: (file: Record<string, unknown>) => void): string {
  const backup = createBackupFile([makeCustomer()], [makeAppointment()], NOW)
  const file = JSON.parse(serializeBackup(backup)) as Record<string, unknown>
  damage(file)
  return JSON.stringify(file)
}

// Shortcuts to reach the first customer / appointment inside a parsed file.
function firstCustomer(file: Record<string, unknown>): Record<string, unknown> {
  return (file.customers as Record<string, unknown>[])[0] as Record<string, unknown>
}
function firstAppointment(file: Record<string, unknown>): Record<string, unknown> {
  return (file.appointments as Record<string, unknown>[])[0] as Record<string, unknown>
}

// ===== Creating and writing a backup =====

describe('createBackupFile', () => {
  it('describes the content and counts the records', () => {
    const backup = createBackupFile(
      [makeCustomer(), makeCustomer({ id: 'c2' })],
      [makeAppointment()],
      NOW,
    )
    expect(backup.app).toBe('msm')
    expect(backup.formatVersion).toBe(1)
    expect(backup.createdAt).toBe('2026-11-29T16:45:00.000Z')
    expect(backup.counts).toEqual({ customers: 2, appointments: 1 })
  })

  it('keeps soft-deleted customers', () => {
    const backup = createBackupFile([makeCustomer({ deletedAt: 5000 })], [], NOW)
    expect(backup.customers[0]?.deletedAt).toBe(5000)
  })

  it('works for an empty database', () => {
    const backup = createBackupFile([], [], NOW)
    expect(backup.counts).toEqual({ customers: 0, appointments: 0 })
  })
})

describe('getBackupFileName', () => {
  it('uses Asia/Tehran time', () => {
    expect(getBackupFileName(NOW)).toBe('msm-backup-2026-11-29-2015.json')
  })

  it('moves to the next day after Tehran midnight', () => {
    // 21:00 UTC is 00:30 the next day in Tehran (UTC+03:30).
    expect(getBackupFileName(new Date('2026-11-29T21:00:00Z'))).toBe(
      'msm-backup-2026-11-30-0030.json',
    )
  })
})

// ===== Reading a backup =====

describe('parseBackup: valid files', () => {
  it('reads back exactly what was written', () => {
    const customers = [makeCustomer(), makeCustomer({ id: 'c2', deletedAt: 9000 })]
    const appointments = [
      makeAppointment({ massageType: 'سوئدی', notes: 'مراجعهٔ دوم', amountToman: 1500000 }),
      makeAppointment({ id: 'a2', customerId: 'c2', reminderMinutes: null, status: 'no_show' }),
    ]
    const text = serializeBackup(createBackupFile(customers, appointments, NOW))
    const result = parseBackup(text)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.backup.customers).toEqual(customers)
      expect(result.backup.appointments).toEqual(appointments)
    }
  })

  it('keeps the note of an edit made from History', () => {
    const appointments = [
      makeAppointment({ lastHistoryEdit: { at: 5000, reason: 'مبلغ اشتباه بود' } }),
    ]
    const result = parseBackup(
      serializeBackup(createBackupFile([makeCustomer()], appointments, NOW)),
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.backup.appointments).toEqual(appointments)
    }
  })

  it('accepts an empty backup', () => {
    const result = parseBackup(serializeBackup(createBackupFile([], [], NOW)))
    expect(result.ok).toBe(true)
  })

  it('accepts an appointment of a soft-deleted customer', () => {
    const text = serializeBackup(
      createBackupFile([makeCustomer({ deletedAt: 5000 })], [makeAppointment()], NOW),
    )
    expect(parseBackup(text).ok).toBe(true)
  })

  it('does not create empty optional keys', () => {
    const result = parseBackup(
      serializeBackup(createBackupFile([makeCustomer()], [makeAppointment()], NOW)),
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      const appointment = result.backup.appointments[0]
      expect(appointment !== undefined && 'massageType' in appointment).toBe(false)
      expect(appointment !== undefined && 'notes' in appointment).toBe(false)
    }
  })

  it('drops unknown extra fields instead of storing them', () => {
    const text = damagedBackupText((file) => {
      firstCustomer(file).secret = 'x'
      firstAppointment(file).extra = 1
    })
    const result = parseBackup(text)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect('secret' in (result.backup.customers[0] ?? {})).toBe(false)
      expect('extra' in (result.backup.appointments[0] ?? {})).toBe(false)
    }
  })

  it('does not re-check business rules (a restore brings back what was saved)', () => {
    // Two appointments at the same time on the same day: the app would refuse
    // to create the second one, but a backup must still be restorable.
    const text = serializeBackup(
      createBackupFile(
        [makeCustomer()],
        [makeAppointment(), makeAppointment({ id: 'a2' })],
        NOW,
      ),
    )
    expect(parseBackup(text).ok).toBe(true)
  })
})

describe('parseBackup: wrong kind of file', () => {
  it('rejects text that is not JSON', () => {
    expect(parseBackup('hello')).toEqual({ ok: false, error: { code: 'not_json' } })
    expect(parseBackup('')).toEqual({ ok: false, error: { code: 'not_json' } })
  })

  it('rejects JSON that is not an MSM backup', () => {
    expect(parseBackup('[]')).toEqual({ ok: false, error: { code: 'not_msm_backup' } })
    expect(parseBackup('null')).toEqual({ ok: false, error: { code: 'not_msm_backup' } })
    expect(parseBackup('{"app":"other"}')).toEqual({
      ok: false,
      error: { code: 'not_msm_backup' },
    })
  })

  it('rejects another format version', () => {
    const text = damagedBackupText((file) => {
      file.formatVersion = 2
    })
    expect(parseBackup(text)).toEqual({ ok: false, error: { code: 'unsupported_version' } })
  })
})

describe('parseBackup: top-level structure', () => {
  it('rejects a bad createdAt', () => {
    const text = damagedBackupText((file) => {
      file.createdAt = 'yesterday'
    })
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalid_structure', field: 'createdAt' },
    })
  })

  it.each(['customers', 'appointments', 'counts'])('rejects a missing %s', (key) => {
    const text = damagedBackupText((file) => {
      delete file[key]
    })
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalid_structure', field: key },
    })
  })

  it('rejects counts that do not match the lists', () => {
    const text = damagedBackupText((file) => {
      file.appointments = []
    })
    expect(parseBackup(text)).toEqual({ ok: false, error: { code: 'count_mismatch' } })
  })
})

describe('parseBackup: customers', () => {
  const badCustomerFields: Record<string, unknown> = {
    id: '',
    name: '   ',
    phone: 9123456789,
    createdAt: -1,
    updatedAt: 'x',
    deletedAt: undefined,
  }

  it.each(Object.keys(badCustomerFields))('rejects a bad customer %s', (field) => {
    const text = damagedBackupText((file) => {
      firstCustomer(file)[field] = badCustomerFields[field]
    })
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalid_customer', index: 0, field },
    })
  })

  it('rejects a customer that is not an object', () => {
    const text = damagedBackupText((file) => {
      file.customers = ['text']
    })
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalid_customer', index: 0 },
    })
  })

  it('rejects duplicate customer ids and reports the second one', () => {
    const text = serializeBackup(
      createBackupFile([makeCustomer(), makeCustomer()], [], NOW),
    )
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'duplicate_customer_id', index: 1 },
    })
  })
})

describe('parseBackup: appointments', () => {
  const badAppointmentFields: Record<string, unknown> = {
    id: 5,
    customerId: '',
    date: '2026-02-30',
    startMinute: 1440,
    durationMinutes: 0,
    massageType: 7,
    notes: 'x'.repeat(501),
    status: 'done',
    paymentStatus: 'maybe',
    amountToman: 1.5,
    reminderMinutes: 45,
    createdAt: null,
    updatedAt: 'x',
  }

  it.each(Object.keys(badAppointmentFields))('rejects a bad appointment %s', (field) => {
    const text = damagedBackupText((file) => {
      firstAppointment(file)[field] = badAppointmentFields[field]
    })
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalid_appointment', index: 0, field },
    })
  })

  it.each([
    'text',
    { at: -1, reason: 'دلیل' },
    { at: 5, reason: '' },
    { at: 5, reason: 'x'.repeat(201) },
    { at: 'now', reason: 'دلیل' },
    { reason: 'دلیل' },
  ])('rejects a bad lastHistoryEdit: %j', (badValue) => {
    const text = damagedBackupText((file) => {
      firstAppointment(file).lastHistoryEdit = badValue
    })
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalid_appointment', index: 0, field: 'lastHistoryEdit' },
    })
  })

  it('rejects a negative amount', () => {
    const text = damagedBackupText((file) => {
      firstAppointment(file).amountToman = -1
    })
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalid_appointment', index: 0, field: 'amountToman' },
    })
  })

  it('rejects a date with the wrong shape', () => {
    const text = damagedBackupText((file) => {
      firstAppointment(file).date = '29/11/2026'
    })
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'invalid_appointment', index: 0, field: 'date' },
    })
  })

  it('accepts a leap day and rejects a non-leap one', () => {
    const leap = serializeBackup(
      createBackupFile([makeCustomer()], [makeAppointment({ date: '2028-02-29' })], NOW),
    )
    const notLeap = serializeBackup(
      createBackupFile([makeCustomer()], [makeAppointment({ date: '2027-02-29' })], NOW),
    )
    expect(parseBackup(leap).ok).toBe(true)
    expect(parseBackup(notLeap).ok).toBe(false)
  })

  it('rejects duplicate appointment ids and reports the second one', () => {
    const text = serializeBackup(
      createBackupFile([makeCustomer()], [makeAppointment(), makeAppointment()], NOW),
    )
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'duplicate_appointment_id', index: 1 },
    })
  })

  it('rejects an appointment whose customer is not in the file', () => {
    const text = serializeBackup(
      createBackupFile([makeCustomer()], [makeAppointment({ customerId: 'missing' })], NOW),
    )
    expect(parseBackup(text)).toEqual({
      ok: false,
      error: { code: 'unknown_customer', index: 0, field: 'customerId' },
    })
  })
})
