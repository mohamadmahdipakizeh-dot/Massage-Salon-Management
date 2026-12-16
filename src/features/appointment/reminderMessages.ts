import { SELECTABLE_REMINDER_MINUTES } from '../../lib/appointments/reminderLogic'

// Persian texts about the reminder of an appointment (Phase 8.15).
// Minutes use English digits, like the other duration texts of the app.

// Shown when the reminder is off.
export const NO_REMINDER_LABEL = 'بدون یادآور'

// The text for a stored reminder, used in the select box of the forms and in
// the details dialog:
//   15   -> "15 دقیقه قبل"
//   60   -> "60 دقیقه قبل"
//   30   -> "30 دقیقه قبل (قدیمی)"   (an appointment made before Phase 8.15)
//   null -> "بدون یادآور"
// Any value that the forms do not offer is marked "(قدیمی)" (legacy), so an
// old value is never shown as if it were a normal choice.
export function getReminderLabel(minutes: number | null): string {
  if (minutes === null) {
    return NO_REMINDER_LABEL
  }

  const text = `${minutes} دقیقه قبل`
  const isOffered = SELECTABLE_REMINDER_MINUTES.some((value) => value === minutes)
  return isOffered ? text : `${text} (قدیمی)`
}
