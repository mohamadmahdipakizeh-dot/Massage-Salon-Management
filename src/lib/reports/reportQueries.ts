import { db } from '../db/database'
import { buildDailyRows, summarizeReport } from './reportStats'
import type { DailyRow, ReportSummary } from './reportStats'
import type { ReportPeriod } from './reportPeriods'

// Read-only database query for the Reports screen (Phase 8.13).

// Everything the Reports screen shows for one period.
export interface ReportData {
  period: ReportPeriod
  summary: ReportSummary
  // One row for every day of the period (see buildDailyRows).
  dailyRows: DailyRow[]
}

// Loads the report of a period. The appointments that START between the first
// and the last day of the period (both included) are read in one go, and the
// summary and the daily rows are calculated from that same list, so they can
// never disagree.
export async function loadReport(period: ReportPeriod): Promise<ReportData> {
  // Dates are "YYYY-MM-DD" text, so a text range works (inclusive ends).
  const appointments = await db.appointments
    .where('date')
    .between(period.start, period.end, true, true)
    .toArray()

  return {
    period,
    summary: summarizeReport(appointments),
    dailyRows: buildDailyRows(appointments, period),
  }
}
