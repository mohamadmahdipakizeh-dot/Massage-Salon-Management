import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/database'
import type { Appointment, Customer } from '../db/types'
import { loadReminderCandidates } from './reminderQueries'

// 2026-12-09 10:30 in Tehran (UTC+03:30) is 07:00 UTC.
const NOW = new Date('2026-12-09T07:00:00Z')

function makeCustomer(overrides: Partial<Customer> = {}): Customer {
  return {
    id: 'c1',
    name: 'سارا',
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
    date: '2026-12-09',
    startMinute: 1080,
    durationMinutes: 60,
    status: 'reserved',
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 60,
    createdAt: 3000,
    updatedAt: 4000,
    ...overrides,
  }
}

beforeEach(async () => {
  await db.customers.clear()
  await db.appointments.clear()
})

describe('loadReminderCandidates', () => {
  it('is empty when there is no data', async () => {
    expect(await loadReminderCandidates(NOW)).toEqual([])
  })

  it('returns a reserved appointment with a reminder, with the customer name', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.add(makeAppointment())

    const result = await loadReminderCandidates(NOW)
    expect(result).toHaveLength(1)
    expect(result[0]?.appointment.id).toBe('a1')
    expect(result[0]?.customerName).toBe('سارا')
  })

  it('includes appointments that start tomorrow', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.add(makeAppointment({ id: 'tomorrow', date: '2026-12-10', startMinute: 30 }))

    const result = await loadReminderCandidates(NOW)
    expect(result.map((item) => item.appointment.id)).toEqual(['tomorrow'])
  })

  it('leaves out yesterday and the day after tomorrow', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'yesterday', date: '2026-12-08' }),
      makeAppointment({ id: 'later', date: '2026-12-11' }),
    ])

    expect(await loadReminderCandidates(NOW)).toEqual([])
  })

  it('leaves out other statuses and appointments without a reminder', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'completed', status: 'completed' }),
      makeAppointment({ id: 'cancelled', status: 'cancelled' }),
      makeAppointment({ id: 'no-show', status: 'no_show' }),
      makeAppointment({ id: 'off', reminderMinutes: null }),
      makeAppointment({ id: 'ok' }),
    ])

    const result = await loadReminderCandidates(NOW)
    expect(result.map((item) => item.appointment.id)).toEqual(['ok'])
  })

  it('still finds the name of a deleted customer', async () => {
    await db.customers.add(makeCustomer({ deletedAt: 5000 }))
    await db.appointments.add(makeAppointment())

    const result = await loadReminderCandidates(NOW)
    expect(result[0]?.customerName).toBe('سارا')
  })

  it('gives an empty name when the customer record is missing', async () => {
    await db.appointments.add(makeAppointment())

    const result = await loadReminderCandidates(NOW)
    expect(result[0]?.customerName).toBe('')
  })

  it('uses the Tehran date, not the UTC date', async () => {
    // 21:00 UTC on 12-09 is 00:30 on 12-10 in Tehran: "today" is 12-10.
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'tehran-today', date: '2026-12-10' }),
      makeAppointment({ id: 'old', date: '2026-12-08' }),
    ])

    const result = await loadReminderCandidates(new Date('2026-12-09T21:00:00Z'))
    expect(result.map((item) => item.appointment.id)).toEqual(['tehran-today'])
  })
})
