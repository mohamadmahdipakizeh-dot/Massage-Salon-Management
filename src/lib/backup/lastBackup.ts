// Remembers WHEN the last backup was downloaded, so the Settings page can show it.
//
// The time is kept in localStorage, not in the database, so that restoring a
// backup does not overwrite it. Limits (shown to the user as well):
// - clearing the site data of the browser also erases this time;
// - it only records that a download was started, not that the file was saved.

// Key under which the time is stored (milliseconds since 1970, as text).
export const LAST_BACKUP_STORAGE_KEY = 'msm:lastBackupAt'

// The only two storage functions this file needs. The real localStorage has
// them, and tests can pass a simple fake object instead.
export interface SimpleStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

// Returns the browser's localStorage, or null when it is not available
// (private mode, blocked site data, or a non-browser environment).
export function getBrowserStorage(): SimpleStorage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

// Stores the time of a backup. Returns false when it could not be stored.
export function saveLastBackupTime(
  date: Date,
  storage: SimpleStorage | null = getBrowserStorage(),
): boolean {
  if (storage === null) return false
  try {
    storage.setItem(LAST_BACKUP_STORAGE_KEY, String(date.getTime()))
    return true
  } catch {
    return false
  }
}

// Reads the stored time. Returns null when nothing (or nothing sensible) is stored.
export function readLastBackupTime(
  storage: SimpleStorage | null = getBrowserStorage(),
): Date | null {
  if (storage === null) return null
  try {
    const text = storage.getItem(LAST_BACKUP_STORAGE_KEY)
    if (text === null) return null
    const milliseconds = Number(text)
    // Number('') is 0 and Number('abc') is NaN: both mean "no valid time".
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) return null
    return new Date(milliseconds)
  } catch {
    return null
  }
}

// Splits a moment into its Asia/Tehran calendar day ("YYYY-MM-DD") and the
// minute of that day (0 to 1439), whatever the time zone of the device is.
// The app already stores dates and times in this form.
export function getTehranDateAndMinute(date: Date): { date: string; minute: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tehran',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date)

  // Reads one named piece (year, month, ...) of the formatted date.
  const read = (type: string): string =>
    parts.find((part) => part.type === type)?.value ?? '0'

  return {
    date: `${read('year')}-${read('month')}-${read('day')}`,
    minute: Number(read('hour')) * 60 + Number(read('minute')),
  }
}
