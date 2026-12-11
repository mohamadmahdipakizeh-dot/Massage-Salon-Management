import { useEffect, useState } from 'react'
import { getTodayInTehran } from '../../lib/time/today'
import { loadReport } from '../../lib/reports/reportQueries'
import type { ReportData } from '../../lib/reports/reportQueries'
import { getPeriodOf, shiftPeriod } from '../../lib/reports/reportPeriods'
import type { PeriodKind, ReportPeriod } from '../../lib/reports/reportPeriods'

// 'loading' = the report of the chosen period is being read, 'ready' = it is
// shown, 'error' = the read failed.
type LoadStatus = 'loading' | 'ready' | 'error'

// A text that identifies a period (used to tell whether the data on screen is
// the data of the period that is chosen now).
function getPeriodKey(period: ReportPeriod): string {
  return `${period.kind}:${period.start}:${period.end}`
}

// All state and logic of the Reports screen (Phase 8.13): the chosen period,
// moving to the previous/next one, and reading its report. The page component
// only draws what this hook returns.
export function useReportsPage() {
  // The screen opens on the current Jalali month.
  const [period, setPeriod] = useState<ReportPeriod>(() =>
    getPeriodOf('month', getTodayInTehran()),
  )
  // The last report that was read, and the period whose read failed (if any).
  const [report, setReport] = useState<ReportData | null>(null)
  const [failedKey, setFailedKey] = useState<string | null>(null)
  // Raised by "try again" to read the same period once more.
  const [attempt, setAttempt] = useState(0)

  const key = getPeriodKey(period)

  // Reads the report whenever the period changes (or "try again" is pressed).
  // `cancelled` ignores the answer of an old read that finishes after the user
  // has already moved to another period.
  useEffect(() => {
    let cancelled = false

    loadReport(period)
      .then((data) => {
        if (!cancelled) {
          setReport(data)
          setFailedKey(null)
        }
      })
      .catch((error: unknown) => {
        console.error('MSM: reading the report failed.', error)
        if (!cancelled) {
          setFailedKey(key)
        }
      })

    return () => {
      cancelled = true
    }
  }, [period, key, attempt])

  // The status is worked out, not stored: the data on screen counts only when
  // it belongs to the period that is chosen now. Otherwise the user would see
  // the numbers of another period under the new title.
  const status: LoadStatus =
    failedKey === key
      ? 'error'
      : report !== null && getPeriodKey(report.period) === key
        ? 'ready'
        : 'loading'

  // Chooses the kind of period (day/week/month). The period shown is always
  // the one that contains TODAY (Asia/Tehran): today, the current week
  // (Saturday to Friday) or the current Jalali month. To see another date the
  // user moves with the previous/next arrows. Pressing the button of the kind
  // that is already chosen brings the user back to the current period.
  function selectKind(kind: PeriodKind) {
    setPeriod(getPeriodOf(kind, getTodayInTehran()))
  }

  function goToPrevious() {
    setPeriod((current) => shiftPeriod(current, -1))
  }

  function goToNext() {
    setPeriod((current) => shiftPeriod(current, 1))
  }

  // "Try again" after an error.
  function retry() {
    setFailedKey(null)
    setAttempt((count) => count + 1)
  }

  return {
    period,
    status,
    // The report of the chosen period, only while `status` is 'ready'.
    report: status === 'ready' ? report : null,
    selectKind,
    goToPrevious,
    goToNext,
    retry,
  }
}
