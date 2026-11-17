// The first import must be 'fake-indexeddb/auto' (see
// appointmentService.test.ts): it installs an in-memory IndexedDB before
// Dexie is loaded.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import type {
  CustomerInput,
  CustomerInputError,
} from '../customers/customersLogic'
import { createCustomer } from '../customers/customersService'
import { db } from '../db/database'
import type { Appointment } from '../db/types'
import { MAX_NOTES_LENGTH } from './appointmentLogic'
import {
  createAppointment,
  createAppointmentWithNewCustomer,
  updateAppointmentDetails,
} from './appointmentService'
import type { SaveAppointmentWithNewCustomerResult } from './appointmentService'
import { MAX_APPOINTMENTS_PER_DAY } from './rules'

// Tests for the Phase 8.9 additions to the appointment service: the optional
// notes field, and creating an appointment together with a new customer.

const DAY = '2026-11-03'

let existingCustomerId = ''

// Every test starts with empty tables and one active customer.
beforeEach(async () => {
  await db.appointments.clear()
  await db.customers.clear()
  const created = await createCustomer({ name: 'علی', phone: '09123456789' })
  if (!created.ok) {
    throw new Error('Test setup failed: could not create the customer')
  }
  existingCustomerId = created.customer.id
})

// Creates an appointment for the existing customer and fails the test if the
// service refuses it.
async function book(
  overrides: Partial<Parameters<typeof createAppointment>[0]> = {},
): Promise<Appointment> {
  const result = await createAppointment({
    customerId: existingCustomerId,
    date: DAY,
    startMinute: 600,
    durationMinutes: 60,
    amountToman: 0,
    ...overrides,
  })
  if (!result.ok) {
    throw new Error(`Test setup failed: ${JSON.stringify(result)}`)
  }
  return result.appointment
}

// Asserts that the result is a refused time rule with the given reason.
function expectViolation(
  result: SaveAppointmentWithNewCustomerResult,
  reason: string,
): void {
  if (result.ok || result.error !== 'rule_violation') {
    throw new Error(`Expected a rule violation, got ${JSON.stringify(result)}`)
  }
  expect(result.violation.reason).toBe(reason)
}

const NEW_CUSTOMER = { name: 'سارا محمدی', phone: '09351234567' }

// Customer fields that must be refused, with the expected reason.
const INVALID_CUSTOMERS: Array<[CustomerInput, CustomerInputError]> = [
  [{ name: '   ', phone: '09351234567' }, 'name_required'],
  [{ name: 'سارا', phone: '' }, 'phone_required'],
  [{ name: 'سارا', phone: '0912' }, 'phone_invalid'],
]

// ===== Notes =====

describe('appointment notes', () => {
  it('stores cleaned notes when creating an appointment', async () => {
    const appointment = await book({ notes: '  حساسیت به روغن  \r\n\r\n\r\nپشت گردن  ' })
    expect(appointment.notes).toBe('حساسیت به روغن\n\nپشت گردن')
    expect((await db.appointments.get(appointment.id))?.notes).toBe(
      'حساسیت به روغن\n\nپشت گردن',
    )
  })

  it('leaves the field out when there are no notes', async () => {
    const appointment = await book({ notes: '   ' })
    expect('notes' in appointment).toBe(false)
    const stored = await db.appointments.get(appointment.id)
    expect(stored).toBeDefined()
    expect(stored !== undefined && 'notes' in stored).toBe(false)
  })

  it('refuses notes that are too long and saves nothing', async () => {
    const result = await createAppointment({
      customerId: existingCustomerId,
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
      notes: 'a'.repeat(MAX_NOTES_LENGTH + 1),
    })
    expect(result).toEqual({ ok: false, error: 'notes_too_long' })
    expect(await db.appointments.count()).toBe(0)
  })

  it('changes the notes when editing and removes them when cleared', async () => {
    const appointment = await book({ notes: 'قدیمی' })

    const changed = await updateAppointmentDetails(appointment.id, {
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
      notes: 'جدید',
    })
    expect(changed.ok && changed.appointment.notes).toBe('جدید')
    expect((await db.appointments.get(appointment.id))?.notes).toBe('جدید')

    const cleared = await updateAppointmentDetails(appointment.id, {
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
      notes: '',
    })
    expect(cleared.ok).toBe(true)
    const stored = await db.appointments.get(appointment.id)
    expect(stored !== undefined && 'notes' in stored).toBe(false)
  })
})

// ===== createAppointmentWithNewCustomer =====

