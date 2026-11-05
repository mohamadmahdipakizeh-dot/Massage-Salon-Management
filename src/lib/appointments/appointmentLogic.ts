import type { AppointmentStatus, ReminderMinutes } from '../db/types'
import { occupiesTime } from './rules'

// Pure rules for the non-time fields of an appointment (massage type, amount,
// reminder) and for status changes. It does not touch the database and does
// not check the time rules (limit, conflicts): those live in rules.ts and are
// applied by the appointment service.

// ===== Constants =====

// Reminder used when the caller does not choose one (approved default).
export const DEFAULT_REMINDER_MINUTES: ReminderMinutes = 30

// Upper limit for the free-text massage type, counted in characters. It only
// protects the screens and the database from absurdly long text.
export const MAX_MASSAGE_TYPE_LENGTH = 100

// ===== Types =====

// Raw values from a form. `reminderMinutes` is typed as a plain number so that
// wrong values can be rejected here at run time instead of being trusted.
export interface AppointmentDetailsInput {
  // Optional free text, for example "Swedish massage". Empty means "not set".
  massageType?: string
  // Price in Toman.
  amountToman: number
  // undefined = use the default (30); null = reminder off; otherwise 15/30/60.
  reminderMinutes?: number | null
}

// Why the details were rejected.
export type AppointmentDetailsError =
  | 'massage_type_too_long'
  | 'amount_invalid'
  | 'reminder_invalid'

// Cleaned details, safe to store.
export interface CleanAppointmentDetails {
  // null means "no massage type" (the field is left out when saving).
  massageType: string | null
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
const INVISIBLE_MARKS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g

// Narrows a number to a valid reminder option (15, 30 or 60 minutes).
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

// ===== Main functions =====

// Checks and cleans the non-time fields of an appointment.
// Errors are reported in form order: massage type, amount, reminder.
export function cleanAppointmentDetails(
  input: AppointmentDetailsInput,
): AppointmentDetailsResult {
  const massageType = cleanMassageType(input.massageType)
  // Spread into an array so characters outside the basic range (such as
  // emoji) count as one character each.
  if (massageType !== null && [...massageType].length > MAX_MASSAGE_TYPE_LENGTH) {
    return { ok: false, error: 'massage_type_too_long' }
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

  return { ok: true, value: { massageType, amountToman, reminderMinutes } }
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