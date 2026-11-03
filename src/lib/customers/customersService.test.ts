// The first import must be 'fake-indexeddb/auto': it installs an in-memory
// IndexedDB into the test environment BEFORE Dexie is loaded, so the real
// service code runs against a fake browser database.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/database'
import type { Appointment, Customer } from '../db/types'
import {
  createCustomer,
  findDuplicateCustomers,
  getCustomerById,
  listActiveCustomers,
  searchCustomers,
  softDeleteCustomer,
  updateCustomer,
} from './customersService'

// ===== Helpers =====

// Fixed "today" passed to softDeleteCustomer so tests never depend on the
// real clock.
const TODAY = '2026-11-03'

// Creates a customer through the real service and fails the test if the
// service rejects valid input.
async function addCustomer(name: string, phone: string): Promise<Customer> {
  const result = await createCustomer({ name, phone })
  if (!result.ok) {
    throw new Error(`Test setup failed: ${result.error}`)
  }
  return result.customer
}

// Writes an appointment straight into the database (the appointment service
// does not exist yet). Only the fields a test cares about need to be given.
async function addAppointment(
  customerId: string,
  overrides: Partial<Appointment> = {},
): Promise<Appointment> {
  const appointment: Appointment = {
    id: crypto.randomUUID(),
    customerId,
    date: TODAY,
    startMinute: 600,
    durationMinutes: 60,
    status: 'reserved',
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  }
  await db.appointments.add(appointment)
  return appointment
}

// Every test starts with empty tables, so tests cannot affect each other.
beforeEach(async () => {
  await db.customers.clear()
  await db.appointments.clear()
})

// ===== createCustomer =====

