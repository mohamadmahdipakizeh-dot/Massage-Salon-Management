// Persian digits (۰-۹) start at U+06F0 and Arabic-Indic digits (٠-٩) start
// at U+0660 in the Unicode table.
const PERSIAN_ZERO_CODE = 0x06f0
const ARABIC_INDIC_ZERO_CODE = 0x0660

// Invisible direction/formatting characters that often come along when a
// number is copied from Persian text (for example the right-to-left mark or
// the zero-width non-joiner). They are not digits and must not matter.
const INVISIBLE_MARKS = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g

// Replaces every Persian or Arabic-Indic digit with the English digit 0-9.
function toEnglishDigits(text: string): string {
  return text.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (character) => {
    const code = character.charCodeAt(0)
    const digit =
      code >= PERSIAN_ZERO_CODE
        ? code - PERSIAN_ZERO_CODE
        : code - ARABIC_INDIC_ZERO_CODE
    return String(digit)
  })
}

// Turns a typed phone number into the one standard form that is stored and
// searched: English digits only, no spaces, dashes, dots or parentheses.
// A "+" is kept only when it is the very first character.
//
// Examples:
//   "۰۹۱۲ ۳۴۵-۶۷۸۹"      -> "09123456789"
//   "+98 (912) 345 6789"  -> "+989123456789"
//
// Why: the same number can be typed in many ways. Comparing the standard
// form makes search and duplicate detection work no matter how it was typed.
//
// Limitation: it does not convert between "09..." and "+989..." / "0098...",
// so those three forms of the same Iranian number are treated as different.
export function normalizePhone(input: string): string {
  const cleaned = toEnglishDigits(input.replace(INVISIBLE_MARKS, '')).trim()

  const hasLeadingPlus = cleaned.startsWith('+')
  const digitsOnly = cleaned.replace(/\D/g, '')

  // Nothing usable was typed (a lone "+" is not a phone number either).
  if (digitsOnly === '') {
    return ''
  }

  return hasLeadingPlus ? `+${digitsOnly}` : digitsOnly
}