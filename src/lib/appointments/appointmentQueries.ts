import { db } from '../db/database'
import type { Appointment, Customer } from '../db/types'
import { getTodayInTehran } from '../time/today'
import { getDatesWithAppointments, summarizeDay } from './appointmentSummaries'
import type { DaySummary } from './appointmentSummaries'

// Read-only database queries for the Appointments screen. Everything the
// screen shows is read in ONE transaction, so the day list, the summary cards
// and the calendar dots always come from the same moment.

// One row of the day list: the appointment and its customer. `customer` is
// also found for customers deleted later (soft delete keeps the record), and
// is undefined only if the data is damaged.
export interface DayAppointmentItem {
  appointment: Appointment
  customer: Customer | undefined
}

// Everything the Appointments screen needs.
export interface AppointmentsOverview {
  // Appointments that START on the selected date, earliest first, with every
  // status. An appointment that started the evening before and runs past
  // midnight belongs to the day it started (approved).
  dayItems: DayAppointmentItem[]
  // Counts for the four summary cards. Always about TODAY, whichever date is
  // selected in the calendar (approved).
  todaySummary: DaySummary
  // Dates of the shown month that have at least one reserved or completed
  // appointment (the dots of the calendar).
  datesWithAppointments: Set<string>
}

interface OverviewRequest {
  // The date selected in the calendar ("YYYY-MM-DD").
  selectedDate: string
  // First and last day (inclusive) of the month shown in the calendar.
  monthStart: string
  monthEnd: string
  // Today's date in Tehran. Tests pass it in so they do not depend on the
  // real clock.
  today?: string
}

// Reads all appointments that start on one date, earliest first (ties are
// broken by creation time so the order never jumps around).
async function readAppointmentsOfDate(date: string): Promise<Appointment[]> {
  const appointments = await db.appointments.where('date').equals(date).toArray()
  return appointments.sort(
    (a, b) => a.startMinute - b.startMinute || a.createdAt - b.createdAt,
  )
}

// Loads the data of the Appointments screen (see AppointmentsOverview).
export async function loadAppointmentsOverview(
  request: OverviewRequest,
): Promise<AppointmentsOverview> {
  const today = request.today ?? getTodayInTehran()

  return db.transaction('r', db.appointments, db.customers, async () => {
    const dayAppointments = await readAppointmentsOfDate(request.selectedDate)
    const todayAppointments =
      today === request.selectedDate
        ? dayAppointments
        : await readAppointmentsOfDate(today)
    // Dates are "YYYY-MM-DD" text, so a text range works (inclusive ends).
    const monthAppointments = await db.appointments
      .where('date')
      .between(request.monthStart, request.monthEnd, true, true)
      .toArray()

    // One lookup for all customers of the day list.
    const customerIds = [
      ...new Set(dayAppointments.map((appointment) => appointment.customerId)),
    ]
    const customers = await db.customers.bulkGet(customerIds)
    const customersById = new Map<string, Customer>()
    customers.forEach((customer) => {
      if (customer) {
        customersById.set(customer.id, customer)
      }
    })

    return {
      dayItems: dayAppointments.map((appointment) => ({
        appointment,
        customer: customersById.get(appointment.customerId),
      })),
      todaySummary: summarizeDay(todayAppointments),
      datesWithAppointments: getDatesWithAppointments(monthAppointments),
    }
  })
}
