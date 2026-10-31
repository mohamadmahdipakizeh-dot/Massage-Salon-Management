import Dexie from 'dexie'
import type { Table } from 'dexie'
import type { Appointment, Customer, EntityId } from './types'

// The local database of MSM, stored in the browser's IndexedDB.
// Dexie is a small library that makes IndexedDB easy to use.
// The data lives on this device and stays after the app is closed.
class MsmDatabase extends Dexie {
  // `declare` only tells TypeScript that these properties exist.
  // Dexie creates the real tables itself from the schema below, and
  // `declare` guarantees no class-field code overwrites them.
  declare customers: Table<Customer, EntityId>
  declare appointments: Table<Appointment, EntityId>

  constructor() {
    // The name of the database as it appears in the browser (DevTools).
    super('msm-db')

    // Schema, version 1.
    // In each string, the FIRST name is the primary key; the others are
    // indexes. Only properties we search or sort by need an index; the other
    // properties (e.g. amountToman) are stored anyway.
    // - [date+startMinute] is a compound index: it lets us read one day's
    //   appointments already sorted by time, and read History newest-first.
    // - `date` alone is used for date-range reports.
    // - No index is "unique" (&): possible duplicate customers must be shown
    //   to the user for review, not rejected by the database.
    //
    // IMPORTANT: once real data exists, never edit version 1. To change the
    // indexes later, add a new `this.version(2).stores({...})` block.
    this.version(1).stores({
      customers: 'id, name, phone',
      appointments:
        'id, customerId, date, [date+startMinute], status, paymentStatus',
    })
  }
}

// The single database object used by the whole app.
export const db = new MsmDatabase()

// Opens the database and reports whether it worked.
// It returns false instead of throwing, so a storage problem (for example a
// browser that blocks IndexedDB) does not crash the whole app at startup.
// For now the error is only written to the Console; a user-friendly message
// will be added in a later phase.
export async function openDatabase(): Promise<boolean> {
  try {
    await db.open()
    return true
  } catch (error) {
    console.error('MSM: could not open the local database.', error)
    return false
  }
}