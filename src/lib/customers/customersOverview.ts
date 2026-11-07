import { db } from '../db/database'
import type { Customer, EntityId } from '../db/types'
import { getTodayInTehran } from '../time/today'
import { sortCustomersByName } from './customersLogic'
import {
  countUpcomingReservedAppointments,
  summarizeAppointmentsByCustomer,
} from './customerSummaries'
import type { CustomerSummary } from './customerSummaries'

// Everything the Customers page needs, read from the database in one go.

export interface CustomerOverview {
  // Active (not deleted) customers, sorted by name.
  customers: Customer[]
  // Appointment count and last appointment date per customer id. A customer
  // with no appointments is missing from the map.
  summaries: Map<EntityId, CustomerSummary>
  // Reserved appointments dated today or later (for the stat card).
  upcomingReservedCount: number
}

// Reads customers and appointments inside ONE read-only transaction, so the
// lists and the numbers always come from the same moment (no half-updated
// screen if another tab changes data meanwhile). `today` can be passed in so
// tests do not depend on the real clock.
//
// All appointments are loaded and counted in code. For one salon (at most
// 20 appointments a day) this is small; if it ever becomes slow, the counting
// can move to an index later.
export async function loadCustomerOverview(
  today: string = getTodayInTehran(),
): Promise<CustomerOverview> {
  return db.transaction(
    'r',
    db.customers,
    db.appointments,
    async (): Promise<CustomerOverview> => {
      // deletedAt is not indexed (IndexedDB cannot index null), so active
      // customers are filtered here, in code.
      const customers = await db.customers
        .filter((customer) => customer.deletedAt === null)
        .toArray()
      const appointments = await db.appointments.toArray()

      return {
        customers: sortCustomersByName(customers),
        summaries: summarizeAppointmentsByCustomer(appointments, today),
        upcomingReservedCount: countUpcomingReservedAppointments(
          appointments,
          today,
        ),
      }
    },
  )
}