import type { Appointment } from '../db/types'

// Pure calculations for the Dashboard (Phase 8.12). No database and no clock:
// the caller passes the appointments and the current time, so everything here
// is easy to test.

// The numbers of the four stat cards that are about today, plus the next
// appointment.
export interface TodayStats {
  // Appointments that occupy time today: reserved + completed. Cancelled and
  // no-show appointments are not counted (same rule as the 20-per-day limit).
  todayCount: number
  // Appointments that are still "reserved" today.
  remainingCount: number
  // Money earned today. Only appointments that are BOTH completed and paid
  // count as revenue (approved business rule).
  todayRevenueToman: number
  // The first reserved appointment that has not started yet, or null.
  nextAppointment: Appointment | null
}

// Finds the next appointment of today: the earliest RESERVED appointment whose
// start time has not passed yet. `nowMinute` is the current time in minutes
// after midnight (Tehran). An appointment that starts exactly now counts as
// "next". Ties are broken by creation time so the result never jumps around.
export function findNextAppointment(
  todayAppointments: readonly Appointment[],
  nowMinute: number,
): Appointment | null {
  let next: Appointment | null = null

  for (const appointment of todayAppointments) {
    if (appointment.status !== 'reserved' || appointment.startMinute < nowMinute) {
      continue
    }
    if (
      next === null ||
      appointment.startMinute < next.startMinute ||
      (appointment.startMinute === next.startMinute &&
        appointment.createdAt < next.createdAt)
    ) {
      next = appointment
    }
  }

  return next
}

// Calculates the stat cards of today from the appointments that START today.
export function computeTodayStats(
  todayAppointments: readonly Appointment[],
  nowMinute: number,
): TodayStats {
  let todayCount = 0
  let remainingCount = 0
  let todayRevenueToman = 0

  for (const appointment of todayAppointments) {
    if (appointment.status === 'reserved' || appointment.status === 'completed') {
      todayCount += 1
    }
    if (appointment.status === 'reserved') {
      remainingCount += 1
    }
    // Revenue = completed AND paid. A paid but still reserved appointment
    // (for example a deposit) is not revenue yet.
    if (appointment.status === 'completed' && appointment.paymentStatus === 'paid') {
      todayRevenueToman += appointment.amountToman
    }
  }

  return {
    todayCount,
    remainingCount,
    todayRevenueToman,
    nextAppointment: findNextAppointment(todayAppointments, nowMinute),
  }
}

// The money that customers still owe: the sum of the amounts of COMPLETED
// appointments that are not paid, whatever their date. It is tracked
// separately and never counted as revenue (approved business rule).
export function sumUnpaidToman(appointments: readonly Appointment[]): number {
  let total = 0
  for (const appointment of appointments) {
    if (appointment.status === 'completed' && appointment.paymentStatus === 'unpaid') {
      total += appointment.amountToman
    }
  }
  return total
}
