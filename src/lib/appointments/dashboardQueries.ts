import { db } from '../db/database'
import type { Customer } from '../db/types'
import { getTehranDateAndMinute } from '../backup/lastBackup'
import type { DayAppointmentItem } from './appointmentQueries'
import { computeTodayStats, sumUnpaidToman } from './dashboardStats'

// Read-only database query for the Dashboard (Phase 8.12).

// Everything the Dashboard shows.
export interface DashboardData {
  // Today's date ("YYYY-MM-DD", Gregorian, Tehran), as used by the data.
  today: string
  // Every appointment that STARTS today (any status), earliest first, each with
  // its customer. An appointment that started yesterday and runs past midnight
  // belongs to yesterday (same rule as the Appointments screen).
  todayItems: DayAppointmentItem[]
  // The first reserved appointment of today that has not started yet.
  nextItem: DayAppointmentItem | null
  todayCount: number
  remainingCount: number
  todayRevenueToman: number
  // Sum of the amounts of completed, unpaid appointments of ALL days.
  unpaidToman: number
}

// Loads the data of the Dashboard in ONE read transaction, so the list, the
// numbers and the next appointment come from the same moment.
//
// `now` can be passed in so tests do not depend on the real clock. The date
// and the time of day are both taken from it in Asia/Tehran.
export async function loadDashboardData(
  now: Date = new Date(),
): Promise<DashboardData> {
  const { date: today, minute: nowMinute } = getTehranDateAndMinute(now)

  return db.transaction(
    'r',
    db.appointments,
    db.customers,
    async (): Promise<DashboardData> => {
      const todayAppointments = await db.appointments
        .where('date')
        .equals(today)
        .toArray()
      // Earliest first; ties are broken by creation time.
      todayAppointments.sort(
        (a, b) => a.startMinute - b.startMinute || a.createdAt - b.createdAt,
      )

      // "paymentStatus" is indexed; the status is filtered in sumUnpaidToman.
      const unpaidAppointments = await db.appointments
        .where('paymentStatus')
        .equals('unpaid')
        .toArray()

      // One lookup for all customers of today's list.
      const customerIds = [
        ...new Set(todayAppointments.map((appointment) => appointment.customerId)),
      ]
      const customers = await db.customers.bulkGet(customerIds)
      const customersById = new Map<string, Customer>()
      customers.forEach((customer) => {
        if (customer) {
          customersById.set(customer.id, customer)
        }
      })

      const todayItems = todayAppointments.map((appointment) => ({
        appointment,
        customer: customersById.get(appointment.customerId),
      }))

      const stats = computeTodayStats(todayAppointments, nowMinute)
      // The next appointment is one of today's appointments, so its item
      // already exists in the list.
      const nextItem =
        todayItems.find((item) => item.appointment.id === stats.nextAppointment?.id) ??
        null

      return {
        today,
        todayItems,
        nextItem,
        todayCount: stats.todayCount,
        remainingCount: stats.remainingCount,
        todayRevenueToman: stats.todayRevenueToman,
        unpaidToman: sumUnpaidToman(unpaidAppointments),
      }
    },
  )
}
