import { db } from '../db/database'
import type { Customer } from '../db/types'
import { getTodayInTehran } from '../time/today'
import type { DayAppointmentItem } from './appointmentQueries'

// Read-only database query for the History screen (Phase 8.11).

// Reads every PAST appointment (any status, cancelled and no-show included),
// newest first, each with its customer.
//
// "Past" means the appointment date is BEFORE today (Asia/Tehran): today's
// appointments belong to the Appointments screen, not to History (approved by
// the user). Newest first: the latest date, then the latest start time.
//
// Customers deleted later are still found (soft delete keeps the record, so
// History keeps their name and phone). `customer` is undefined only if the
// data is damaged. Everything is read in ONE transaction.
//
// `today` can be passed in so tests do not depend on the real clock.
export async function loadHistoryItems(
  today: string = getTodayInTehran(),
): Promise<DayAppointmentItem[]> {
  return db.transaction(
    'r',
    db.appointments,
    db.customers,
    async (): Promise<DayAppointmentItem[]> => {
      // Dates are "YYYY-MM-DD" text, so "below" means "earlier than today".
      const appointments = await db.appointments
        .where('date')
        .below(today)
        .toArray()
      appointments.sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.startMinute - a.startMinute ||
          b.createdAt - a.createdAt,
      )

      // One lookup for all customers of the list.
      const customerIds = [
        ...new Set(appointments.map((appointment) => appointment.customerId)),
      ]
      const customers = await db.customers.bulkGet(customerIds)
      const customersById = new Map<string, Customer>()
      customers.forEach((customer) => {
        if (customer) {
          customersById.set(customer.id, customer)
        }
      })

      return appointments.map((appointment) => ({
        appointment,
        customer: customersById.get(appointment.customerId),
      }))
    },
  )
}
