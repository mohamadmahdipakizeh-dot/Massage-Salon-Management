import type { Appointment, ReminderMinutes } from '../db/types'
import { formatTime } from '../time/format'
import { DEFAULT_REMINDER_MINUTES } from './appointmentLogic'
import { SELECTABLE_REMINDER_MINUTES } from './reminderLogic'
import { MAX_DURATION_MINUTES, MIN_DURATION_MINUTES } from './rules'

// Pure rules for the "New Appointment" form: turning what the user typed
// (texts) into the numbers the appointment service needs, and reporting which
// field is wrong. It does not touch the database and does not apply the
// business rules (daily limit, conflicts): the appointment service does that
// when the appointment is saved.

// ===== Constants =====

// Durations offered in the select box, in minutes (approved list).
export const DURATION_PRESETS = [30, 45, 60, 90, 120] as const

// The value of the select box that means "the user types the minutes".
export const CUSTOM_DURATION_CHOICE = 'custom'

// Duration selected when the form opens.
export const DEFAULT_DURATION_CHOICE = '60'

// The value of the reminder select box that means "no reminder".
export const REMINDER_OFF_CHOICE = 'off'

// Reminder selected when a new appointment form opens. It is the same value
// the appointment service uses when no reminder is given (60 minutes).
export const DEFAULT_REMINDER_CHOICE = String(DEFAULT_REMINDER_MINUTES)

// ===== Types =====

// What the form keeps while the user types. Everything is text, because it
// comes straight from input fields.
export interface AppointmentFormValues {
  // null until the user picks a customer.
  customerId: string | null
  // Stored date format, "YYYY-MM-DD" (chosen in the Jalali calendar).
  date: string
  // For example "14:30". Persian digits are accepted.
  startTime: string
  // One of the DURATION_PRESETS as text ("30", "45", ...) or 'custom'.
  durationChoice: string
  // Minutes typed by the user; only used when durationChoice is 'custom'.
  customDuration: string
  massageType: string
  notes: string
  // One of the reminder choices as text ("15", "60"), REMINDER_OFF_CHOICE, or
  // the old "30" when the edited appointment still has it.
  reminderChoice: string
}

// Why a field of the form is not valid. The screen turns each code into a
// Persian message.
export interface AppointmentFormErrors {
  customer?: 'customer_required'
  startTime?: 'start_required' | 'start_invalid'
  duration?: 'duration_required' | 'duration_invalid'
}

// The checked time/detail fields, ready to be sent to the appointment
// service. They do not include the customer (see CheckedAppointmentForm).
export interface CheckedTimeFields {
  date: string
  startMinute: number
  durationMinutes: number
  // Texts are passed as typed; the service cleans and measures them.
  massageType: string
  notes: string
  // Minutes before the appointment, or null when the reminder is off.
  reminderMinutes: number | null
}

export type TimeFieldsResult =
  | { ok: true; value: CheckedTimeFields }
  | { ok: false; errors: AppointmentFormErrors }

// The checked values for an EXISTING customer: the time fields plus the id.
export interface CheckedAppointmentForm extends CheckedTimeFields {
  customerId: string
}

export type AppointmentFormResult =
  | { ok: true; value: CheckedAppointmentForm }
  | { ok: false; errors: AppointmentFormErrors }

// ===== Helpers =====

const PERSIAN_ZERO_CODE = 0x06f0
const ARABIC_INDIC_ZERO_CODE = 0x0660

// Invisible direction marks that sneak in when text is copied (they must not
// make a valid time look invalid).
const INVISIBLE_MARKS = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g

// Replaces Persian (۰-۹) and Arabic-Indic (٠-٩) digits with English digits.
export function convertDigitsToEnglish(text: string): string {
  return text.replace(/[۰-۹٠-٩]/g, (character) => {
    const code = character.charCodeAt(0)
    const digit =
      code >= PERSIAN_ZERO_CODE
        ? code - PERSIAN_ZERO_CODE
        : code - ARABIC_INDIC_ZERO_CODE
    return String(digit)
  })
}

// Prepares a typed text for number parsing: invisible marks removed, digits
// converted to English and the ends trimmed.
function prepareNumberText(text: string): string {
  return convertDigitsToEnglish(text.replace(INVISIBLE_MARKS, '')).trim()
}

// ===== Parsing =====

// Turns a typed start time ("9:05", "14:30", "۱۴:۳۰") into minutes after
// midnight (545, 870, 870). Returns null when the text is not a valid
// 24-hour time. The hour may have one or two digits, the minutes must have
// two ("9:5" is rejected so it cannot be confused with 9:50).
export function parseStartTime(text: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(prepareNumberText(text))
  if (!match) {
    return null
  }

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) {
    return null
  }
  return hours * 60 + minutes
}

