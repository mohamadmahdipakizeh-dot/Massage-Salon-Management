// The "edit reason" that is required when an appointment is changed from the
// History screen (Phase 8.11). This file only checks and cleans the text; the
// screen shows the Persian messages for the error codes.

// A reason must say something. Three characters rejects accidents such as "." or "-".
export const MIN_EDIT_REASON_LENGTH = 3
export const MAX_EDIT_REASON_LENGTH = 200

// Why a reason was refused. Persian messages live in the UI messages files.
export type EditReasonError =
  | 'edit_reason_required'
  | 'edit_reason_too_short'
  | 'edit_reason_too_long'

// Every reason code as a list, used by isEditReasonError below. If a code is
// added to EditReasonError, add it here too (a test checks the three known ones).
const EDIT_REASON_ERROR_CODES: readonly EditReasonError[] = [
  'edit_reason_required',
  'edit_reason_too_short',
  'edit_reason_too_long',
]

// Tells whether a refused save was refused because of the reason (and not
// because of an appointment rule). After `if (isEditReasonError(result))`,
// TypeScript knows that `result.error` is an EditReasonError inside the `if`,
// and that it is NOT one in the `else`.
export function isEditReasonError(result: {
  ok: false
  error: string
}): result is { ok: false; error: EditReasonError } {
  return EDIT_REASON_ERROR_CODES.some((code) => code === result.error)
}

export type EditReasonCheck =
  | { ok: true; value: string }
  | { ok: false; error: EditReasonError }

// Invisible left-to-right / right-to-left marks and similar characters that
// can sneak in when text is pasted. The zero-width non-joiner (U+200C) is NOT
// in this list: Persian words need it.
const INVISIBLE_MARKS = /[​‎‏‪-‮⁦-⁩﻿]/g

// Cleans the typed reason (invisible marks removed, any run of spaces or line
// breaks turned into one space, ends trimmed) and checks its length.
export function cleanEditReason(raw: string): EditReasonCheck {
  const value = raw.replace(INVISIBLE_MARKS, '').replace(/\s+/g, ' ').trim()
  if (value.length === 0) return { ok: false, error: 'edit_reason_required' }
  if (value.length < MIN_EDIT_REASON_LENGTH) {
    return { ok: false, error: 'edit_reason_too_short' }
  }
  if (value.length > MAX_EDIT_REASON_LENGTH) {
    return { ok: false, error: 'edit_reason_too_long' }
  }
  return { ok: true, value }
}
