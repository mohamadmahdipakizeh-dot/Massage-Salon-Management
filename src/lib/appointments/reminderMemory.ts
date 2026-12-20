import { getBrowserStorage } from '../backup/lastBackup'
import type { SimpleStorage } from '../backup/lastBackup'
import { addDays } from './time'

// Remembers which reminders were already shown, so closing and reopening the
// app does not show the same reminder again (Phase 8.15, part 3).
//
// The keys (see getReminderKey) are kept in localStorage, not in the database,
// so a restore of a backup does not change them and no database version
// change is needed. Limits: clearing the site data of the browser also
// erases them (a reminder may then be shown once more); they are only a
// convenience, never important data.

// The key under which the list is stored.
export const NOTIFIED_REMINDERS_STORAGE_KEY = 'msm:notifiedReminders'

// Keys start with a date like "2026-12-09|".
const KEY_DATE = /^(\d{4}-\d{2}-\d{2})\|/

// Reads the remembered keys. A missing, damaged or unreadable value gives an
// empty set (the worst case is one repeated reminder).
export function readNotifiedKeys(
  storage: SimpleStorage | null = getBrowserStorage(),
): Set<string> {
  if (storage === null) return new Set()

  try {
    const text = storage.getItem(NOTIFIED_REMINDERS_STORAGE_KEY)
    if (text === null) return new Set()

    const value: unknown = JSON.parse(text)
    if (!Array.isArray(value)) return new Set()

    // Only texts are kept; anything else in the list is ignored.
    return new Set(value.filter((item): item is string => typeof item === 'string'))
  } catch {
    return new Set()
  }
}

// Stores the keys. Returns false when they could not be stored (blocked
// storage or a full disk); the app then still works for this session.
export function saveNotifiedKeys(
  keys: ReadonlySet<string>,
  storage: SimpleStorage | null = getBrowserStorage(),
): boolean {
  if (storage === null) return false

  try {
    storage.setItem(NOTIFIED_REMINDERS_STORAGE_KEY, JSON.stringify([...keys]))
    return true
  } catch {
    return false
  }
}

// Drops the keys of old days so the list does not grow forever. Keys of
// yesterday and later are kept (an appointment of yesterday can not be due
// any more). A key without a valid date is dropped as damaged.
// `today` is today's date in Tehran ("YYYY-MM-DD").
export function pruneNotifiedKeys(
  keys: ReadonlySet<string>,
  today: string,
): Set<string> {
  const oldestKept = addDays(today, -1)
  const kept = new Set<string>()

  for (const key of keys) {
    const date = KEY_DATE.exec(key)?.[1]
    // Dates are "YYYY-MM-DD" texts, so a text comparison orders them by time.
    if (date !== undefined && date >= oldestKept) {
      kept.add(key)
    }
  }
  return kept
}
