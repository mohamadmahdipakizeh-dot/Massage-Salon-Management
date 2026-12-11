import type { DailyRow, ReportSummary } from '../../lib/reports/reportStats'
import {
  formatAmount,
  formatCount,
  formatShortJalaliDate,
  TABLE_COLUMN_COMPLETED,
  TABLE_COLUMN_DATE,
  TABLE_COLUMN_REVENUE,
  TABLE_COLUMN_UNPAID,
  TABLE_EMPTY,
  TABLE_TITLE,
  TABLE_TOTAL,
  TABLE_UNIT_NOTE,
} from './reportsMessages'

interface DailyTableProps {
  // One row for every day of the period; only the days with completed
  // appointments are listed.
  rows: readonly DailyRow[]
  // The totals of the whole period, shown in the last row.
  summary: ReportSummary
}

// The day-by-day table of a week or a month: date, completed appointments,
// revenue and unpaid money, with the totals at the bottom. Days without any
// completed appointment are not listed.
function DailyTable({ rows, summary }: DailyTableProps) {
  const activeRows = rows.filter((row) => row.completedCount > 0)

  return (
    <section className="reports-card" aria-labelledby="reports-table-title">
      <h2 id="reports-table-title" className="reports-section-title">
        {TABLE_TITLE}
      </h2>

      {activeRows.length === 0 ? (
        <p className="reports-empty">{TABLE_EMPTY}</p>
      ) : (
        <>
          <p className="reports-chart__unit">{TABLE_UNIT_NOTE}</p>
          {/* The wrapper scrolls the table sideways on a very narrow screen,
              so the page itself never gets a horizontal scroll. */}
          <div className="reports-table-wrap">
            <table className="reports-table">
              <thead>
                <tr>
                  <th scope="col">{TABLE_COLUMN_DATE}</th>
                  <th scope="col">{TABLE_COLUMN_COMPLETED}</th>
                  <th scope="col">{TABLE_COLUMN_REVENUE}</th>
                  <th scope="col">{TABLE_COLUMN_UNPAID}</th>
                </tr>
              </thead>
              <tbody>
                {activeRows.map((row) => (
                  <tr key={row.date}>
                    <th scope="row">{formatShortJalaliDate(row.date)}</th>
                    <td>{formatCount(row.completedCount)}</td>
                    <td className="reports-table__money">{formatAmount(row.revenueToman)}</td>
                    <td className="reports-table__money">{formatAmount(row.unpaidToman)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{TABLE_TOTAL}</th>
                  <td>{formatCount(summary.completedCount)}</td>
                  <td className="reports-table__money">{formatAmount(summary.revenueToman)}</td>
                  <td className="reports-table__money">{formatAmount(summary.unpaidToman)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

export default DailyTable
