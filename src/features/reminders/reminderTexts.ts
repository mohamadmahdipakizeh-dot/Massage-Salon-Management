import { formatTime } from '../../lib/time/format'

// Persian texts of the in-app reminder (Phase 8.15).
// Times and minutes use English digits, like the other times of the app.

// The title of the system notification.
export const REMINDER_NOTIFICATION_TITLE = 'یادآور نوبت'

// Names the banner area for screen readers.
export const REMINDER_BANNER_LABEL = 'یادآورهای نوبت'

export const REMINDER_BANNER_CLOSE = 'بستن'
export const REMINDER_BANNER_CLOSE_LABEL = 'بستن این یادآور'
export const REMINDER_BANNER_LINK = 'نوبت‌ها'

interface ReminderTextInput {
  // May be empty when the customer record was not found.
  customerName: string
  // Minutes after midnight (0-1439) of the appointment's start.
  startMinute: number
  // Minutes left until the start.
  minutesUntil: number
  // True when the appointment starts tomorrow (a 00:30 appointment is
  // reminded at 23:30 of the evening before).
  startsTomorrow: boolean
}

// The one-line text of a reminder, used by the notification and the banner:
//   "سارا: نوبت ساعت 18:00 (45 دقیقه دیگر)"
//   "نوبت ساعت 00:30 فردا (50 دقیقه دیگر)"      (no name, tomorrow)
export function getReminderText(input: ReminderTextInput): string {
  const time = formatTime(input.startMinute)
  const day = input.startsTomorrow ? ' فردا' : ''
  const text = `نوبت ساعت ${time}${day} (${input.minutesUntil} دقیقه دیگر)`
  return input.customerName === '' ? text : `${input.customerName}: ${text}`
}
