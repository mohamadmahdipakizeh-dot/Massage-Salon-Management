import type { AppointmentStatus, ReminderMinutes } from '../db/types'
import { occupiesTime } from './rules'

// Pure rules for the non-time fields of an appointment (massage type, notes,
// amount, reminder) and for status changes. It does not touch the database and does
// not check the time rules (limit, conflicts): those live in rules.ts and are
// applied by the appointment service.

// ===== Constants =====

// Reminder used when the caller does not choose one.
// Changed from 30 to 60 minutes in Phase 8.15 (the user dropped the 30-minute
// option from the screens; 30 is still accepted as a legacy stored value).
export const DEFAULT_REMINDER_MINUTES: ReminderMinutes = 60

// Upper limit for the free-text massage type, counted in characters. It only
// protects the screens and the database from absurdly long text.
export const MAX_MASSAGE_TYPE_LENGTH = 100

// Upper limit for the free-text notes ("توضیحات"), counted in characters.
export const MAX_NOTES_LENGTH = 500

// ===== Types =====

// Raw values from a form. `reminderMinutes` is typed as a plain number so that
// wrong values can be rejected here at run time instead of being trusted.
export interface AppointmentDetailsInput {
  // Optional free text, for example "Swedish massage". Empty means "not set".
  massageType?: string
  // Optional free text with line breaks allowed. Empty means "not set".
  notes?: string
  // Price in Toman.
  amountToman: number
  // undefined = use the default (60); null = reminder off; otherwise 15/30/60
  // (30 is a legacy value that is still accepted so old records can be saved).
  reminderMinutes?: number | null
}

// Why the details were rejected.
export type AppointmentDetailsError =
  | 'massage_type_too_long'
  | 'notes_too_long'
  | 'amount_invalid'
  | 'reminder_invalid'

// Cleaned details, safe to store.
export interface CleanAppointmentDetails {
  // null means "no massage type" (the field is left out when saving).
  massageType: string | null
  // null means "no notes" (the field is left out when saving).
  notes: string | null
  amountToman: number
  reminderMinutes: ReminderMinutes | null
}

export type AppointmentDetailsResult =
  | { ok: true; value: CleanAppointmentDetails }
  | { ok: false; error: AppointmentDetailsError }

// ===== Helpers =====

// Invisible direction marks that can sneak in when text is copied from
// messengers or mixed Persian/English text. They are removed. Zero-width
// non-joiner (U+200C) is NOT in this list because it is a real part of
// Persian words.
const INVISIBLE_MARKS = /[‎‏‪-‮⁦-⁩]/g

// Narrows a number to a valid reminder value (15, 30 or 60 minutes).
// 30 stays valid on purpose: old appointments and old backup files contain it,
// and editing such an appointment must not fail. The screens only offer 15 and 60.
function isReminderMinutes(value: number): value is ReminderMinutes {
  return value === 15 || value === 30 || value === 60
}

// Cleans the free-text massage type: removes invisible marks, collapses runs
// of whitespace into one space and trims the ends. Returns null when nothing
// is left.
function cleanMassageType(input: string | undefined): string | null {
  if (input === undefined) {
    return null
  }
  const cleaned = input.replace(INVISIBLE_MARKS, '').replace(/\s+/g, ' ').trim()
  return cleaned === '' ? null : cleaned
}

// Cleans the free-text notes. Unlike the massage type, line breaks are kept
// (the notes field is a multi-line box): invisible marks are removed, every
// line is trimmed and its inner spaces collapsed, and more than one blank
// line in a row is shortened to one. Returns null when nothing is left.
function cleanNotes(input: string | undefined): string | null {
  if (input === undefined) {
    return null
  }
  const cleaned = input
    .replace(INVISIBLE_MARKS, '')
    // Different systems write line breaks differently (\r\n, \r): unify them.
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return cleaned === '' ? null : cleaned
}

// ===== Main functions =====

// Checks and cleans the non-time fields of an appointment.
// Errors are reported in form order: massage type, notes, amount, reminder.
export function cleanAppointmentDetails(
  input: AppointmentDetailsInput,
): AppointmentDetailsResult {
  const massageType = cleanMassageType(input.massageType)
  // Spread into an array so characters outside the basic range (such as
  // emoji) count as one character each.
  if (massageType !== null && [...massageType].length > MAX_MASSAGE_TYPE_LENGTH) {
    return { ok: false, error: 'massage_type_too_long' }
  }

  const notes = cleanNotes(input.notes)
  if (notes !== null && [...notes].length > MAX_NOTES_LENGTH) {
    return { ok: false, error: 'notes_too_long' }
  }

  // The amount is whole Toman: no decimals, no negatives, no NaN/Infinity,
  // and small enough to be stored exactly.
  if (!Number.isSafeInteger(input.amountToman) || input.amountToman < 0) {
    return { ok: false, error: 'amount_invalid' }
  }
  // -0 passes the checks above; store it as a normal 0.
  const amountToman = input.amountToman === 0 ? 0 : input.amountToman

  let reminderMinutes: ReminderMinutes | null
  if (input.reminderMinutes === undefined) {
    reminderMinutes = DEFAULT_REMINDER_MINUTES
  } else if (input.reminderMinutes === null) {
    reminderMinutes = null
  } else if (isReminderMinutes(input.reminderMinutes)) {
    reminderMinutes = input.reminderMinutes
  } else {
    return { ok: false, error: 'reminder_invalid' }
  }

  return { ok: true, value: { massageType, notes, amountToman, reminderMinutes } }
}

// Tells whether changing an appointment from one status to another must
// re-run the daily-limit and time-conflict checks.
//
// Only reserved/completed appointments occupy time. An appointment that
// moves from a non-occupying status (cancelled, no-show) to an occupying one
// "comes back" and might now collide with others or break the 20/day limit.
// Every other change cannot make things worse, so no check is needed.
export function statusChangeNeedsRuleCheck(
  from: AppointmentStatus,
  to: AppointmentStatus,
): boolean {
  return !occupiesTime({ status: from }) && occupiesTime({ status: to })
}
