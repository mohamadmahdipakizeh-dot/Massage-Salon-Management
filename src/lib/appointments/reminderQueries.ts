import { getTehranDateAndMinute } from '../backup/lastBackup'
import { db } from '../db/database'
import type { Customer } from '../db/types'
import type { ReminderCandidate } from './reminderDue'
import { addDays } from './time'

// Read-only database query for the in-app reminder (Phase 8.15, part 3).

// Loads the appointments whose reminder may be due soon: reserved appointments
// that have a reminder and START today or tomorrow (Tehran time), each with
// its customer's name.
//
// Why tomorrow too: an appointment at 00:30 tomorrow with a 60-minute reminder
// is due at 23:30 TODAY. Appointments of yesterday are never needed: they
// have already started. Cancelled, no-show and completed appointments and
// appointments without a reminder are left out here, so the screen does not
// have to filter them.
//
// Everything is read in ONE transaction, so the list and the names come from
// the same moment. `now` can be passed in so tests do not depend on the real
// clock.
export async function loadReminderCandidates(
  now: Date = new Date(),
): Promise<ReminderCandidate[]> {
  const { date: today } = getTehranDateAndMinute(now)
  const tomorrow = addDays(today, 1)

  return db.transaction('r', db.appointments, db.customers, async () => {
    const appointments = await db.appointments
      .where('date')
      .anyOf([today, tomorrow])
      .toArray()

    const wanted = appointments.filter(
      (appointment) =>
        appointment.status === 'reserved' && appointment.reminderMinutes !== null,
    )

    // One lookup for all customers (soft-deleted customers are still found).
    const customerIds = [...new Set(wanted.map((appointment) => appointment.customerId))]
    const customers = await db.customers.bulkGet(customerIds)
    const customersById = new Map<string, Customer>()
    customers.forEach((customer) => {
      if (customer) {
        customersById.set(customer.id, customer)
      }
    })

    return wanted.map((appointment) => ({
      appointment,
      // An empty name means the customer record is missing (damaged data).
      customerName: customersById.get(appointment.customerId)?.name ?? '',
    }))
  })
}
