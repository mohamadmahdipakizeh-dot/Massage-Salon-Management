import type { Appointment } from '../db/types'
import { listDatesInPeriod } from './reportPeriods'
import type { ReportPeriod } from './reportPeriods'

// Pure calculations of the Reports screen (Phase 8.13). The caller passes the
// appointments of the period; nothing here reads the database or the clock.
//
// Approved money rules: REVENUE counts only appointments that are both
// COMPLETED and PAID. The money still owed (completed but unpaid) is tracked
// separately and never counted as revenue. Reserved, cancelled and no-show
// appointments never add money.

// The four numbers of the summary cards.
export interface ReportSummary {
  // Completed AND paid.
  revenueToman: number
  // Completed and NOT paid.
  unpaidToman: number
  completedCount: number
  cancelledCount: number
  noShowCount: number
}

// The numbers of one day, for the chart and the daily table.
export interface DailyRow {
  date: string
  completedCount: number
  revenueToman: number
  unpaidToman: number
}

// Adds up the appointments of a period.
export function summarizeReport(
  appointments: readonly Appointment[],
): ReportSummary {
  const summary: ReportSummary = {
    revenueToman: 0,
    unpaidToman: 0,
    completedCount: 0,
    cancelledCount: 0,
    noShowCount: 0,
  }

  for (const appointment of appointments) {
    if (appointment.status === 'completed') {
      summary.completedCount += 1
      if (appointment.paymentStatus === 'paid') {
        summary.revenueToman += appointment.amountToman
      } else {
        summary.unpaidToman += appointment.amountToman
      }
    } else if (appointment.status === 'cancelled') {
      summary.cancelledCount += 1
    } else if (appointment.status === 'no_show') {
      summary.noShowCount += 1
    }
  }

  return summary
}

// One row for EVERY day of the period, in date order. Days without completed
// appointments have zeros: the line chart needs every day as a point. The
// table shows only the days where `completedCount` is above 0.
// Appointments are placed on the day they START (same rule as the whole app).
export function buildDailyRows(
  appointments: readonly Appointment[],
  period: ReportPeriod,
): DailyRow[] {
  const rowsByDate = new Map<string, DailyRow>()
  for (const date of listDatesInPeriod(period)) {
    rowsByDate.set(date, {
      date,
      completedCount: 0,
      revenueToman: 0,
      unpaidToman: 0,
    })
  }

  for (const appointment of appointments) {
    const row = rowsByDate.get(appointment.date)
    // An appointment outside the period is ignored.
    if (row === undefined || appointment.status !== 'completed') {
      continue
    }
    row.completedCount += 1
    if (appointment.paymentStatus === 'paid') {
      row.revenueToman += appointment.amountToman
    } else {
      row.unpaidToman += appointment.amountToman
    }
  }

  return [...rowsByDate.values()]
}
