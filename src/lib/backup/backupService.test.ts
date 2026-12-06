import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../db/database'
import type { Appointment, Customer } from '../db/types'
import { createBackupFile, parseBackup, serializeBackup } from './backupFormat'
import { createBackupFromDatabase, restoreFromBackupText } from './backupService'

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

// Text of a valid backup file that contains the given records.
function backupTextOf(customers: Customer[], appointments: Appointment[]): string {
  return serializeBackup(createBackupFile(customers, appointments))
}

// Reads everything that is currently in the database, in a fixed order.
async function readAll(): Promise<{ customers: Customer[]; appointments: Appointment[] }> {
  const customers = await db.customers.toArray()
  const appointments = await db.appointments.toArray()
  return {
    customers: customers.sort((a, b) => a.id.localeCompare(b.id)),
    appointments: appointments.sort((a, b) => a.id.localeCompare(b.id)),
  }
}

// Every test starts from an empty database.
beforeEach(async () => {
  await db.customers.clear()
  await db.appointments.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ===== createBackupFromDatabase =====

describe('createBackupFromDatabase', () => {
  it('makes a valid empty backup from an empty database', async () => {
    const backup = await createBackupFromDatabase()
    expect(backup.counts).toEqual({ customers: 0, appointments: 0 })
    expect(parseBackup(serializeBackup(backup)).ok).toBe(true)
  })

  it('contains every customer (also soft-deleted) and every appointment', async () => {
    await db.customers.bulkAdd([makeCustomer(), makeCustomer({ id: 'c2', deletedAt: 9000 })])
    await db.appointments.bulkAdd([makeAppointment(), makeAppointment({ id: 'a2', customerId: 'c2' })])

    const backup = await createBackupFromDatabase()
    expect(backup.counts).toEqual({ customers: 2, appointments: 2 })

    // The backup must be accepted by the same validator the restore uses.
    const parsed = parseBackup(serializeBackup(backup))
    expect(parsed.ok).toBe(true)
  })
})

// ===== restoreFromBackupText =====

describe('restoreFromBackupText', () => {
  it('replaces all current data with the backup content', async () => {
    // Current data that must disappear.
    await db.customers.bulkAdd([makeCustomer({ id: 'old', name: 'قدیمی' })])
    await db.appointments.bulkAdd([makeAppointment({ id: 'old-a', customerId: 'old' })])

    const customers = [makeCustomer({ id: 'c1' }), makeCustomer({ id: 'c2', deletedAt: 9000 })]
    const appointments = [
      makeAppointment({ id: 'a1', customerId: 'c1', massageType: 'سوئدی', amountToman: 1500000 }),
      makeAppointment({ id: 'a2', customerId: 'c2', reminderMinutes: null }),
    ]

    const result = await restoreFromBackupText(backupTextOf(customers, appointments))
    expect(result).toEqual({ ok: true, counts: { customers: 2, appointments: 2 } })
    expect(await readAll()).toEqual({ customers, appointments })
  })

  it('an empty backup empties the database (restore means replace)', async () => {
    await db.customers.bulkAdd([makeCustomer()])
    await db.appointments.bulkAdd([makeAppointment()])

    const result = await restoreFromBackupText(backupTextOf([], []))
    expect(result.ok).toBe(true)
    expect(await readAll()).toEqual({ customers: [], appointments: [] })
  })

  it('export followed by restore gives back the same data', async () => {
    const customers = [makeCustomer(), makeCustomer({ id: 'c2', deletedAt: 9000 })]
    const appointments = [makeAppointment(), makeAppointment({ id: 'a2', customerId: 'c2', notes: 'یادداشت' })]
    await db.customers.bulkAdd(customers)
    await db.appointments.bulkAdd(appointments)

    const text = serializeBackup(await createBackupFromDatabase())
    await db.customers.clear()
    await db.appointments.clear()

    expect((await restoreFromBackupText(text)).ok).toBe(true)
    expect(await readAll()).toEqual({ customers, appointments })
  })

  it('rejects a bad file and leaves the database untouched', async () => {
    await db.customers.bulkAdd([makeCustomer()])
    await db.appointments.bulkAdd([makeAppointment()])
    const before = await readAll()

    const result = await restoreFromBackupText('this is not a backup')
    expect(result).toEqual({ ok: false, reason: 'invalid_file', error: { code: 'not_json' } })
    expect(await readAll()).toEqual(before)
  })

  it('rejects a file that points at a missing customer', async () => {
    await db.customers.bulkAdd([makeCustomer()])
    const before = await readAll()

    const text = backupTextOf([makeCustomer({ id: 'x' })], [makeAppointment({ customerId: 'missing' })])
    const result = await restoreFromBackupText(text)
    expect(result.ok).toBe(false)
    expect(await readAll()).toEqual(before)
  })

  it('keeps the old data when writing fails half way (rollback)', async () => {
    await db.customers.bulkAdd([makeCustomer({ id: 'old' })])
    await db.appointments.bulkAdd([makeAppointment({ id: 'old-a', customerId: 'old' })])
    const before = await readAll()

    // The customers are cleared and re-added first; then the appointments
    // write fails. The transaction must undo everything it did before.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(db.appointments, 'bulkAdd').mockRejectedValueOnce(new Error('disk full'))

    const text = backupTextOf([makeCustomer({ id: 'new' })], [makeAppointment({ id: 'new-a', customerId: 'new' })])
    const result = await restoreFromBackupText(text)

    expect(result).toEqual({ ok: false, reason: 'write_failed' })
    expect(await readAll()).toEqual(before)
  })
})
