import { useCallback, useEffect, useRef, useState } from 'react'
import { getTehranDateAndMinute } from '../../lib/backup/lastBackup'
import {
  findDueReminders,
  getMinutesUntilStart,
  getNowAbsoluteMinute,
  getReminderKey,
} from '../../lib/appointments/reminderDue'
import {
  pruneNotifiedKeys,
  readNotifiedKeys,
  saveNotifiedKeys,
} from '../../lib/appointments/reminderMemory'
import { loadReminderCandidates } from '../../lib/appointments/reminderQueries'
import {
  getNotificationPermission,
  showSystemNotification,
} from '../../lib/pwa/notificationService'
import { REMINDER_NOTIFICATION_TITLE, getReminderText } from './reminderTexts'

// How often the app checks for due reminders while it is open.
const CHECK_INTERVAL_MS = 30_000

// One reminder shown in the banner at the top of the screen.
export interface ReminderBannerItem {
  // Identifies the reminder (see getReminderKey).
  key: string
  text: string
}

// Watches the appointments while the app is open (Phase 8.15, part 4).
//
// Every 30 seconds, and whenever the app becomes visible again, it asks the
// database for reserved appointments with a reminder and finds those that are
// due. Two things happen:
//   1. The banner lists EVERY due reminder that the user has not closed. It
//      is rebuilt on each check, so it also shows after the app is reopened
//      (a closed banner stays closed until the app is reloaded).
//   2. When notifications are allowed, each due reminder is also sent as a
//      system notification, ONCE. The keys of sent reminders are remembered
//      (reminderMemory.ts), so reopening the app does not repeat them.
//
// Limit: this works only while the page is alive. With the app fully closed,
// or when the phone has frozen the page in the background, no check runs and
// nothing is shown. The Settings screen says so.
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

        // --- 1. The banner: every due reminder that is not closed. ---
        const forBanner = findDueReminders(
          candidates,
          nowAbsolute,
          dismissedRef.current,
        )
        const nextItems = forBanner.map(({ appointment, customerName }) => ({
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

        // --- 2. System notifications: each due reminder once. ---
        // Without permission nothing is marked as sent, so a reminder that is
        // still due is sent as soon as the user allows notifications.
        if (getNotificationPermission() === 'granted') {
          const stored = readNotifiedKeys()
          const notified = pruneNotifiedKeys(stored, today)
          const forNotification = findDueReminders(
            candidates,
            nowAbsolute,
            notified,
          )

          // Remember first, send second: if something fails in between, the
          // worst case is a missing notification, never a repeated one.
          forNotification.forEach(({ appointment }) =>
            notified.add(getReminderKey(appointment)),
          )
          if (notified.size !== stored.size) {
            saveNotifiedKeys(notified)
          }

          for (const { appointment, customerName } of forNotification) {
            void showSystemNotification({
              title: REMINDER_NOTIFICATION_TITLE,
              body: getReminderText({
                customerName,
                startMinute: appointment.startMinute,
                minutesUntil: getMinutesUntilStart(appointment, nowAbsolute),
                startsTomorrow: appointment.date !== today,
              }),
              tag: getReminderKey(appointment),
            })
          }
        }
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
