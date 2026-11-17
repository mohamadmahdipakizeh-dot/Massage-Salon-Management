import { formatTime } from '../time/format'

// Pure text helpers for showing an appointment's time and duration. Times
// and durations use English digits (approved: time and money are English).

const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = 1440

// Writes a duration for people: "45 دقیقه", "1 ساعت", "1.5 ساعت",
// "1 ساعت و 10 دقیقه". Throws a RangeError for a value that is not a whole
// number of minutes of at least 1.
export function formatDuration(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 1) {
    throw new RangeError(`Invalid duration: ${minutes}`)
  }

  if (minutes < MINUTES_PER_HOUR) {
    return `${minutes} دقیقه`
  }

  const hours = Math.floor(minutes / MINUTES_PER_HOUR)
  const rest = minutes % MINUTES_PER_HOUR
  if (rest === 0) {
    return `${hours} ساعت`
  }
  if (rest === 30) {
    // Half hours are written as a decimal, like the design: 1.5 ساعت.
    return `${hours}.5 ساعت`
  }
  return `${hours} ساعت و ${rest} دقیقه`
}

// The start and end of an appointment as clock texts.
export interface TimeRangeText {
  // "09:00"
  start: string
  // "10:00". The end is not stored; it is start + duration.
  end: string
  // True when the end is on the next day (the appointment runs past
  // midnight), so the screen can mark it.
  endsNextDay: boolean
}

// Calculates the clock texts of an appointment from its start minute
// (0-1439) and duration. For example 1410 (23:30) + 120 gives
// start "23:30", end "01:30", endsNextDay true.
export function getTimeRangeText(
  startMinute: number,
  durationMinutes: number,
): TimeRangeText {
  const endMinute = startMinute + durationMinutes
  return {
    start: formatTime(startMinute),
    // formatTime wraps values of 1440 and more back into one day.
    end: formatTime(endMinute),
    endsNextDay: endMinute >= MINUTES_PER_DAY,
  }
}
