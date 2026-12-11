import { AlertIcon } from '../../app/icons'
import DailyTable from './DailyTable'
import PeriodPicker from './PeriodPicker'
import ReportSummaryCards from './ReportSummaryCards'
import RevenueChart from './RevenueChart'
import {
  getPeriodTitle,
  LOADING_MESSAGE,
  LOAD_ERROR_MESSAGE,
  RETRY_BUTTON,
} from './reportsMessages'
import { useReportsPage } from './useReportsPage'
import './ReportsPage.css'

// The Reports screen (Phase 8.13): choose a day, a week (Saturday to Friday)
// or a Jalali month, and see its four summary cards, a line chart of the daily
// revenue and a day-by-day table. A single day shows only the cards.
// It has no <h1>: the top bar (AppShell) already shows the page title.
//
// The root also has the class "appointments-page", so the spacing and the
// message and error classes below match the other screens.
function ReportsPage() {
  const { period, status, report, selectKind, goToPrevious, goToNext, retry } =
    useReportsPage()

  return (
    <section className="appointments-page reports-page">
      <PeriodPicker
        kind={period.kind}
        title={getPeriodTitle(period)}
        onSelectKind={selectKind}
        onPrevious={goToPrevious}
        onNext={goToNext}
      />

      {status === 'loading' && (
        <p className="appointments-page__message" role="status">
          {LOADING_MESSAGE}
        </p>
      )}

      {status === 'error' && (
        <div className="appointments-error" role="alert">
          <AlertIcon />
          <p className="appointments-error__text">{LOAD_ERROR_MESSAGE}</p>
          <button type="button" className="button button--secondary" onClick={retry}>
            {RETRY_BUTTON}
          </button>
        </div>
      )}

      {report !== null && (
        <>
          <ReportSummaryCards summary={report.summary} />
          {/* The chart and the table are for a week or a month. */}
          {period.kind !== 'day' && (
            <>
              <RevenueChart period={period} rows={report.dailyRows} />
              <DailyTable rows={report.dailyRows} summary={report.summary} />
            </>
          )}
        </>
      )}
    </section>
  )
}

export default ReportsPage