// Turns a typed number of minutes ("75", "۷۵") into a whole number inside
// the allowed range (1 to 1440). Returns null for anything else: empty text,
// decimals, signs, letters or a value out of range.
export function parseCustomDuration(text: string): number | null {
  const prepared = prepareNumberText(text)
  if (!/^\d{1,4}$/.test(prepared)) {
    return null
  }

  const minutes = Number(prepared)
  if (minutes < MIN_DURATION_MINUTES || minutes > MAX_DURATION_MINUTES) {
    return null
  }
  return minutes
}

// The duration the form currently describes, in minutes, or null when it is
// missing or invalid. Used both for validation and for showing the end time
// while the user is still typing.
export function getFormDuration(
  values: Pick<AppointmentFormValues, 'durationChoice' | 'customDuration'>,
): number | null {
  if (values.durationChoice === CUSTOM_DURATION_CHOICE) {
    return parseCustomDuration(values.customDuration)
  }

  const preset = Number(values.durationChoice)
  return DURATION_PRESETS.some((value) => value === preset) ? preset : null
}

// ===== Reminder choice =====

// Turns the stored reminder into the value of the select box:
// 60 -> "60", null (off) -> "off".
export function getReminderChoiceFromMinutes(
  minutes: ReminderMinutes | null,
): string {
  return minutes === null ? REMINDER_OFF_CHOICE : String(minutes)
}

// Turns the value of the select box back into the reminder to save:
// "off" -> null, "15" -> 15. The select box can only hold its own options, so
// a strange text is not expected; if it ever happens the result is NaN, which
// the appointment service refuses with a "reminder_invalid" error instead of
// saving a wrong reminder.
export function getReminderFromChoice(choice: string): number | null {
  return choice === REMINDER_OFF_CHOICE ? null : Number(choice)
}

// True for a choice that the select box does not offer normally: the old
// 30-minute value of an appointment made before Phase 8.15. The box shows it
// only while it is selected, so saving the appointment keeps it unchanged.
export function isLegacyReminderChoice(choice: string): boolean {
  return (
    choice !== REMINDER_OFF_CHOICE &&
    !SELECTABLE_REMINDER_MINUTES.some((minutes) => String(minutes) === choice)
  )
}

// ===== Filling the form from a saved appointment =====

// Turns a saved appointment into the values of the form, so the edit form
// opens with what is stored. The start time is written as "HH:mm". A duration
// that is one of the select-box choices selects it; any other duration
// selects "custom" and is written in the minutes field.
export function getFormValuesFromAppointment(
  appointment: Pick<
    Appointment,
    | 'customerId'
    | 'date'
    | 'startMinute'
    | 'durationMinutes'
    | 'massageType'
    | 'notes'
    | 'reminderMinutes'
  >,
): AppointmentFormValues {
  const isPreset = DURATION_PRESETS.some(
    (minutes) => minutes === appointment.durationMinutes,
  )

  return {
    customerId: appointment.customerId,
    date: appointment.date,
    startTime: formatTime(appointment.startMinute),
    durationChoice: isPreset
      ? String(appointment.durationMinutes)
      : CUSTOM_DURATION_CHOICE,
    customDuration: isPreset ? '' : String(appointment.durationMinutes),
    // Fields that were never filled in are not stored: show them empty.
    massageType: appointment.massageType ?? '',
    notes: appointment.notes ?? '',
    reminderChoice: getReminderChoiceFromMinutes(appointment.reminderMinutes),
  }
}

// ===== Validation =====

// Checks everything except the customer: start time and duration (the date
// always comes from the calendar). Used by both ways of booking: for an
// existing customer and for a new customer typed in the dialog.
export function checkAppointmentTimeFields(
  values: AppointmentFormValues,
): TimeFieldsResult {
  const errors: AppointmentFormErrors = {}

  const startMinute = parseStartTime(values.startTime)
  if (startMinute === null) {
    errors.startTime =
      values.startTime.trim() === '' ? 'start_required' : 'start_invalid'
  }

  const durationMinutes = getFormDuration(values)
  if (durationMinutes === null) {
    errors.duration =
      values.durationChoice === CUSTOM_DURATION_CHOICE &&
      values.customDuration.trim() === ''
        ? 'duration_required'
        : 'duration_invalid'
  }

  // The explicit null checks also let TypeScript know the values are real
  // numbers below.
  if (startMinute === null || durationMinutes === null) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    value: {
      date: values.date,
      startMinute,
      durationMinutes,
      massageType: values.massageType,
      notes: values.notes,
      reminderMinutes: getReminderFromChoice(values.reminderChoice),
    },
  }
}

// Checks the whole form for an EXISTING customer. On success returns the
// numbers for the service; otherwise returns the problem of every wrong field
// at once (so the user can fix them all in one go).
export function checkAppointmentForm(
  values: AppointmentFormValues,
): AppointmentFormResult {
  const timeFields = checkAppointmentTimeFields(values)
  const errors: AppointmentFormErrors = timeFields.ok ? {} : timeFields.errors

  if (values.customerId === null) {
    errors.customer = 'customer_required'
  }

  if (values.customerId === null || !timeFields.ok) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    value: { customerId: values.customerId, ...timeFields.value },
  }
}