describe('createCustomer', () => {
  it('saves a valid customer', async () => {
    const result = await createCustomer({
      name: 'علی رضایی',
      phone: '09123456789',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.customer.name).toBe('علی رضایی')
    expect(result.customer.phone).toBe('09123456789')
    expect(result.customer.deletedAt).toBeNull()
    expect(result.customer.id.length).toBeGreaterThan(0)

    // The record really exists in the database, not only in the result.
    expect(await db.customers.get(result.customer.id)).toEqual(result.customer)
  })

  it('normalizes Persian digits and trims the name', async () => {
    const result = await createCustomer({
      name: '  مریم  ',
      phone: '۰۹۱۲ ۳۴۵ ۶۷۸۹',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.customer.name).toBe('مریم')
    expect(result.customer.phone).toBe('09123456789')
  })

  it('rejects an empty name and saves nothing', async () => {
    const result = await createCustomer({ name: '   ', phone: '09123456789' })

    expect(result).toEqual({ ok: false, error: 'name_required' })
    expect(await db.customers.count()).toBe(0)
  })

  it('rejects a missing phone and saves nothing', async () => {
    const result = await createCustomer({ name: 'علی', phone: '' })

    expect(result).toEqual({ ok: false, error: 'phone_required' })
    expect(await db.customers.count()).toBe(0)
  })

  it('rejects an invalid phone and saves nothing', async () => {
    const result = await createCustomer({ name: 'علی', phone: '12345' })

    expect(result).toEqual({ ok: false, error: 'phone_invalid' })
    expect(await db.customers.count()).toBe(0)
  })

  it('does not block a duplicate (the screen decides)', async () => {
    await addCustomer('علی', '09123456789')
    const second = await createCustomer({ name: 'علی', phone: '09123456789' })

    expect(second.ok).toBe(true)
    expect(await db.customers.count()).toBe(2)
  })
})

// ===== updateCustomer =====

describe('updateCustomer', () => {
  it('changes name and phone and keeps the other fields', async () => {
    const original = await addCustomer('علی', '09123456789')

    const result = await updateCustomer(original.id, {
      name: 'علی اکبری',
      phone: '09350000000',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.customer.name).toBe('علی اکبری')
    expect(result.customer.phone).toBe('09350000000')
    expect(result.customer.id).toBe(original.id)
    expect(result.customer.createdAt).toBe(original.createdAt)
    expect(result.customer.deletedAt).toBeNull()

    expect(await db.customers.get(original.id)).toEqual(result.customer)
  })

  it('returns not_found for an unknown id', async () => {
    const result = await updateCustomer('missing-id', {
      name: 'علی',
      phone: '09123456789',
    })
    expect(result).toEqual({ ok: false, error: 'not_found' })
  })

  it('returns not_found for a deleted customer and does not change it', async () => {
    const customer = await addCustomer('علی', '09123456789')
    await softDeleteCustomer(customer.id, TODAY)
    const deletedBefore = await db.customers.get(customer.id)

    const result = await updateCustomer(customer.id, {
      name: 'نام جدید',
      phone: '09350000000',
    })

    expect(result).toEqual({ ok: false, error: 'not_found' })
    expect(await db.customers.get(customer.id)).toEqual(deletedBefore)
  })

  it('rejects invalid input and leaves the customer unchanged', async () => {
    const customer = await addCustomer('علی', '09123456789')

    const result = await updateCustomer(customer.id, {
      name: 'علی',
      phone: 'abc',
    })

    expect(result.ok).toBe(false)
    expect(await db.customers.get(customer.id)).toEqual(customer)
  })
})

// ===== getCustomerById =====

describe('getCustomerById', () => {
  it('returns an active customer', async () => {
    const customer = await addCustomer('علی', '09123456789')
    expect(await getCustomerById(customer.id)).toEqual(customer)
  })

  it('returns undefined for an unknown id', async () => {
    expect(await getCustomerById('missing-id')).toBeUndefined()
  })

  it('still returns a deleted customer (History needs it)', async () => {
    const customer = await addCustomer('علی', '09123456789')
    await softDeleteCustomer(customer.id, TODAY)

    const found = await getCustomerById(customer.id)
    expect(found?.name).toBe('علی')
    expect(found?.deletedAt).not.toBeNull()
  })
})

// ===== listActiveCustomers and searchCustomers =====

describe('listActiveCustomers', () => {
  it('returns active customers sorted by name', async () => {
    await addCustomer('علی', '09120000001')
    await addCustomer('بهرام', '09120000002')
    await addCustomer('امیر', '09120000003')

    const list = await listActiveCustomers()
    expect(list.map((c) => c.name)).toEqual(['امیر', 'بهرام', 'علی'])
  })

  it('does not include deleted customers', async () => {
    await addCustomer('علی', '09120000001')
    const removed = await addCustomer('بهرام', '09120000002')
    await softDeleteCustomer(removed.id, TODAY)

    const list = await listActiveCustomers()
    expect(list.map((c) => c.name)).toEqual(['علی'])
  })

  it('returns an empty list when there are no customers', async () => {
    expect(await listActiveCustomers()).toEqual([])
  })
})

describe('searchCustomers', () => {
  it('finds by part of the name', async () => {
    await addCustomer('علی رضایی', '09121111111')
    await addCustomer('مریم احمدی', '09352222222')

    const found = await searchCustomers('رضا')
    expect(found.map((c) => c.name)).toEqual(['علی رضایی'])
  })

  it('finds by part of the phone number', async () => {
    await addCustomer('علی رضایی', '09121111111')
    await addCustomer('مریم احمدی', '09352222222')

    const found = await searchCustomers('0935')
    expect(found.map((c) => c.name)).toEqual(['مریم احمدی'])
  })

  it('treats Arabic letter variants as the same letter', async () => {
    await addCustomer('کیان', '09121111111')

    // Arabic kaf (ك) and Arabic yeh (ي) typed instead of the Persian ones.
    const found = await searchCustomers('كيان')
    expect(found.map((c) => c.name)).toEqual(['کیان'])
  })

  it('returns everyone for an empty query', async () => {
    await addCustomer('علی', '09120000001')
    await addCustomer('بهرام', '09120000002')

    expect((await searchCustomers('')).length).toBe(2)
  })

  it('never returns deleted customers', async () => {
    const customer = await addCustomer('علی رضایی', '09121111111')
    await softDeleteCustomer(customer.id, TODAY)

    expect(await searchCustomers('علی')).toEqual([])
  })
})

// ===== findDuplicateCustomers =====

describe('findDuplicateCustomers', () => {
  it('reports a customer with the same phone', async () => {
    const existing = await addCustomer('علی', '09123456789')

    const matches = await findDuplicateCustomers({
      name: 'کس دیگر',
      phone: '09123456789',
    })

    expect(matches.length).toBe(1)
    expect(matches[0]?.customer.id).toBe(existing.id)
    expect(matches[0]?.matchesPhone).toBe(true)
  })

  it('reports a customer with the same name', async () => {
    const existing = await addCustomer('علی', '09123456789')

    const matches = await findDuplicateCustomers({
      name: 'علی',
      phone: '09350000000',
    })

    expect(matches.length).toBe(1)
    expect(matches[0]?.customer.id).toBe(existing.id)
    expect(matches[0]?.matchesName).toBe(true)
  })

  it('ignores the customer being edited', async () => {
    const existing = await addCustomer('علی', '09123456789')

    const matches = await findDuplicateCustomers(
      { name: 'علی', phone: '09123456789' },
      existing.id,
    )
    expect(matches).toEqual([])
  })

  it('ignores deleted customers', async () => {
    const existing = await addCustomer('علی', '09123456789')
    await softDeleteCustomer(existing.id, TODAY)

    const matches = await findDuplicateCustomers({
      name: 'علی',
      phone: '09123456789',
    })
    expect(matches).toEqual([])
  })

  it('returns an empty list when the input is invalid', async () => {
    await addCustomer('علی', '09123456789')

    expect(await findDuplicateCustomers({ name: '', phone: '' })).toEqual([])
  })
})

// ===== softDeleteCustomer =====

describe('softDeleteCustomer', () => {
  it('marks a customer without appointments as deleted but keeps the record', async () => {
    const customer = await addCustomer('علی', '09123456789')

    const result = await softDeleteCustomer(customer.id, TODAY)
    expect(result).toEqual({ ok: true })

    const stored = await db.customers.get(customer.id)
    expect(stored).toBeDefined()
    expect(stored?.deletedAt).not.toBeNull()
    expect(stored?.name).toBe('علی')
  })

  it('returns not_found for an unknown id', async () => {
    const result = await softDeleteCustomer('missing-id', TODAY)
    expect(result).toEqual({ ok: false, error: 'not_found' })
  })

  it('returns not_found when the customer is already deleted', async () => {
    const customer = await addCustomer('علی', '09123456789')
    await softDeleteCustomer(customer.id, TODAY)

    const second = await softDeleteCustomer(customer.id, TODAY)
    expect(second).toEqual({ ok: false, error: 'not_found' })
  })

  it('blocks deletion when a future reserved appointment exists', async () => {
    const customer = await addCustomer('علی', '09123456789')
    const later = await addAppointment(customer.id, {
      date: '2026-11-10',
      startMinute: 900,
    })
    const sooner = await addAppointment(customer.id, {
      date: '2026-11-05',
      startMinute: 600,
    })

    const result = await softDeleteCustomer(customer.id, TODAY)

    expect(result.ok).toBe(false)
    if (result.ok) return
    if (result.error !== 'has_future_appointments') {
      throw new Error(`Unexpected error: ${result.error}`)
    }

    // The blocking appointments are returned sorted by date and time.
    expect(result.appointments.map((a) => a.id)).toEqual([sooner.id, later.id])

    // Nothing was changed.
    const stored = await db.customers.get(customer.id)
    expect(stored?.deletedAt).toBeNull()
  })

  it('blocks deletion for a reserved appointment today', async () => {
    const customer = await addCustomer('علی', '09123456789')
    await addAppointment(customer.id, { date: TODAY })

    const result = await softDeleteCustomer(customer.id, TODAY)
    expect(result.ok).toBe(false)
  })

  it('allows deletion when the only reserved appointment is in the past', async () => {
    const customer = await addCustomer('علی', '09123456789')
    await addAppointment(customer.id, { date: '2026-11-02' })

    const result = await softDeleteCustomer(customer.id, TODAY)
    expect(result).toEqual({ ok: true })
  })

  it('does not count completed, cancelled or no-show appointments', async () => {
    const customer = await addCustomer('علی', '09123456789')
    await addAppointment(customer.id, { date: '2026-11-10', status: 'completed' })
    await addAppointment(customer.id, { date: '2026-11-11', status: 'cancelled' })
    await addAppointment(customer.id, { date: '2026-11-12', status: 'no_show' })

    const result = await softDeleteCustomer(customer.id, TODAY)
    expect(result).toEqual({ ok: true })
  })

  it('ignores future appointments of other customers', async () => {
    const customer = await addCustomer('علی', '09123456789')
    const other = await addCustomer('مریم', '09350000000')
    await addAppointment(other.id, { date: '2026-11-10' })

    const result = await softDeleteCustomer(customer.id, TODAY)
    expect(result).toEqual({ ok: true })
  })

  it('keeps the appointments of a deleted customer', async () => {
    const customer = await addCustomer('علی', '09123456789')
    const past = await addAppointment(customer.id, {
      date: '2026-10-01',
      status: 'completed',
    })

    await softDeleteCustomer(customer.id, TODAY)

    expect(await db.appointments.get(past.id)).toEqual(past)
  })
})