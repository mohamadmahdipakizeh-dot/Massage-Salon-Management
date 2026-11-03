import type { Customer, EntityId } from '../../lib/db/types'
import { normalizePhone } from '../../lib/customers/phone'

// ===== Limits =====

// Customers are in Iran, so a phone number must be exactly 11 digits and start
// with 0, for example a mobile number 09123456789 or a landline number with
// its area code 02112345678. It is tested AFTER normalizePhone, so it only
// sees English digits. A number with a "+" (like +989123456789) or with any
// other length does not match and is rejected.
export const IRAN_PHONE_PATTERN = /^0\d{10}$/

// ===== Types =====

// What the user types in the customer form.
export interface CustomerInput {
  name: string
  phone: string
}

// Why a customer form is not valid. The user interface will turn each reason
// into a Persian message later.
export type CustomerInputError =
  | 'name_required'
  | 'phone_required'
  | 'phone_invalid'

// Valid, cleaned values that are ready to be saved.
export interface CleanCustomerInput {
  name: string
  // Already normalized with normalizePhone.
  phone: string
}

export type CustomerInputResult =
  | { ok: true; value: CleanCustomerInput }
  | { ok: false; error: CustomerInputError }

// One possible duplicate found for a customer that is being saved.
export interface DuplicateMatch {
  customer: Customer
  matchesPhone: boolean
  matchesName: boolean
}

// ===== Text cleaning =====

// Invisible direction marks (right-to-left mark, etc.) that sneak in when text
// is copied. The zero-width non-joiner (U+200C) and joiner (U+200D) are NOT in
// this list, because Persian words like "می‌خواهم" need them to look right.
const INVISIBLE_DIRECTION_MARKS = /[\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g

// Marks that are ignored only when searching: the zero-width non-joiner and
// joiner (so "می‌خواهم" matches "میخواهم"), Arabic diacritics and the tatweel
// stretching character.
const SEARCH_IGNORED_MARKS = /[\u200C\u200D\u064B-\u065F\u0640]/g

// Turns the text a user types into a name ready to store: direction marks
// removed, runs of spaces reduced to one, and no spaces at the ends.
function cleanName(name: string): string {
  return name.replace(INVISIBLE_DIRECTION_MARKS, '').replace(/\s+/g, ' ').trim()
}

// Prepares text for comparing and searching, so that small typing
// differences do not matter. Used for both the stored name and the query.
// - Arabic letters that look like Persian ones are unified: Arabic yeh
//   (ي, ى) -> Persian yeh (ی), Arabic kaf (ك) -> Persian kaf (ک). Many
//   keyboards and copied texts mix them.
// - Zero-width joiners, diacritics and the tatweel are removed.
// - Latin letters are made lower case, and spaces are collapsed.
export function normalizeTextForSearch(text: string): string {
  return text
    .replace(INVISIBLE_DIRECTION_MARKS, '')
    .replace(SEARCH_IGNORED_MARKS, '')
    .replace(/[\u064A\u0649]/g, '\u06CC')
    .replace(/\u0643/g, '\u06A9')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

// ===== Validation =====

// Checks and cleans the customer form. Name is checked first, then phone.
// Both are required, and the phone must be an Iranian number (see
// IRAN_PHONE_PATTERN).
export function cleanCustomerInput(input: CustomerInput): CustomerInputResult {
  const name = cleanName(input.name)
  if (name === '') {
    return { ok: false, error: 'name_required' }
  }

  const phone = normalizePhone(input.phone)
  if (phone === '') {
    return { ok: false, error: 'phone_required' }
  }

  if (!IRAN_PHONE_PATTERN.test(phone)) {
    return { ok: false, error: 'phone_invalid' }
  }

  return { ok: true, value: { name, phone } }
}

// ===== Searching =====

// True if the customer matches what the user typed in the search box.
// The query can match a part of the name (ignoring case and Persian/Arabic
// letter variants) or a part of the phone number (typed with any digits).
// An empty query matches everyone.
export function customerMatchesQuery(
  customer: Pick<Customer, 'name' | 'phone'>,
  query: string,
): boolean {
  const textQuery = normalizeTextForSearch(query)
  const phoneQuery = normalizePhone(query)

  if (textQuery === '' && phoneQuery === '') {
    return true
  }

  if (
    textQuery !== '' &&
    normalizeTextForSearch(customer.name).includes(textQuery)
  ) {
    return true
  }

  // Guard: an empty phoneQuery (a query with only letters) must not match
  // every phone number, because every text "includes" an empty text.
  if (phoneQuery !== '' && customer.phone.includes(phoneQuery)) {
    return true
  }

  return false
}

// ===== Duplicates =====

// Finds saved customers that may be the same person as the customer being
// saved: same phone number, or same name (compared without case and without
// Persian/Arabic letter variants). Deleted customers are ignored.
// `ignoreId` is the customer being edited, so it is not reported as a
// duplicate of itself.
// This only REPORTS candidates. The user decides what to do; nothing is
// merged or rejected automatically.
export function findPossibleDuplicates(
  candidate: CleanCustomerInput,
  customers: readonly Customer[],
  ignoreId?: EntityId,
): DuplicateMatch[] {
  const candidateNameKey = normalizeTextForSearch(candidate.name)

  return customers.flatMap((customer) => {
    if (customer.deletedAt !== null || customer.id === ignoreId) {
      return []
    }

    const matchesPhone = customer.phone === candidate.phone
    const matchesName =
      normalizeTextForSearch(customer.name) === candidateNameKey

    return matchesPhone || matchesName
      ? [{ customer, matchesPhone, matchesName }]
      : []
  })
}

// ===== Sorting =====

// Returns a NEW array sorted by name (Persian alphabet rules). The original
// array is not changed. Customers with the same name are ordered by id so the
// order is always the same.
export function sortCustomersByName(customers: readonly Customer[]): Customer[] {
  const collator = new Intl.Collator('fa')
  return [...customers].sort(
    (a, b) => collator.compare(a.name, b.name) || a.id.localeCompare(b.id),
  )
}