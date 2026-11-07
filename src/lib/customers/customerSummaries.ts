import type { Appointment, EntityId } from '../db/types'

// Numbers shown on the Customers page, calculated from appointments.
// Pure functions: the caller loads the appointments and passes "today"
// (Tehran date, "YYYY-MM-DD") in, so nothing here reads the database or the
// clock.

// What the Customers page shows for one customer.
export interface CustomerSummary {
  // Number of appointments, not counting cancelled ones (a cancelled
  // appointment is treated as if it never existed).
  appointmentCount: number
  // Start date of the most recent appointment that is not cancelled and is
  // dated today or earlier. Null when there is none (no appointments, or only
  // future ones).
  lastAppointmentDate: string | null
}

// Used for customers who have no appointments at all.
export const EMPTY_CUSTOMER_SUMMARY: CustomerSummary = Object.freeze({
  appointmentCount: 0,
  lastAppointmentDate: null,
})

// Builds one summary per customer id from a list of appointments.
// Customers without any (non-cancelled) appointment are not in the map; use
// `map.get(id) ?? EMPTY_CUSTOMER_SUMMARY`.
export function summarizeAppointmentsByCustomer(
  appointments: readonly Appointment[],
  today: string,
): Map<EntityId, CustomerSummary> {
  const summaries = new Map<EntityId, CustomerSummary>()

  for (const appointment of appointments) {
    if (appointment.status === 'cancelled') {
      continue
    }

    const summary = summaries.get(appointment.customerId) ?? {
      appointmentCount: 0,
      lastAppointmentDate: null,
    }
    summary.appointmentCount += 1

    // "YYYY-MM-DD" dates compare correctly as plain text.
    const isPastOrToday = appointment.date <= today
    const isLater =
      summary.lastAppointmentDate === null ||
      appointment.date > summary.lastAppointmentDate
    if (isPastOrToday && isLater) {
      summary.lastAppointmentDate = appointment.date
    }

    summaries.set(appointment.customerId, summary)
  }

  return summaries
}

// Counts appointments that are still ahead: status "reserved" and dated today
// or later (same meaning of "future" as the customer-delete rule).
export function countUpcomingReservedAppointments(
  appointments: readonly Appointment[],
  today: string,
): number {
  return appointments.filter(
    (appointment) =>
      appointment.status === 'reserved' && appointment.date >= today,
  ).length
}