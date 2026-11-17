import { sortCustomersByName } from '../customers/customersLogic'
import { db } from '../db/database'
import type { Customer } from '../db/types'

// Loads the customers that can be chosen for a new appointment: every
// customer that is not deleted, sorted by name (Persian alphabet order).
// Deleted customers (soft delete) are left out, because a new appointment must
// not be booked for them.
export async function loadSelectableCustomers(): Promise<Customer[]> {
  const customers = await db.customers.toArray()
  return sortCustomersByName(
    customers.filter((customer) => customer.deletedAt === null),
  )
}
