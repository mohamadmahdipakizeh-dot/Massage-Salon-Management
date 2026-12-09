import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/database'
import type { Appointment, Customer } from '../db/types'
import { loadDashboardData } from './dashboardQueries'

// ===== Sample data =====

// 2026-12-09 10:30 in Tehran (UTC+03:30) is 07:00 UTC.
const NOW = new Date('2026-12-09T07:00:00Z')
const TODAY = '2026-12-09'
const NOW_MINUTE = 630 // 10:30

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
    date: TODAY,
    startMinute: 700,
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

beforeEach(async () => {
  await db.customers.clear()
  await db.appointments.clear()
})

describe('loadDashboardData', () => {
  it('is empty and zero when there is no data', async () => {
    const data = await loadDashboardData(NOW)
    expect(data.today).toBe(TODAY)
    expect(data.todayItems).toEqual([])
    expect(data.nextItem).toBeNull()
    expect(data.todayCount).toBe(0)
    expect(data.remainingCount).toBe(0)
    expect(data.todayRevenueToman).toBe(0)
    expect(data.unpaidToman).toBe(0)
  })

  it('lists only the appointments that start today, earliest first', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'late', startMinute: 900 }),
      makeAppointment({ id: 'early', startMinute: 540 }),
      makeAppointment({ id: 'yesterday', date: '2026-12-08' }),
      makeAppointment({ id: 'tomorrow', date: '2026-12-10' }),
    ])

    const data = await loadDashboardData(NOW)
    expect(data.todayItems.map((item) => item.appointment.id)).toEqual(['early', 'late'])
  })

  it('attaches the customer, also a deleted one', async () => {
    await db.customers.bulkAdd([
      makeCustomer({ id: 'c1' }),
      makeCustomer({ id: 'c2', name: 'مریم احمدی', deletedAt: 5 }),
    ])
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'a1', customerId: 'c1', startMinute: 700 }),
      makeAppointment({ id: 'a2', customerId: 'c2', startMinute: 800 }),
      makeAppointment({ id: 'a3', customerId: 'ghost', startMinute: 900 }),
    ])

    const data = await loadDashboardData(NOW)
    expect(data.todayItems[0]?.customer?.name).toBe('علی رضایی')
    expect(data.todayItems[1]?.customer?.deletedAt).toBe(5)
    expect(data.todayItems[2]?.customer).toBeUndefined()
  })

  it('finds the next reserved appointment after the current time', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'past', startMinute: NOW_MINUTE - 60 }),
      makeAppointment({ id: 'next', startMinute: NOW_MINUTE + 30 }),
      makeAppointment({ id: 'later', startMinute: NOW_MINUTE + 120 }),
    ])

    const data = await loadDashboardData(NOW)
    expect(data.nextItem?.appointment.id).toBe('next')
    expect(data.nextItem?.customer?.id).toBe('c1')
  })

  it('has no next appointment when every reserved one has started', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.add(makeAppointment({ id: 'past', startMinute: NOW_MINUTE - 60 }))

    const data = await loadDashboardData(NOW)
    expect(data.nextItem).toBeNull()
    // It is still "remaining": it was never marked completed.
    expect(data.remainingCount).toBe(1)
  })

  it('calculates today counts and revenue', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'a', status: 'reserved', startMinute: 1000 }),
      makeAppointment({ id: 'b', status: 'completed', paymentStatus: 'paid', amountToman: 400000, startMinute: 100 }),
      makeAppointment({ id: 'c', status: 'completed', paymentStatus: 'unpaid', amountToman: 300000, startMinute: 200 }),
      makeAppointment({ id: 'd', status: 'cancelled', startMinute: 300 }),
      makeAppointment({ id: 'e', status: 'no_show', startMinute: 400 }),
    ])

    const data = await loadDashboardData(NOW)
    expect(data.todayCount).toBe(3)
    expect(data.remainingCount).toBe(1)
    expect(data.todayRevenueToman).toBe(400000)
  })

  it('sums the unpaid amounts of completed appointments of ALL days', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'old', date: '2026-10-01', status: 'completed', paymentStatus: 'unpaid', amountToman: 200000 }),
      makeAppointment({ id: 'today', status: 'completed', paymentStatus: 'unpaid', amountToman: 300000, startMinute: 100 }),
      makeAppointment({ id: 'paid', date: '2026-10-02', status: 'completed', paymentStatus: 'paid', amountToman: 999999 }),
      makeAppointment({ id: 'reserved', date: '2026-12-20', status: 'reserved', paymentStatus: 'unpaid', amountToman: 888888 }),
      makeAppointment({ id: 'cancelled', date: '2026-10-03', status: 'cancelled', paymentStatus: 'unpaid', amountToman: 777777 }),
    ])

    const data = await loadDashboardData(NOW)
    expect(data.unpaidToman).toBe(500000)
  })

  it('uses the Tehran date, not the UTC date', async () => {
    await db.customers.add(makeCustomer())
    await db.appointments.add(makeAppointment({ id: 'tehran-day', date: '2026-12-10', startMinute: 30 }))

    // 21:00 UTC on 9 Dec is 00:30 on 10 Dec in Tehran.
    const data = await loadDashboardData(new Date('2026-12-09T21:00:00Z'))
    expect(data.today).toBe('2026-12-10')
    expect(data.todayItems.map((item) => item.appointment.id)).toEqual(['tehran-day'])
  })
})
