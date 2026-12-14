// The first import must be 'fake-indexeddb/auto': it installs an in-memory
// IndexedDB into the test environment BEFORE Dexie is loaded, so the real
// service code runs against a fake browser database.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createCustomer, softDeleteCustomer } from '../customers/customersService'
import { db } from '../db/database'
import type { Appointment } from '../db/types'
import {
  changeAppointmentStatus,
  createAppointment,
  getAppointmentById,
  listAppointmentsByDate,
  listAppointmentsForCustomer,
  setPaymentStatus,
  updateAppointmentDetails,
} from './appointmentService'
import type {
  NewAppointmentInput,
  SaveAppointmentResult,
} from './appointmentService'
import { MAX_APPOINTMENTS_PER_DAY } from './rules'
import type { RuleViolation } from './rules'

// ===== Helpers =====

// The day most tests use, and the day after it.
const DAY = '2026-11-03'
const NEXT_DAY = '2026-11-04'

// Id of the customer that owns the appointments in the current test.
let customerId = ''

// Creates an appointment through the real service and fails the test if the
// service refuses it. Defaults: 10:00, 60 minutes, amount 0.
async function book(
  overrides: Partial<NewAppointmentInput> = {},
): Promise<Appointment> {
  const result = await createAppointment({
    customerId,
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

// Fills a day with `count` back-to-back 10-minute appointments (00:00,
// 00:10, ...). Touching endpoints are allowed, so they do not conflict.
async function fillDay(date: string, count: number): Promise<Appointment[]> {
  const created: Appointment[] = []
  for (let i = 0; i < count; i++) {
    created.push(
      await book({ date, startMinute: i * 10, durationMinutes: 10 }),
    )
  }
  return created
}

// Asserts that a result is a refused time rule with the given reason, and
// returns the violation so the test can look at its details.
function expectViolation(
  result: SaveAppointmentResult,
  reason: RuleViolation['reason'],
): RuleViolation {
  if (result.ok || result.error !== 'rule_violation') {
    throw new Error(`Expected a rule violation, got ${JSON.stringify(result)}`)
  }
  expect(result.violation.reason).toBe(reason)
  return result.violation
}

// Every test starts with empty tables and one fresh active customer.
beforeEach(async () => {
  await db.appointments.clear()
  await db.customers.clear()
  const created = await createCustomer({ name: 'علی', phone: '09123456789' })
  if (!created.ok) {
    throw new Error('Test setup failed: could not create the customer')
  }
  customerId = created.customer.id
})

// ===== createAppointment =====

describe('createAppointment', () => {
  it('saves a valid appointment with the defaults', async () => {
    const result = await createAppointment({
      customerId,
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 450000,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    const appointment = result.appointment
    expect(appointment.customerId).toBe(customerId)
    expect(appointment.status).toBe('reserved')
    expect(appointment.paymentStatus).toBe('unpaid')
    expect(appointment.reminderMinutes).toBe(60)
    expect(appointment.amountToman).toBe(450000)
    expect(appointment.massageType).toBeUndefined()

    // The record really exists in the database.
    expect(await db.appointments.get(appointment.id)).toEqual(appointment)
  })

  it('stores the massage type, the reminder and an explicit status', async () => {
    const appointment = await book({
      massageType: '  ماساژ   سوئدی ',
      reminderMinutes: null,
      status: 'completed',
      paymentStatus: 'paid',
    })

    expect(appointment.massageType).toBe('ماساژ سوئدی')
    expect(appointment.reminderMinutes).toBeNull()
    expect(appointment.status).toBe('completed')
    expect(appointment.paymentStatus).toBe('paid')
  })

  it('allows an appointment in the past', async () => {
    const appointment = await book({ date: '2020-01-01' })
    expect(appointment.date).toBe('2020-01-01')
  })

  it('refuses an unknown customer and saves nothing', async () => {
    const result = await createAppointment({
      customerId: 'missing-id',
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
    })

    expect(result).toEqual({ ok: false, error: 'customer_not_found' })
    expect(await db.appointments.count()).toBe(0)
  })

  it('refuses a deleted customer and saves nothing', async () => {
    await softDeleteCustomer(customerId, DAY)

    const result = await createAppointment({
      customerId,
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
    })

    expect(result).toEqual({ ok: false, error: 'customer_not_found' })
    expect(await db.appointments.count()).toBe(0)
  })

  it('refuses invalid details and saves nothing', async () => {
    const result = await createAppointment({
      customerId,
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: -5,
    })

    expect(result).toEqual({ ok: false, error: 'amount_invalid' })
    expect(await db.appointments.count()).toBe(0)
  })

  it('refuses invalid time values and saves nothing', async () => {
    expectViolation(
      await createAppointment({
        customerId,
        date: '2026-02-30',
        startMinute: 600,
        durationMinutes: 60,
        amountToman: 0,
      }),
      'invalid_date',
    )
    expectViolation(
      await createAppointment({
        customerId,
        date: DAY,
        startMinute: 1440,
        durationMinutes: 60,
        amountToman: 0,
      }),
      'invalid_start_minute',
    )
    expectViolation(
      await createAppointment({
        customerId,
        date: DAY,
        startMinute: 600,
        durationMinutes: 0,
        amountToman: 0,
      }),
      'invalid_duration',
    )
    expect(await db.appointments.count()).toBe(0)
  })
})

// ===== createAppointment: conflicts and limit =====

describe('createAppointment rules', () => {
  it('refuses an overlapping appointment and names the one it collides with', async () => {
    const first = await book({ startMinute: 600, durationMinutes: 60 })

    const violation = expectViolation(
      await createAppointment({
        customerId,
        date: DAY,
        startMinute: 630,
        durationMinutes: 30,
        amountToman: 0,
      }),
      'time_conflict',
    )

    if (violation.reason !== 'time_conflict') return
    expect(violation.conflictingAppointmentId).toBe(first.id)
    expect(await db.appointments.count()).toBe(1)
  })

  it('allows appointments that only touch at an endpoint', async () => {
    await book({ startMinute: 600, durationMinutes: 60 })
    const after = await book({ startMinute: 660, durationMinutes: 30 })
    expect(after.startMinute).toBe(660)
  })

  it('treats a different customer at the same time as a conflict', async () => {
    await book({ startMinute: 600, durationMinutes: 60 })
    const other = await createCustomer({ name: 'مریم', phone: '09350000000' })
    if (!other.ok) throw new Error('Test setup failed')

    expectViolation(
      await createAppointment({
        customerId: other.customer.id,
        date: DAY,
        startMinute: 600,
        durationMinutes: 60,
        amountToman: 0,
      }),
      'time_conflict',
    )
  })

  it('detects a conflict with an appointment that runs past midnight', async () => {
    // 23:30 + 90 minutes ends at 01:00 on the next day.
    await book({ date: DAY, startMinute: 1410, durationMinutes: 90 })

    expectViolation(
      await createAppointment({
        customerId,
        date: NEXT_DAY,
        startMinute: 30,
        durationMinutes: 30,
        amountToman: 0,
      }),
      'time_conflict',
    )

    // Exactly at the end (01:00) is allowed.
    const touching = await book({
      date: NEXT_DAY,
      startMinute: 60,
      durationMinutes: 30,
    })
    expect(touching.date).toBe(NEXT_DAY)
  })

  it('detects a conflict with the next day when the new appointment crosses midnight', async () => {
    await book({ date: NEXT_DAY, startMinute: 0, durationMinutes: 60 })

    // 23:30 + 60 minutes ends at 00:30 on the next day.
    expectViolation(
      await createAppointment({
        customerId,
        date: DAY,
        startMinute: 1410,
        durationMinutes: 60,
        amountToman: 0,
      }),
      'time_conflict',
    )
  })

  it('refuses the 21st appointment of a day', async () => {
    await fillDay(DAY, MAX_APPOINTMENTS_PER_DAY)

    const violation = expectViolation(
      await createAppointment({
        customerId,
        date: DAY,
        startMinute: 1000,
        durationMinutes: 10,
        amountToman: 0,
      }),
      'daily_limit_reached',
    )

    if (violation.reason !== 'daily_limit_reached') return
    expect(violation.limit).toBe(MAX_APPOINTMENTS_PER_DAY)
    expect(await db.appointments.count()).toBe(MAX_APPOINTMENTS_PER_DAY)
  })

  it('ignores cancelled and no-show appointments for time and limit', async () => {
    await book({ startMinute: 600, durationMinutes: 60, status: 'cancelled' })
    await book({ startMinute: 700, durationMinutes: 60, status: 'no_show' })

    // The same times are free again.
    await book({ startMinute: 600, durationMinutes: 60 })
    await book({ startMinute: 700, durationMinutes: 60 })
    expect(await db.appointments.count()).toBe(4)
  })

  it('allows creating a cancelled appointment over an occupied time', async () => {
    await book({ startMinute: 600, durationMinutes: 60 })
    const cancelled = await book({
      startMinute: 600,
      durationMinutes: 60,
      status: 'cancelled',
    })
    expect(cancelled.status).toBe('cancelled')
  })

  it('lets only one of two simultaneous requests for the same time succeed', async () => {
    // Both calls start before either finishes. The transaction makes the
    // second one wait and see the first one's appointment.
    const results = await Promise.all([
      createAppointment({
        customerId,
        date: DAY,
        startMinute: 600,
        durationMinutes: 60,
        amountToman: 0,
      }),
      createAppointment({
        customerId,
        date: DAY,
        startMinute: 600,
        durationMinutes: 60,
        amountToman: 0,
      }),
    ])

    expect(results.filter((result) => result.ok).length).toBe(1)
    expect(await db.appointments.count()).toBe(1)
  })
})

// ===== updateAppointmentDetails =====

describe('updateAppointmentDetails', () => {
  it('changes time and details but keeps id, customer, status, payment and createdAt', async () => {
    const original = await book({
      status: 'completed',
      paymentStatus: 'paid',
      massageType: 'قدیمی',
    })

    const result = await updateAppointmentDetails(original.id, {
      date: NEXT_DAY,
      startMinute: 900,
      durationMinutes: 45,
      massageType: 'جدید',
      amountToman: 300000,
      reminderMinutes: 15,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    const updated = result.appointment
    expect(updated.id).toBe(original.id)
    expect(updated.customerId).toBe(original.customerId)
    expect(updated.status).toBe('completed')
    expect(updated.paymentStatus).toBe('paid')
    expect(updated.createdAt).toBe(original.createdAt)
    expect(updated.updatedAt).toBeGreaterThanOrEqual(original.updatedAt)
    expect(updated.date).toBe(NEXT_DAY)
    expect(updated.startMinute).toBe(900)
    expect(updated.durationMinutes).toBe(45)
    expect(updated.massageType).toBe('جدید')
    expect(updated.amountToman).toBe(300000)
    expect(updated.reminderMinutes).toBe(15)

    expect(await db.appointments.get(original.id)).toEqual(updated)
  })

  it('returns not_found for an unknown id', async () => {
    const result = await updateAppointmentDetails('missing-id', {
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
    })
    expect(result).toEqual({ ok: false, error: 'not_found' })
  })

  it('does not compare an appointment with itself', async () => {
    const appointment = await book({ startMinute: 600, durationMinutes: 60 })

    // The new time overlaps the OLD version of the same appointment.
    const result = await updateAppointmentDetails(appointment.id, {
      date: DAY,
      startMinute: 630,
      durationMinutes: 60,
      amountToman: 0,
    })
    expect(result.ok).toBe(true)
  })

  it('refuses a move into another appointment and leaves the data unchanged', async () => {
    await book({ startMinute: 600, durationMinutes: 60 })
    const movable = await book({ startMinute: 800, durationMinutes: 60 })

    expectViolation(
      await updateAppointmentDetails(movable.id, {
        date: DAY,
        startMinute: 630,
        durationMinutes: 60,
        amountToman: 0,
      }),
      'time_conflict',
    )
    expect(await db.appointments.get(movable.id)).toEqual(movable)
  })

  it('refuses a move to a day that is already full', async () => {
    await fillDay('2026-11-10', MAX_APPOINTMENTS_PER_DAY)
    const movable = await book({ date: DAY, startMinute: 600 })

    expectViolation(
      await updateAppointmentDetails(movable.id, {
        date: '2026-11-10',
        startMinute: 1000,
        durationMinutes: 10,
        amountToman: 0,
      }),
      'daily_limit_reached',
    )
    expect(await db.appointments.get(movable.id)).toEqual(movable)
  })

  it('does not re-check the time when only other details change', async () => {
    // Two overlapping reserved appointments, written directly to simulate
    // data that is already in conflict.
    const a = await book({ startMinute: 600, durationMinutes: 60 })
    const b: Appointment = {
      ...a,
      id: crypto.randomUUID(),
      startMinute: 630,
    }
    await db.appointments.add(b)

    const result = await updateAppointmentDetails(a.id, {
      date: a.date,
      startMinute: a.startMinute,
      durationMinutes: a.durationMinutes,
      amountToman: 99000,
    })
    expect(result.ok).toBe(true)
  })

  it('removes the massage type when it is cleared', async () => {
    const appointment = await book({ massageType: 'سوئدی' })

    const result = await updateAppointmentDetails(appointment.id, {
      date: appointment.date,
      startMinute: appointment.startMinute,
      durationMinutes: appointment.durationMinutes,
      massageType: '   ',
      amountToman: 0,
    })

    expect(result.ok).toBe(true)
    const stored = await db.appointments.get(appointment.id)
    expect(stored?.massageType).toBeUndefined()
  })

  it('refuses invalid details or time and leaves the data unchanged', async () => {
    const appointment = await book()

    expect(
      await updateAppointmentDetails(appointment.id, {
        date: DAY,
        startMinute: 600,
        durationMinutes: 60,
        amountToman: 1.5,
      }),
    ).toEqual({ ok: false, error: 'amount_invalid' })

    expectViolation(
      await updateAppointmentDetails(appointment.id, {
        date: DAY,
        startMinute: 600,
        durationMinutes: 5000,
        amountToman: 0,
      }),
      'invalid_duration',
    )

    expect(await db.appointments.get(appointment.id)).toEqual(appointment)
  })

  it('lets a cancelled appointment move over an occupied time', async () => {
    await book({ startMinute: 600, durationMinutes: 60 })
    const cancelled = await book({
      startMinute: 800,
      durationMinutes: 60,
      status: 'cancelled',
    })

    const result = await updateAppointmentDetails(cancelled.id, {
      date: DAY,
      startMinute: 600,
      durationMinutes: 60,
      amountToman: 0,
    })
    expect(result.ok).toBe(true)
  })
})

// ===== changeAppointmentStatus =====

describe('changeAppointmentStatus', () => {
  it('changes the status', async () => {
    const appointment = await book()

    const result = await changeAppointmentStatus(appointment.id, 'completed')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.appointment.status).toBe('completed')
    expect(result.appointment.updatedAt).toBeGreaterThanOrEqual(
      appointment.updatedAt,
    )
    expect((await db.appointments.get(appointment.id))?.status).toBe(
      'completed',
    )
  })

  it('does nothing when the status is already the same', async () => {
    const appointment = await book()

    const result = await changeAppointmentStatus(appointment.id, 'reserved')

    expect(result).toEqual({ ok: true, appointment })
    expect(await db.appointments.get(appointment.id)).toEqual(appointment)
  })

  it('returns not_found for an unknown id', async () => {
    expect(await changeAppointmentStatus('missing-id', 'completed')).toEqual({
      ok: false,
      error: 'not_found',
    })
  })

  it('always allows cancelling', async () => {
    const appointment = await book()
    const result = await changeAppointmentStatus(appointment.id, 'cancelled')
    expect(result.ok).toBe(true)
  })

  it('restores a cancelled appointment when its time is still free', async () => {
    const appointment = await book({ status: 'cancelled' })
    const result = await changeAppointmentStatus(appointment.id, 'reserved')
    expect(result.ok).toBe(true)
  })

  it('refuses to restore a cancelled appointment whose time was taken', async () => {
    const original = await book({ startMinute: 600, durationMinutes: 60 })
    await changeAppointmentStatus(original.id, 'cancelled')
    const replacement = await book({ startMinute: 600, durationMinutes: 60 })

    const violation = expectViolation(
      await changeAppointmentStatus(original.id, 'reserved'),
      'time_conflict',
    )

    if (violation.reason !== 'time_conflict') return
    expect(violation.conflictingAppointmentId).toBe(replacement.id)
    // The appointment stays cancelled.
    expect((await db.appointments.get(original.id))?.status).toBe('cancelled')
  })

  it('refuses to restore a no-show appointment when the day became full', async () => {
    const [first] = await fillDay(DAY, MAX_APPOINTMENTS_PER_DAY)
    if (!first) throw new Error('Test setup failed')

    await changeAppointmentStatus(first.id, 'no_show')
    // Another appointment takes the freed place in the daily count.
    await book({ startMinute: 1000, durationMinutes: 10 })

    expectViolation(
      await changeAppointmentStatus(first.id, 'completed'),
      'daily_limit_reached',
    )
    expect((await db.appointments.get(first.id))?.status).toBe('no_show')
  })
})

// ===== setPaymentStatus =====

describe('setPaymentStatus', () => {
  it('marks an appointment as paid, even while it is only reserved', async () => {
    const appointment = await book()

    const result = await setPaymentStatus(appointment.id, 'paid')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.appointment.paymentStatus).toBe('paid')
    expect(result.appointment.status).toBe('reserved')
    expect((await db.appointments.get(appointment.id))?.paymentStatus).toBe(
      'paid',
    )
  })

  it('does nothing when the value is already the same', async () => {
    const appointment = await book()

    const result = await setPaymentStatus(appointment.id, 'unpaid')

    expect(result).toEqual({ ok: true, appointment })
    expect(await db.appointments.get(appointment.id)).toEqual(appointment)
  })

  it('returns not_found for an unknown id', async () => {
    expect(await setPaymentStatus('missing-id', 'paid')).toEqual({
      ok: false,
      error: 'not_found',
    })
  })
})

// ===== Read functions =====

describe('read functions', () => {
  it('getAppointmentById returns the appointment or undefined', async () => {
    const appointment = await book()
    expect(await getAppointmentById(appointment.id)).toEqual(appointment)
    expect(await getAppointmentById('missing-id')).toBeUndefined()
  })

  it('listAppointmentsByDate returns that start date only, earliest first, all statuses', async () => {
    const late = await book({ startMinute: 900 })
    const early = await book({ startMinute: 300 })
    const cancelled = await book({ startMinute: 600, status: 'cancelled' })
    await book({ date: NEXT_DAY, startMinute: 100 })

    const list = await listAppointmentsByDate(DAY)
    expect(list.map((a) => a.id)).toEqual([early.id, cancelled.id, late.id])
  })

  it('listAppointmentsByDate returns an empty list for a day without appointments', async () => {
    expect(await listAppointmentsByDate('2030-01-01')).toEqual([])
  })

  it('listAppointmentsForCustomer returns only that customer, newest first', async () => {
    const older = await book({ date: DAY, startMinute: 600 })
    const newerSameDay = await book({ date: DAY, startMinute: 900 })
    const newest = await book({ date: NEXT_DAY, startMinute: 100 })

    const other = await createCustomer({ name: 'مریم', phone: '09350000000' })
    if (!other.ok) throw new Error('Test setup failed')
    await book({ customerId: other.customer.id, date: DAY, startMinute: 1200 })

    const list = await listAppointmentsForCustomer(customerId)
    expect(list.map((a) => a.id)).toEqual([
      newest.id,
      newerSameDay.id,
      older.id,
    ])
  })

  it('keeps the appointments of a customer who was deleted later', async () => {
    const appointment = await book({ date: '2020-01-01', status: 'completed' })
    await softDeleteCustomer(customerId, DAY)

    expect(await listAppointmentsForCustomer(customerId)).toEqual([appointment])
  })
})