import type { Appointment } from '../db/types'
import { getTehranDateAndMinute } from '../backup/lastBackup'
import { getReminderAbsoluteMinute } from './reminderLogic'
import { MINUTES_PER_DAY, dayNumberFromDate, getAbsoluteRange } from './time'

// Pure rules that decide WHICH appointment reminders are due right now
// (Phase 8.15, part 3: the in-app reminder). Nothing here reads the database,
// the browser or the screen, so it is easy to test.
//
// The in-app reminder works only while the app is open (also in the
// background); with the app fully closed nothing can be shown. That limit is
// stated to the user on the Settings screen.

// An appointment together with the name of its customer, which the reminder
// text needs. An empty name means the customer record was not found; the
// screen then shows a general text.
export interface ReminderCandidate {
  appointment: Appointment
  customerName: string
}

// ===== The clock =====

// The current moment on the continuous minute scale of time.ts (day number x
// 1440 + minute of day), in Asia/Tehran time. Reminder moments and start times
// are on the same scale, so they can be compared with plain numbers.
export function getNowAbsoluteMinute(now: Date): number {
  const { date, minute } = getTehranDateAndMinute(now)
  return dayNumberFromDate(date) * MINUTES_PER_DAY + minute
}

// ===== Identity of a reminder =====

// A text that identifies ONE reminder: "date|id|start|reminder".
// It is remembered after the reminder was shown, so the same reminder is not
// shown again. When the user changes the time or the reminder of the
// appointment, the key changes too, so the new reminder is shown once more.
// The date comes first so old keys can be cleaned by date (reminderMemory.ts).
export function getReminderKey(
  appointment: Pick<
    Appointment,
    'id' | 'date' | 'startMinute' | 'reminderMinutes'
  >,
): string {
  return `${appointment.date}|${appointment.id}|${appointment.startMinute}|${appointment.reminderMinutes}`
}

// ===== Which reminders are due? =====

// True when the reminder of the appointment should be shown at `nowAbsolute`:
// the appointment is reserved, has a reminder, the reminder moment has come
// and the appointment has not started yet.
// An appointment that already started is not "due" any more: a reminder shown
// after the start would be useless. A reminder that is late (the app was
// closed at the reminder moment) is still shown, as long as the start has not
// come.
export function isReminderDue(
  appointment: Appointment,
  nowAbsolute: number,
): boolean {
  if (appointment.status !== 'reserved') return false

  const reminderAt = getReminderAbsoluteMinute(appointment)
  if (reminderAt === null) return false

  const start = getAbsoluteRange(appointment).start
  return reminderAt <= nowAbsolute && nowAbsolute < start
}

// The due reminders among `candidates`, skipping those whose key is already in
// `notifiedKeys`. The earliest appointment comes first.
export function findDueReminders(
  candidates: readonly ReminderCandidate[],
  nowAbsolute: number,
  notifiedKeys: ReadonlySet<string>,
): ReminderCandidate[] {
  return candidates
    .filter(
      ({ appointment }) =>
        isReminderDue(appointment, nowAbsolute) &&
        !notifiedKeys.has(getReminderKey(appointment)),
    )
    .sort(
      (a, b) =>
        getAbsoluteRange(a.appointment).start -
          getAbsoluteRange(b.appointment).start ||
        a.appointment.createdAt - b.appointment.createdAt,
    )
}

// How many minutes remain until the appointment starts (used in the text
// "نوبت ... X دقیقه دیگر"). Never negative.
export function getMinutesUntilStart(
  appointment: Pick<
    Appointment,
    'date' | 'startMinute' | 'durationMinutes'
  >,
  nowAbsolute: number,
): number {
  return Math.max(0, getAbsoluteRange(appointment).start - nowAbsolute)
}
