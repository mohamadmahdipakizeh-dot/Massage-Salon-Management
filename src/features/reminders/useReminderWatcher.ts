import { useCallback, useEffect, useRef, useState } from 'react'
import { getTehranDateAndMinute } from '../../lib/backup/lastBackup'
import {
  findDueReminders,
  getMinutesUntilStart,
  getNowAbsoluteMinute,
  getReminderKey,
} from '../../lib/appointments/reminderDue'
import { loadReminderCandidates } from '../../lib/appointments/reminderQueries'
import { getReminderText } from './reminderTexts'

// How often the app checks for due reminders while it is on the screen.
const CHECK_INTERVAL_MS = 30_000

// One reminder shown in the banner at the top of the screen.
export interface ReminderBannerItem {
  // Identifies the reminder (see getReminderKey).
  key: string
  text: string
}

// Watches the appointments while the app is on the screen (Phase 8.15).
//
// Every 30 seconds, and whenever the app becomes visible again, it asks the
// database for reserved appointments with a reminder and finds those that are
// due: the reminder moment has come and the appointment has not started yet.
// The banner lists EVERY such reminder that the user has not closed. The list
// is rebuilt on each check, so it also shows after the app is reopened. A
// closed banner stays closed until the app is loaded again.
//
// Limit: this works only while the page is alive. Tested on Android: as soon
// as the app goes to the background, or the app is closed, no check runs and
// nothing is shown (a desktop browser keeps running in the background). When
// the user comes back, the visibility check runs at once and shows the
// reminders of appointments that have not started yet. The Settings screen
// says so. There are no system notifications (decided by the user).
export function useReminderWatcher() {
  const [items, setItems] = useState<ReminderBannerItem[]>([])
  // Keys of banners the user closed since the app was loaded. A ref (not
  // state) because changing it must not re-render by itself.
  const dismissedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    // Set to true when the screen is removed, so a late answer of the
    // database does not update a component that no longer exists.
    let isCancelled = false
    // Prevents two checks from running at the same time.
    let isChecking = false

    async function check() {
      if (isChecking) return
      isChecking = true

      try {
        const now = new Date()
        const nowAbsolute = getNowAbsoluteMinute(now)
        const { date: today } = getTehranDateAndMinute(now)
        const candidates = await loadReminderCandidates(now)
        if (isCancelled) return

        // Every due reminder that the user has not closed.
        const due = findDueReminders(candidates, nowAbsolute, dismissedRef.current)
        const nextItems = due.map(({ appointment, customerName }) => ({
          key: getReminderKey(appointment),
          text: getReminderText({
            customerName,
            startMinute: appointment.startMinute,
            minutesUntil: getMinutesUntilStart(appointment, nowAbsolute),
            startsTomorrow: appointment.date !== today,
          }),
        }))

        // Replace the list only when it really changed (the text changes
        // once a minute because of the "X minutes left" part).
        setItems((previous) =>
          JSON.stringify(previous) === JSON.stringify(nextItems)
            ? previous
            : nextItems,
        )
      } catch (error) {
        // A failed check must never break the app; the next check tries again.
        console.error('Reminder check failed:', error)
      } finally {
        isChecking = false
      }
    }

    // Check when the app comes back to the screen (for example after the
    // phone was locked), because timers may have been paused meanwhile.
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void check()
      }
    }

    void check()
    const timerId = window.setInterval(() => void check(), CHECK_INTERVAL_MS)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      isCancelled = true
      window.clearInterval(timerId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  // Closes one banner until the app is loaded again.
  const dismiss = useCallback((key: string) => {
    dismissedRef.current.add(key)
    setItems((previous) => previous.filter((item) => item.key !== key))
  }, [])

  return { items, dismiss }
}
