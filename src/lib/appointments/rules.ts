import type { Appointment, AppointmentStatus, EntityId } from '../../lib/db/types'
import {
  addDays,
  dayNumberFromDate,
  getAbsoluteRange,
  rangesOverlap,
} from './time'
import type { AppointmentTime } from './time'

// ===== Business limits (see MSM_CONTEXT.md) =====

// Maximum number of appointments that START on the same day.
export const MAX_APPOINTMENTS_PER_DAY = 20

// Allowed length of one appointment, in minutes.
export const MIN_DURATION_MINUTES = 1
export const MAX_DURATION_MINUTES = 1440

// ===== Which appointments count =====

// Only these statuses take up time and count toward the daily limit.
// A "cancelled" or "no_show" appointment is treated as if it never existed:
// it does not block time and is not counted.
const OCCUPYING_STATUSES: readonly AppointmentStatus[] = [
  'reserved',
  'completed',
]

// True if an appointment with this status takes up time.
export function occupiesTime(appointment: {
  status: AppointmentStatus
}): boolean {
  return OCCUPYING_STATUSES.includes(appointment.status)
}

// ===== Types =====

// The appointment we want to create or edit, before it is saved.
export interface AppointmentCandidate extends AppointmentTime {
  // Id of the appointment being edited. Leave it out for a new appointment.
  // It is needed so an edited appointment is not compared with its own old
  // version (which would always look like a conflict).
  id?: EntityId
  // The status the appointment will have after saving.
  status: AppointmentStatus
}

// Why an appointment is not allowed. The user interface will turn each
// reason into a Persian message later.
export type RuleViolation =
  | { reason: 'invalid_date' }
  | { reason: 'invalid_start_minute' }
  | { reason: 'invalid_duration' }
  | { reason: 'daily_limit_reached'; limit: number }
  | { reason: 'time_conflict'; conflictingAppointmentId: EntityId }

// Result of a rule check: allowed, or not allowed with the reason.
export type RuleResult = { ok: true } | { ok: false; violation: RuleViolation }

// ===== Functions =====

// Returns the three dates whose appointments must be loaded from the
// database before calling checkAppointmentRules: the day before, the day
// itself and the day after. This is needed because an appointment can run
// past midnight and overlap its neighbor days. (Since the duration is at most
// 1440 minutes, these three days are always enough.)
export function getDatesToCheck(date: string): string[] {
  return [addDays(date, -1), date, addDays(date, 1)]
}

// Checks only that the values themselves make sense (real date, start
// between 00:00 and 23:59, duration between 1 and 1440 minutes). Whole
// numbers are required. It does not look at other appointments.
export function validateAppointmentTime(
  candidate: AppointmentTime,
): RuleResult {
  try {
    dayNumberFromDate(candidate.date)
  } catch {
    return { ok: false, violation: { reason: 'invalid_date' } }
  }

  if (
    !Number.isInteger(candidate.startMinute) ||
    candidate.startMinute < 0 ||
    candidate.startMinute > 1439
  ) {
    return { ok: false, violation: { reason: 'invalid_start_minute' } }
  }

  if (
    !Number.isInteger(candidate.durationMinutes) ||
    candidate.durationMinutes < MIN_DURATION_MINUTES ||
    candidate.durationMinutes > MAX_DURATION_MINUTES
  ) {
    return { ok: false, violation: { reason: 'invalid_duration' } }
  }

  return { ok: true }
}

// Decides whether an appointment may be saved.
// `existing` must contain the saved appointments of the dates returned by
// getDatesToCheck(candidate.date). This function does not read the
// database itself, so it is easy to test and has no side effects.
//
// Order of checks:
// 1. The values are valid.
// 2. If the candidate is cancelled or no-show, nothing else applies.
// 3. The day is not already full (20 appointments).
// 4. The time does not overlap any appointment, including those that run
//    past midnight from the previous day or into the next day.
// If both 3 and 4 fail, the daily-limit reason is reported.
export function checkAppointmentRules(
  candidate: AppointmentCandidate,
  existing: readonly Appointment[],
): RuleResult {
  const validation = validateAppointmentTime(candidate)
  if (!validation.ok) {
    return validation
  }

  // A cancelled or no-show appointment takes no time, so no rule can fail.
  if (!occupiesTime(candidate)) {
    return { ok: true }
  }

  // The appointments that matter: not the one being edited, and only those
  // that take up time.
  const others = existing.filter(
    (appointment) =>
      appointment.id !== candidate.id && occupiesTime(appointment),
  )

  // Daily limit: counted by START date only.
  const sameDayCount = others.filter(
    (appointment) => appointment.date === candidate.date,
  ).length
  if (sameDayCount >= MAX_APPOINTMENTS_PER_DAY) {
    return {
      ok: false,
      violation: {
        reason: 'daily_limit_reached',
        limit: MAX_APPOINTMENTS_PER_DAY,
      },
    }
  }

  // Time conflict: compare on the continuous minute scale, so appointments
  // from the previous or next day are compared correctly.
  // Sorting makes the reported conflict the earliest one, which keeps the
  // result stable and predictable.
  const candidateRange = getAbsoluteRange(candidate)
  const conflict = others
    .map((appointment) => ({
      id: appointment.id,
      range: getAbsoluteRange(appointment),
    }))
    .sort((a, b) => a.range.start - b.range.start)
    .find((item) => rangesOverlap(item.range, candidateRange))

  if (conflict) {
    return {
      ok: false,
      violation: {
        reason: 'time_conflict',
        conflictingAppointmentId: conflict.id,
      },
    }
  }

  return { ok: true }
}