import { db } from '../db/database'
import type { Appointment, Customer, EntityId } from '../db/types'
import { getTodayInTehran } from '../time/today'
import {
  cleanCustomerInput,
  customerMatchesQuery,
  findPossibleDuplicates,
  sortCustomersByName,
} from '../../features/customers/customersLogic'
import type {
  CustomerInput,
  CustomerInputError,
  DuplicateMatch,
} from '../../features/customers/customersLogic'

// Database operations for customers. All the rules (cleaning, searching,
// duplicate detection) live in customerLogic.ts; this file only reads and
// writes the database and applies those rules.
//
// Every function returns a result object instead of throwing for expected
// problems (invalid input, customer not found), so the screens can show a
// clear message for each reason.

// ===== Result types =====

// Result of creating or editing a customer.
// 'not_found' means the customer does not exist or was already deleted.
export type SaveCustomerResult =
  | { ok: true; customer: Customer }
  | { ok: false; error: CustomerInputError | 'not_found' }

// Result of deleting a customer.
export type DeleteCustomerResult =
  | { ok: true }
  | { ok: false; error: 'not_found' }
  // The customer still has future appointments. Nothing was changed; the user
  // must cancel these appointments first.
  | {
      ok: false
      error: 'has_future_appointments'
      appointments: Appointment[]
    }

// ===== Create and edit =====

// Creates a new customer. The input is cleaned and checked first.
// It does NOT block possible duplicates: the screen should call
// findDuplicateCustomers before saving, show the user the matches, and
// only then call this function if the user confirms.
export async function createCustomer(
  input: CustomerInput,
): Promise<SaveCustomerResult> {
  const cleaned = cleanCustomerInput(input)
  if (!cleaned.ok) {
    return cleaned
  }

  const now = Date.now()
  const customer: Customer = {
    // randomUUID needs a secure context (HTTPS or localhost).
    id: crypto.randomUUID(),
    name: cleaned.value.name,
    phone: cleaned.value.phone,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }

  await db.customers.add(customer)
  return { ok: true, customer }
}

// Changes the name and phone of an existing, active customer.
// It runs inside a transaction so the customer cannot be deleted by another
// browser tab between reading it and saving the change.
export async function updateCustomer(
  customerId: EntityId,
  input: CustomerInput,
): Promise<SaveCustomerResult> {
  const cleaned = cleanCustomerInput(input)
  if (!cleaned.ok) {
    return cleaned
  }

  return db.transaction(
    'rw',
    db.customers,
    async (): Promise<SaveCustomerResult> => {
      const existing = await db.customers.get(customerId)
      if (!existing || existing.deletedAt !== null) {
        return { ok: false, error: 'not_found' }
      }

      const updated: Customer = {
        ...existing,
        name: cleaned.value.name,
        phone: cleaned.value.phone,
        updatedAt: Date.now(),
      }
      await db.customers.put(updated)
      return { ok: true, customer: updated }
    },
  )
}

// ===== Read =====

// Returns one customer by id, INCLUDING deleted customers, or undefined if
// the id does not exist. History needs this to show the name and phone of a
// customer who was deleted later.
export async function getCustomerById(
  customerId: EntityId,
): Promise<Customer | undefined> {
  return db.customers.get(customerId)
}

// Returns all active (not deleted) customers sorted by name.
export async function listActiveCustomers(): Promise<Customer[]> {
  // deletedAt is not indexed (IndexedDB cannot index null), so active
  // customers are filtered here, in code.
  const customers = await db.customers
    .filter((customer) => customer.deletedAt === null)
    .toArray()
  return sortCustomersByName(customers)
}

// Searches active customers by name or phone number (see
// customerMatchesQuery). An empty query returns everyone. The result is
// sorted by name.
export async function searchCustomers(query: string): Promise<Customer[]> {
  const customers = await listActiveCustomers()
  return customers.filter((customer) => customerMatchesQuery(customer, query))
}

// Finds active customers who may be the same person as the one the user is
// about to save (same phone or same name). Returns an empty list when the
// input itself is not valid. `ignoreId` is the customer being edited.
// This only REPORTS candidates; the user decides what to do.
export async function findDuplicateCustomers(
  input: CustomerInput,
  ignoreId?: EntityId,
): Promise<DuplicateMatch[]> {
  const cleaned = cleanCustomerInput(input)
  if (!cleaned.ok) {
    return []
  }

  const customers = await db.customers.toArray()
  return findPossibleDuplicates(cleaned.value, customers, ignoreId)
}

// ===== Delete =====

// "Deletes" a customer by marking it (soft delete): the customer disappears
// from lists and search, but the record stays so History keeps the name and
// phone of completed appointments.
//
// Rule: a customer with future appointments cannot be deleted. A future
// appointment is a `reserved` appointment dated today or later (Tehran date).
// In that case nothing is changed and the appointments are returned, so the
// user can cancel them first.
//
// The check and the change happen in one transaction, so an appointment added
// in another tab cannot slip in between them.
// `today` can be passed in so tests do not depend on the real clock.
export async function softDeleteCustomer(
  customerId: EntityId,
  today: string = getTodayInTehran(),
): Promise<DeleteCustomerResult> {
  return db.transaction(
    'rw',
    db.customers,
    db.appointments,
    async (): Promise<DeleteCustomerResult> => {
      const customer = await db.customers.get(customerId)
      if (!customer || customer.deletedAt !== null) {
        return { ok: false, error: 'not_found' }
      }

      // Dates are "YYYY-MM-DD" text, which compares correctly as text.
      const futureAppointments = await db.appointments
        .where('customerId')
        .equals(customerId)
        .filter(
          (appointment) =>
            appointment.status === 'reserved' && appointment.date >= today,
        )
        .toArray()

      if (futureAppointments.length > 0) {
        futureAppointments.sort(
          (a, b) =>
            a.date.localeCompare(b.date) || a.startMinute - b.startMinute,
        )
        return {
          ok: false,
          error: 'has_future_appointments',
          appointments: futureAppointments,
        }
      }

      const now = Date.now()
      await db.customers.update(customerId, { deletedAt: now, updatedAt: now })
      return { ok: true }
    },
  )
}