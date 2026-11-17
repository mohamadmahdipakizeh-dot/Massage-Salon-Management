import type { Appointment } from '../db/types'
import { occupiesTime } from './rules'

// Pure counting helpers for the Appointments screen (summary cards and the
// dots on the calendar). No database access: the caller passes the
// appointments in.

// Counts of one day's appointments, for the four summary cards.
export interface DaySummary {
  // Appointments that occupy time (reserved + completed). These are the ones
  // that count toward the 20-per-day limit.
  total: number
  reserved: number
  completed: number
  cancelled: number
  // Shown nowhere as its own card, but kept so the numbers can be explained.
  noShow: number
}

// Counts the given appointments by status. The caller passes the
// appointments of ONE day (for example today).
export function summarizeDay(
  appointments: ReadonlyArray<Pick<Appointment, 'status'>>,
): DaySummary {
  const summary: DaySummary = {
    total: 0,
    reserved: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
  }

  for (const appointment of appointments) {
    if (appointment.status === 'reserved') {
      summary.reserved += 1
    } else if (appointment.status === 'completed') {
      summary.completed += 1
    } else if (appointment.status === 'cancelled') {
      summary.cancelled += 1
    } else {
      summary.noShow += 1
    }
    if (occupiesTime(appointment)) {
      summary.total += 1
    }
  }
  return summary
}

// Returns the set of dates ("YYYY-MM-DD") that have at least one appointment
// occupying time (reserved or completed). The calendar shows a small dot on
// these days. A day that only has cancelled or no-show appointments gets no
// dot, because those appointments do not occupy the day.
export function getDatesWithAppointments(
  appointments: ReadonlyArray<Pick<Appointment, 'date' | 'status'>>,
): Set<string> {
  const dates = new Set<string>()
  for (const appointment of appointments) {
    if (occupiesTime(appointment)) {
      dates.add(appointment.date)
    }
  }
  return dates
}
