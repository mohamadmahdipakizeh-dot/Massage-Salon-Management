import { useCallback, useEffect, useRef, useState } from 'react'
import { loadAppointmentsOverview } from '../../lib/appointments/appointmentQueries'
import type { AppointmentsOverview } from '../../lib/appointments/appointmentQueries'
import {
  getJalaliMonthRange,
  shiftJalaliMonth,
} from '../../lib/time/jalali'
import { getTodayInTehran } from '../../lib/time/today'
import { canShiftMonth, getShownMonthOf } from './calendarMonth'
import type { ShownMonth } from './calendarMonth'

// State and data loading of the Appointments screen:
//   - which day is selected and which month the calendar shows
//   - the data of the screen, read from the local database
// Whenever the selected day or the shown month changes, the data is read
// again. `reload` lets the screen refresh the data after a change (for
// example a new appointment).
export function useAppointmentsPage() {
  // Today in Tehran. It is read again every time the data is loaded, so a
  // page left open overnight corrects itself on the next load.
  const [today, setToday] = useState(getTodayInTehran)
  const [selectedDate, setSelectedDate] = useState(today)
  const [shownMonth, setShownMonth] = useState<ShownMonth>(() =>
    getShownMonthOf(today),
  )

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [overview, setOverview] = useState<AppointmentsOverview | null>(null)

  // Number of the newest read. A slower, older read that finishes later is
  // ignored, so the screen never shows data of a day that is no longer
  // selected.
  const latestRequest = useRef(0)

  const load = useCallback(async () => {
    latestRequest.current += 1
    const request = latestRequest.current

    try {
      const currentToday = getTodayInTehran()
      const { start, end } = getJalaliMonthRange(
        shownMonth.year,
        shownMonth.month,
      )
      const result = await loadAppointmentsOverview({
        selectedDate,
        monthStart: start,
        monthEnd: end,
        today: currentToday,
      })

      if (request !== latestRequest.current) {
        return
      }
      setToday(currentToday)
      setOverview(result)
      setStatus('ready')
    } catch (error) {
      if (request !== latestRequest.current) {
        return
      }
      console.error('Could not load the appointments.', error)
      setStatus('error')
    }
  }, [selectedDate, shownMonth])

  // Read the data at the start and whenever the selected day or the shown
  // month changes. (The previous data stays on screen while the new data is
  // being read, so the screen does not flash.)
  useEffect(() => {
    void load()
  }, [load])

  // "Try again" after an error: show the loading text first.
  const retry = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  // Moves the calendar by whole months (-1 = previous, 1 = next). Does
  // nothing at the edge of the supported years.
  const changeMonth = useCallback((monthsToAdd: number) => {
    setShownMonth((current) =>
      canShiftMonth(current, monthsToAdd)
        ? shiftJalaliMonth(current.year, current.month, monthsToAdd)
        : current,
    )
  }, [])

  // Selects a day AND moves the calendar to the month that contains it (used
  // after a new appointment was saved, which may be in another month).
  const goToDate = useCallback((date: string) => {
    setSelectedDate(date)
    setShownMonth(getShownMonthOf(date))
  }, [])

  return {
    status,
    overview,
    today,
    selectedDate,
    selectDate: setSelectedDate,
    goToDate,
    shownMonth,
    changeMonth,
    canGoPrevious: canShiftMonth(shownMonth, -1),
    canGoNext: canShiftMonth(shownMonth, 1),
    reload: load,
    retry,
  }
}
