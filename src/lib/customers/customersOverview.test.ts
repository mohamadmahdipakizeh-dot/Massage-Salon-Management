// The first import must be 'fake-indexeddb/auto' (see customerService.test.ts).
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createAppointment } from '../appointments/appointmentService'
import type { NewAppointmentInput } from '../appointments/appointmentService'
import { db } from '../db/database'
import type { Customer } from '../db/types'
import { loadCustomerOverview } from './customersOverview'
import { createCustomer, softDeleteCustomer } from './customersService'

const TODAY = '2026-11-05'

// Creates a customer through the real service.
async function addCustomer(name: string, phone: string): Promise<Customer> {
  const result = await createCustomer({ name, phone })
  if (!result.ok) {
    throw new Error(`Test setup failed: ${result.error}`)
  }
  return result.customer
}

// Creates an appointment through the real service (10:00, 60 minutes unless
// overridden). Tests use a different date for each appointment, so no two
// of them ever conflict.
async function book(
  customerId: string,
  overrides: Partial<NewAppointmentInput>,
): Promise<void> {
  const result = await createAppointment({
    customerId,
    date: TODAY,
    startMinute: 600,
    durationMinutes: 60,
    amountToman: 0,
    ...overrides,
  })
  if (!result.ok) {
    throw new Error(`Test setup failed: ${JSON.stringify(result)}`)
  }
}

beforeEach(async () => {
  await db.appointments.clear()
  await db.customers.clear()
})

describe('loadCustomerOverview', () => {
  it('returns empty results for an empty database', async () => {
    const overview = await loadCustomerOverview(TODAY)

    expect(overview.customers).toEqual([])
    expect(overview.summaries.size).toBe(0)
    expect(overview.upcomingReservedCount).toBe(0)
  })

  it('returns active customers sorted by name and leaves out deleted ones', async () => {
    await addCustomer('علی', '09120000001')
    const removed = await addCustomer('بهرام', '09120000002')
    await addCustomer('امیر', '09120000003')
    await softDeleteCustomer(removed.id, TODAY)

    const overview = await loadCustomerOverview(TODAY)
    expect(overview.customers.map((c) => c.name)).toEqual(['امیر', 'علی'])
  })

  it('summarizes the appointments of each customer', async () => {
    const withAppointments = await addCustomer('علی', '09120000001')
    const without = await addCustomer('مریم', '09120000002')

    await book(withAppointments.id, { date: '2026-10-01', status: 'completed' })
    await book(withAppointments.id, { date: '2026-10-10', status: 'completed' })
    await book(withAppointments.id, { date: '2026-10-20', status: 'cancelled' })
    await book(withAppointments.id, { date: '2026-12-01' })

    const overview = await loadCustomerOverview(TODAY)

    // The cancelled appointment is not counted; the future one is counted but
    // is not the "last" appointment.
    expect(overview.summaries.get(withAppointments.id)).toEqual({
      appointmentCount: 3,
      lastAppointmentDate: '2026-10-10',
    })
    expect(overview.summaries.get(without.id)).toBeUndefined()
  })

  it('counts reserved appointments from today on, for all customers', async () => {
    const a = await addCustomer('علی', '09120000001')
    const b = await addCustomer('مریم', '09120000002')

    await book(a.id, { date: TODAY }) // reserved today: counted
    await book(b.id, { date: '2026-12-01' }) // reserved future: counted
    await book(a.id, { date: '2026-10-01' }) // reserved in the past: not counted
    await book(a.id, { date: '2026-12-02', status: 'completed' }) // not reserved
    await book(b.id, { date: '2026-12-03', status: 'cancelled' }) // not reserved

    const overview = await loadCustomerOverview(TODAY)
    expect(overview.upcomingReservedCount).toBe(2)
  })

  it('uses the given date as "today"', async () => {
    const customer = await addCustomer('علی', '09120000001')
    await book(customer.id, { date: '2026-12-01' })

    const before = await loadCustomerOverview('2026-11-05')
    expect(before.upcomingReservedCount).toBe(1)
    expect(before.summaries.get(customer.id)?.lastAppointmentDate).toBeNull()

    const after = await loadCustomerOverview('2027-01-01')
    expect(after.upcomingReservedCount).toBe(0)
    expect(after.summaries.get(customer.id)?.lastAppointmentDate).toBe(
      '2026-12-01',
    )
  })
})