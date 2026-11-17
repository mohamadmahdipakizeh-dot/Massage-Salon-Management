// The first import must be 'fake-indexeddb/auto' (see
// appointmentService.test.ts): it installs an in-memory IndexedDB before
// Dexie is loaded.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createCustomer } from '../customers/customersService'
import { db } from '../db/database'
import { loadSelectableCustomers } from './appointmentCustomers'

beforeEach(async () => {
  await db.appointments.clear()
  await db.customers.clear()
})

describe('loadSelectableCustomers', () => {
  it('returns an empty list for an empty database', async () => {
    expect(await loadSelectableCustomers()).toEqual([])
  })

  it('returns customers sorted by name', async () => {
    await createCustomer({ name: 'مریم', phone: '09120000002' })
    await createCustomer({ name: 'امیر', phone: '09120000001' })

    const customers = await loadSelectableCustomers()
    expect(customers.map((customer) => customer.name)).toEqual(['امیر', 'مریم'])
  })

  it('leaves out deleted customers', async () => {
    await createCustomer({ name: 'علی', phone: '09120000003' })
    const removed = await createCustomer({ name: 'حذف‌شده', phone: '09120000004' })
    if (!removed.ok) {
      throw new Error('Test setup failed: could not create the customer')
    }
    await db.customers.update(removed.customer.id, { deletedAt: Date.now() })

    const customers = await loadSelectableCustomers()
    expect(customers.map((customer) => customer.name)).toEqual(['علی'])
  })
})
