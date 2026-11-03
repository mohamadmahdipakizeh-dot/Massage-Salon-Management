// The time zone of the salon. All "today" decisions use this zone, not the
// time zone of the device, so the app behaves the same on any computer.
export const APP_TIME_ZONE = 'Asia/Tehran'

// Returns the calendar date ("YYYY-MM-DD") in Tehran for the given moment.
// Without an argument it uses the current moment.
//
// Why not `new Date().toISOString().slice(0, 10)`? That gives the UTC date,
// which is one day behind Tehran between 00:00 and 03:30 Tehran time. And
// local-date functions would use the device's own time zone. Intl with an
// explicit time zone gives the right Tehran date everywhere.
//
// `now` can be passed in so tests can use a fixed moment instead of the
// real clock.
export function getTodayInTehran(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)

  // Read each part by its type instead of relying on the output order or
  // separators of the formatted text, which vary between languages.
  const year = parts.find((part) => part.type === 'year')?.value
  const month = parts.find((part) => part.type === 'month')?.value
  const day = parts.find((part) => part.type === 'day')?.value

  if (!year || !month || !day) {
    throw new Error('Could not read the Tehran date from Intl.DateTimeFormat.')
  }

  return `${year}-${month}-${day}`
}