describe('createAppointmentWithNewCustomer', () => {
  it('saves the new customer and the appointment together', async () => {
    const result = await createAppointmentWithNewCustomer(NEW_CUSTOMER, {
      date: DAY,
      startMinute: 840,
      durationMinutes: 90,
      amountToman: 0,
      massageType: 'ماساژ سوئدی',
      notes: 'یادداشت',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.customer.name).toBe('سارا محمدی')
    expect(result.customer.phone).toBe('09351234567')
    expect(result.customer.deletedAt).toBeNull()
    expect(result.appointment.customerId).toBe(result.customer.id)
    expect(result.appointment.status).toBe('reserved')
    expect(result.appointment.paymentStatus).toBe('unpaid')
    expect(result.appointment.massageType).toBe('ماساژ سوئدی')
    expect(result.appointment.notes).toBe('یادداشت')

    // Both records really exist in the database.
    expect(await db.customers.get(result.customer.id)).toEqual(result.customer)
    expect(await db.appointments.get(result.appointment.id)).toEqual(
      result.appointment,
    )
    // The existing customer plus the new one.
    expect(await db.customers.count()).toBe(2)
  })

  it('normalizes a phone number typed with Persian digits', async () => {
    const result = await createAppointmentWithNewCustomer(
      { name: 'مریم', phone: '۰۹۱۲۰۰۰۱۱۱۲' },
      { date: DAY, startMinute: 600, durationMinutes: 60, amountToman: 0 },
    )
    expect(result.ok && result.customer.phone).toBe('09120001112')
  })

  it.each(INVALID_CUSTOMERS)('refuses invalid customer fields (%#) and saves nothing', async (customer, error) => {
    const result = await createAppointmentWithNewCustomer(customer, {
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
    })
    expect(result).toEqual({ ok: false, error })
    expect(await db.customers.count()).toBe(1)
    expect(await db.appointments.count()).toBe(0)
  })

  it('refuses invalid appointment details and saves nothing', async () => {
    const result = await createAppointmentWithNewCustomer(NEW_CUSTOMER, {
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
      notes: 'a'.repeat(MAX_NOTES_LENGTH + 1),
    })
    expect(result).toEqual({ ok: false, error: 'notes_too_long' })
    expect(await db.customers.count()).toBe(1)
    expect(await db.appointments.count()).toBe(0)
  })

  it('refuses an invalid time and saves nothing', async () => {
    const result = await createAppointmentWithNewCustomer(NEW_CUSTOMER, {
      date: DAY,
      startMinute: 600,
      durationMinutes: 0,
      amountToman: 0,
    })
    expectViolation(result, 'invalid_duration')
    expect(await db.customers.count()).toBe(1)
    expect(await db.appointments.count()).toBe(0)
  })

  it('does NOT create the customer when the time conflicts with another appointment', async () => {
    await book({ startMinute: 600, durationMinutes: 60 }) // 10:00-11:00

    const result = await createAppointmentWithNewCustomer(NEW_CUSTOMER, {
      date: DAY,
      startMinute: 630, // 10:30 overlaps
      durationMinutes: 60,
      amountToman: 0,
    })

    expectViolation(result, 'time_conflict')
    expect(await db.customers.count()).toBe(1)
    expect(await db.appointments.count()).toBe(1)
  })

  it('does NOT create the customer when the daily limit is reached', async () => {
    for (let i = 0; i < MAX_APPOINTMENTS_PER_DAY; i++) {
      await book({ startMinute: i * 10, durationMinutes: 10 })
    }

    const result = await createAppointmentWithNewCustomer(NEW_CUSTOMER, {
      date: DAY,
      startMinute: 900,
      durationMinutes: 30,
      amountToman: 0,
    })

    expectViolation(result, 'daily_limit_reached')
    expect(await db.customers.count()).toBe(1)
    expect(await db.appointments.count()).toBe(MAX_APPOINTMENTS_PER_DAY)
  })

  it('allows an appointment that only touches the end of another one', async () => {
    await book({ startMinute: 600, durationMinutes: 60 }) // 10:00-11:00

    const result = await createAppointmentWithNewCustomer(NEW_CUSTOMER, {
      date: DAY,
      startMinute: 660, // 11:00: adjacent
      durationMinutes: 60,
      amountToman: 0,
    })
    expect(result.ok).toBe(true)
  })

  it('lets a cancelled appointment be recorded over an occupied slot', async () => {
    await book({ startMinute: 600, durationMinutes: 60 })

    const result = await createAppointmentWithNewCustomer(NEW_CUSTOMER, {
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
      status: 'cancelled',
    })
    expect(result.ok).toBe(true)
  })

  it('lets only one of two simultaneous requests for the same slot succeed', async () => {
    const request = (name: string, phone: string) =>
      createAppointmentWithNewCustomer(
        { name, phone },
        { date: DAY, startMinute: 600, durationMinutes: 60, amountToman: 0 },
      )

    const results = await Promise.all([
      request('اول', '09110000001'),
      request('دوم', '09110000002'),
    ])

    expect(results.filter((result) => result.ok).length).toBe(1)
    // Exactly one new customer exists (plus the existing one): the refused
    // request left no customer behind.
    expect(await db.customers.count()).toBe(2)
    expect(await db.appointments.count()).toBe(1)
  })
})
