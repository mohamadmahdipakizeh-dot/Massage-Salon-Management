import type { Appointment } from '../db/types'

// The fields that make up what an appointment IS. A change to any of them is a
// real change. These are NOT in the list: id and createdAt (never change),
// updatedAt (changes with every save) and lastHistoryEdit (the edit note itself).
const CONTENT_FIELDS: readonly (keyof Appointment)[] = [
  'customerId',
  'date',
  'startMinute',
  'durationMinutes',
  'massageType',
  'notes',
  'status',
  'paymentStatus',
  'amountToman',
  'reminderMinutes',
]

// True when two versions of an appointment have exactly the same content.
// Used to notice that a "change" did not change anything (for example payment
// set to the value it already had), so no edit note is written for it.
export function hasSameContent(a: Appointment, b: Appointment): boolean {
  return CONTENT_FIELDS.every((field) => a[field] === b[field])
}
