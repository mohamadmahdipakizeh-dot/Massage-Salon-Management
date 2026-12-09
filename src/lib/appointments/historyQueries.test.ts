import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/database'
import type { Appointment, Customer } from '../db/types'
import { loadHistoryItems } from './historyQueries'

// ===== Sample data =====

const TODAY = '2026-12-06'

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
    date: '2026-12-01',
    startMinute: 600,
    durationMinutes: 60,
    status: 'completed',
    paymentStatus: 'paid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 3000,
    updatedAt: 4000,
    ...overrides,
  }
}

beforeEach(async () => {
  await db.customers.clear()
  await db.appointments.clear()
})

describe('loadHistoryItems', () => {
  it('is empty when there are no appointments', async () => {
    expect(await loadHistoryItems(TODAY)).toEqual([])
  })

  it('contains only appointments before today', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'yesterday', date: '2026-12-05' }),
      makeAppointment({ id: 'today', date: TODAY }),
      makeAppointment({ id: 'tomorrow', date: '2026-12-07' }),
    ])

    const items = await loadHistoryItems(TODAY)
    expect(items.map((item) => item.appointment.id)).toEqual(['yesterday'])
  })

  it('shows every status, cancelled and no-show included', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'a1', status: 'reserved', startMinute: 100 }),
      makeAppointment({ id: 'a2', status: 'completed', startMinute: 200 }),
      makeAppointment({ id: 'a3', status: 'cancelled', startMinute: 300 }),
      makeAppointment({ id: 'a4', status: 'no_show', startMinute: 400 }),
    ])

    const items = await loadHistoryItems(TODAY)
    expect(items).toHaveLength(4)
  })

  it('sorts newest first: latest date, then latest start time', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'old', date: '2026-11-01', startMinute: 900 }),
      makeAppointment({ id: 'new-early', date: '2026-12-05', startMinute: 540 }),
      makeAppointment({ id: 'new-late', date: '2026-12-05', startMinute: 900 }),
    ])

    const items = await loadHistoryItems(TODAY)
    expect(items.map((item) => item.appointment.id)).toEqual(['new-late', 'new-early', 'old'])
  })

  it('attaches the customer, also a customer deleted later', async () => {
    await db.customers.bulkAdd([
      makeCustomer({ id: 'c1' }),
      makeCustomer({ id: 'c2', name: 'مریم', deletedAt: 9000 }),
    ])
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'a1', customerId: 'c1', startMinute: 100 }),
      makeAppointment({ id: 'a2', customerId: 'c2', startMinute: 200 }),
    ])

    const items = await loadHistoryItems(TODAY)
    const deleted = items.find((item) => item.appointment.id === 'a2')
    expect(deleted?.customer?.name).toBe('مریم')
    expect(deleted?.customer?.deletedAt).toBe(9000)
  })

  it('leaves the customer undefined when the record is missing', async () => {
    await db.appointments.add(makeAppointment({ customerId: 'ghost' }))
    const items = await loadHistoryItems(TODAY)
    expect(items).toHaveLength(1)
    expect(items[0]?.customer).toBeUndefined()
  })
})
