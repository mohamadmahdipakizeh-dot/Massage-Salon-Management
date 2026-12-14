import type { Appointment, AppointmentStatus, ReminderMinutes } from '../db/types'
import { MINUTES_PER_DAY, addDays, getAbsoluteRange } from './time'

// Pure helpers for appointment reminders (Phase 8.15, part 1).
// Nothing here touches the database, the browser or the screen: the functions
// only calculate. The screens, the calendar file (part 3) and the in-app
// reminder (part 4) are built on top of them.

// ===== Options =====

// The reminder choices the screens offer, in the order they are shown.
// "Off" is not in this list: it is stored as null.
// 30 was removed from the screens by the user's decision (Phase 8.15).
export const SELECTABLE_REMINDER_MINUTES: readonly ReminderMinutes[] = [15, 60]

// True for the old 30-minute value. Appointments created before Phase 8.15
// may still have it. It keeps working, but the form does not offer it, so the
// screens show it with an extra "legacy" label until the user edits it.
export function isLegacyReminder(minutes: ReminderMinutes | null): boolean {
  return minutes !== null && !SELECTABLE_REMINDER_MINUTES.includes(minutes)
}

// ===== When does the reminder fire? =====

// The fields needed to know when an appointment's reminder is due.
type ReminderSource = Pick<
  Appointment,
  'date' | 'startMinute' | 'durationMinutes' | 'reminderMinutes'
>

// A wall-clock moment: a calendar date and the minute of that day (0-1439).
// Like everything else in the app, it is in Asia/Tehran time.
export interface ReminderTime {
  date: string
  minute: number
}

// The reminder moment on the same continuous minute scale that time.ts uses
// (day number x 1440 + minute of day). The in-app reminder (part 4) compares
// this number with "now" on the same scale. Returns null when the reminder
// is off.
export function getReminderAbsoluteMinute(
  appointment: ReminderSource,
): number | null {
  if (appointment.reminderMinutes === null) return null
  return getAbsoluteRange(appointment).start - appointment.reminderMinutes
}

// The same moment as a date plus a minute of the day.
// Example: an appointment on 2026-11-05 at 18:00 (minute 1080) with a
// 60-minute reminder gives { date: '2026-11-05', minute: 1020 } (17:00).
// The reminder can fall on the PREVIOUS day: 00:30 with a 60-minute reminder
// gives 23:30 of the day before.
export function getReminderTime(appointment: ReminderSource): ReminderTime | null {
  const absolute = getReminderAbsoluteMinute(appointment)
  if (absolute === null) return null

  // Math.floor (not Math.trunc) so a value before midnight moves to the
  // previous day instead of becoming a negative minute.
  const dayNumber = Math.floor(absolute / MINUTES_PER_DAY)
  return {
    // Day 0 is 1970-01-01, so adding the day number gives the calendar date.
    date: addDays('1970-01-01', dayNumber),
    minute: absolute - dayNumber * MINUTES_PER_DAY,
  }
}

// ===== "Remove it from your phone calendar" notices =====
// The calendar file (part 3) puts an event into the phone's own calendar. The
// app cannot see or change that event afterwards, so when the appointment
// stops being valid the user must remove the event by hand. These two
// functions decide when the screens show that notice. The app does not know
// whether the event was really added, so the notice is shown whenever the
// reminder is not off, and its text is worded as "if you added it".

// True for statuses in which the appointment no longer happens.
function isInactiveStatus(status: AppointmentStatus): boolean {
  return status === 'cancelled' || status === 'no_show'
}

// Notice when the status is about to change to cancelled or no-show.
// No notice when the reminder is off, when the new status is not one of those
// two, or when the appointment was already cancelled / no-show (its event
// was already outdated the first time).
export function needsCalendarNoticeForStatusChange(
  current: Pick<Appointment, 'status' | 'reminderMinutes'>,
  newStatus: AppointmentStatus,
): boolean {
  if (current.reminderMinutes === null) return false
  if (!isInactiveStatus(newStatus)) return false
  return !isInactiveStatus(current.status)
}

// Notice when an edit changes date, start time or duration. The old event in
// the phone calendar then shows a wrong time. Only the reminder that existed
// BEFORE the edit matters: the event was created while it was on.
// An appointment that is already cancelled / no-show has no live event.
export function needsCalendarNoticeForEdit(
  before: Pick<
    Appointment,
    'status' | 'reminderMinutes' | 'date' | 'startMinute' | 'durationMinutes'
  >,
  after: Pick<Appointment, 'date' | 'startMinute' | 'durationMinutes'>,
): boolean {
  if (before.reminderMinutes === null) return false
  if (isInactiveStatus(before.status)) return false
  return (
    before.date !== after.date ||
    before.startMinute !== after.startMinute ||
    before.durationMinutes !== after.durationMinutes
  )
}
