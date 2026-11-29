import { convertDigitsToEnglish } from './appointmentForm'

// Money helpers for appointments. Amounts are whole numbers of Toman, stored
// as plain numbers (for example 1500000).

// Writes an amount for the screen: English digits with thousands separators
// and the currency, for example 1500000 -> "1,500,000 تومان". English digits
// are used because money is shown with English digits in MSM (approved
// design decision). Throws a RangeError for a value that is not a whole,
// non-negative number: stored amounts are always valid, so a bad value means
// a bug.
export function formatToman(amountToman: number): string {
  if (!Number.isSafeInteger(amountToman) || amountToman < 0) {
    throw new RangeError(`Invalid amount: ${amountToman}`)
  }
  // 'en-US' makes the separators and digits the same in every browser
  // language.
  return `${amountToman.toLocaleString('en-US')} تومان`
}

// ===== Reading an amount typed by the user =====

// Why a typed amount was rejected.
export type AmountInputError = 'amount_required' | 'amount_invalid'

export type AmountInputResult =
  | { ok: true; value: number }
  | { ok: false; error: AmountInputError }

// A valid amount: 1 to 12 digits, so the largest amount is 999,999,999,999
// Toman. It keeps the number far below the limit of exact integers in
// JavaScript.
const AMOUNT_PATTERN = /^\d{1,12}$/

// Thousands separators people type or paste: English comma, Persian comma
// (،), Arabic thousands separator (٬) and spaces (also the no-break and
// narrow no-break spaces).
const AMOUNT_SEPARATORS = /[,،٬\s\u00A0\u202F]/g

// Reads an amount typed in the amount field. Persian and Arabic-Indic digits
// are accepted, and thousands separators are ignored ("1,500,000" and
// "۱٬۵۰۰٬۰۰۰" both give 1500000). Only whole non-negative numbers are
// valid: no decimals, no signs, no letters. An empty field is "required"
// (not 0), so a forgotten amount is not saved as 0 by accident; 0 must be
// typed.
export function checkAmountInput(text: string): AmountInputResult {
  const prepared = convertDigitsToEnglish(text).replace(AMOUNT_SEPARATORS, '')
  if (prepared === '') {
    return { ok: false, error: 'amount_required' }
  }
  if (!AMOUNT_PATTERN.test(prepared)) {
    return { ok: false, error: 'amount_invalid' }
  }
  return { ok: true, value: Number(prepared) }
}
