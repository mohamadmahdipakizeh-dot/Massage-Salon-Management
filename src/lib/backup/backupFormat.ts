import {
  MAX_MASSAGE_TYPE_LENGTH,
  MAX_NOTES_LENGTH,
} from '../appointments/appointmentLogic'
import { MAX_EDIT_REASON_LENGTH } from '../appointments/historyEditReason'
import type {
  Appointment,
  AppointmentStatus,
  Customer,
  PaymentStatus,
} from '../db/types'

// Backup file format of MSM (Phase 8.10).
//
// This file is pure logic: it builds the backup object, turns it into text,
// and checks a text that the user selected before anything is restored. It
// never reads or writes the database and never touches the screen, so it can
// be tested without a browser.

// ===== Types and constants =====

// Written into every backup so that a random JSON file is not mistaken for one.
export const BACKUP_APP_NAME = 'msm'

// Version of the file layout. A restore refuses any other version instead of
// guessing what the fields mean.
export const BACKUP_FORMAT_VERSION = 1

// The whole content of a backup file.
export interface BackupFile {
  app: typeof BACKUP_APP_NAME
  formatVersion: typeof BACKUP_FORMAT_VERSION
  // ISO 8601 text (UTC) of the moment the backup was created.
  createdAt: string
  // Number of records, repeated on purpose: a cut-off or edited file no longer
  // matches it, so a damaged file is noticed before anything is restored.
  counts: { customers: number; appointments: number }
  // ALL customers, including soft-deleted ones (History still needs them).
  customers: Customer[]
  appointments: Appointment[]
}

// Why a file was rejected. Persian messages live in backupMessages.ts.
export type BackupErrorCode =
  | 'not_json'
  | 'not_msm_backup'
  | 'unsupported_version'
  | 'invalid_structure'
  | 'count_mismatch'
  | 'invalid_customer'
  | 'invalid_appointment'
  | 'duplicate_customer_id'
  | 'duplicate_appointment_id'
  | 'unknown_customer'

export interface BackupError {
  code: BackupErrorCode
  // 0-based position of the broken record inside its list (when it applies).
  index?: number
  // Name of the first invalid field (when it applies).
  field?: string
}

export type ParseBackupResult =
  | { ok: true; backup: BackupFile }
  | { ok: false; error: BackupError }

const APPOINTMENT_STATUSES: readonly AppointmentStatus[] = [
  'reserved',
  'completed',
  'cancelled',
  'no_show',
]
const PAYMENT_STATUSES: readonly PaymentStatus[] = ['paid', 'unpaid']
const REMINDER_VALUES: readonly Appointment['reminderMinutes'][] = [15, 30, 60, null]

// ===== Creating a backup =====

// Builds the backup object from the full content of both tables.
// `now` can be passed in by tests so the result is predictable.
export function createBackupFile(
  customers: readonly Customer[],
  appointments: readonly Appointment[],
  now: Date = new Date(),
): BackupFile {
  return {
    app: BACKUP_APP_NAME,
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: now.toISOString(),
    counts: { customers: customers.length, appointments: appointments.length },
    customers: [...customers],
    appointments: [...appointments],
  }
}

// Turns the backup into the text that is saved as a .json file.
// Two-space indentation keeps the file readable if the user opens it.
export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2)
}

// File name such as "msm-backup-2026-11-29-2015.json". The date and time are
// written in Asia/Tehran time (like the rest of the app), whatever the time
// zone of the device is.
export function getBackupFileName(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tehran',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(now)

  // Reads one named piece (year, month, ...) of the formatted date.
  const read = (type: string): string =>
    parts.find((part) => part.type === type)?.value ?? '00'

  return `msm-backup-${read('year')}-${read('month')}-${read('day')}-${read('hour')}${read('minute')}.json`
}

// ===== Small value checks =====

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

// A timestamp in milliseconds: a finite number, zero or more.
function isTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  )
}

// True only for a REAL calendar day written as YYYY-MM-DD ("2026-02-30" fails).
function isRealIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const year = Number(value.slice(0, 4))
  const month = Number(value.slice(5, 7))
  const day = Number(value.slice(8, 10))
  const check = new Date(Date.UTC(year, month - 1, day))
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  )
}

// ===== Checking one record =====

// Result of checking one record: the clean copy, or the first bad field
// (`null` means the record itself is not an object).
type RecordCheck<T> =
  | { ok: true; value: T }
  | { ok: false; field: string | null }

// Checks one customer and returns a clean copy that has exactly the known
// fields (unknown extra fields in the file are dropped, never stored).
function readCustomer(raw: unknown): RecordCheck<Customer> {
  if (!isRecord(raw)) return { ok: false, field: null }

  if (!isNonEmptyString(raw.id)) return { ok: false, field: 'id' }
  if (!isNonEmptyString(raw.name)) return { ok: false, field: 'name' }
  if (!isNonEmptyString(raw.phone)) return { ok: false, field: 'phone' }
  if (!isTimestamp(raw.createdAt)) return { ok: false, field: 'createdAt' }
  if (!isTimestamp(raw.updatedAt)) return { ok: false, field: 'updatedAt' }
  // deletedAt: null = active customer, a number = soft-deleted customer.
  const deletedAt = raw.deletedAt
  if (deletedAt !== null && !isTimestamp(deletedAt)) {
    return { ok: false, field: 'deletedAt' }
  }

  return {
    ok: true,
    value: {
      id: raw.id,
      name: raw.name,
      phone: raw.phone,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      deletedAt,
    },
  }
}

// Checks one appointment the same way. Only the SHAPE of the data is checked
// here. The business rules (20 per day, no overlap) are deliberately NOT
// re-checked: a restore must bring back exactly what was saved.
function readAppointment(raw: unknown): RecordCheck<Appointment> {
  if (!isRecord(raw)) return { ok: false, field: null }

  if (!isNonEmptyString(raw.id)) return { ok: false, field: 'id' }
  if (!isNonEmptyString(raw.customerId)) return { ok: false, field: 'customerId' }
  if (!isRealIsoDate(raw.date)) return { ok: false, field: 'date' }
  // startMinute: minutes after midnight (0 to 1439).
  if (!isIntegerInRange(raw.startMinute, 0, 1439)) {
    return { ok: false, field: 'startMinute' }
  }
  if (!isIntegerInRange(raw.durationMinutes, 1, 1440)) {
    return { ok: false, field: 'durationMinutes' }
  }

  // massageType and notes are optional: missing is fine, wrong type is not.
  const massageType = raw.massageType
  if (
    massageType !== undefined &&
    (typeof massageType !== 'string' ||
      massageType.length === 0 ||
      massageType.length > MAX_MASSAGE_TYPE_LENGTH)
  ) {
    return { ok: false, field: 'massageType' }
  }
  const notes = raw.notes
  if (
    notes !== undefined &&
    (typeof notes !== 'string' ||
      notes.length === 0 ||
      notes.length > MAX_NOTES_LENGTH)
  ) {
    return { ok: false, field: 'notes' }
  }

  // lastHistoryEdit is optional: the note left by an edit made from History
  // (when it happened and why). It must be kept, so it is checked here too.
  const rawNote = raw.lastHistoryEdit
  let lastHistoryEdit: { at: number; reason: string } | undefined
  if (rawNote !== undefined) {
    if (
      !isRecord(rawNote) ||
      !isTimestamp(rawNote.at) ||
      !isNonEmptyString(rawNote.reason) ||
      rawNote.reason.length > MAX_EDIT_REASON_LENGTH
    ) {
      return { ok: false, field: 'lastHistoryEdit' }
    }
    lastHistoryEdit = { at: rawNote.at, reason: rawNote.reason }
  }

  const status = APPOINTMENT_STATUSES.find((item) => item === raw.status)
  if (status === undefined) return { ok: false, field: 'status' }
  const paymentStatus = PAYMENT_STATUSES.find((item) => item === raw.paymentStatus)
  if (paymentStatus === undefined) return { ok: false, field: 'paymentStatus' }

  // amountToman: a whole number of Toman, zero or more.
  if (
    typeof raw.amountToman !== 'number' ||
    !Number.isSafeInteger(raw.amountToman) ||
    raw.amountToman < 0
  ) {
    return { ok: false, field: 'amountToman' }
  }

  // reminderMinutes: 15, 30, 60, or null (reminder switched off).
  const reminder = REMINDER_VALUES.find((item) => item === raw.reminderMinutes)
  if (reminder === undefined) return { ok: false, field: 'reminderMinutes' }

  if (!isTimestamp(raw.createdAt)) return { ok: false, field: 'createdAt' }
  if (!isTimestamp(raw.updatedAt)) return { ok: false, field: 'updatedAt' }

  const value: Appointment = {
    id: raw.id,
    customerId: raw.customerId,
    date: raw.date,
    startMinute: raw.startMinute,
    durationMinutes: raw.durationMinutes,
    status,
    paymentStatus,
    amountToman: raw.amountToman,
    reminderMinutes: reminder,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  }
  // Optional fields are added only when present, so no empty keys are created.
  if (massageType !== undefined) value.massageType = massageType
  if (notes !== undefined) value.notes = notes
  if (lastHistoryEdit !== undefined) value.lastHistoryEdit = lastHistoryEdit

  return { ok: true, value }
}

// ===== Checking a whole file =====

function fail(error: BackupError): ParseBackupResult {
  return { ok: false, error }
}

// Checks the text of a selected file. Nothing is changed anywhere: the caller
// restores the data only when this returns `ok: true`. The first problem found
// is reported (the user then fixes or replaces the file and tries again).
export function parseBackup(text: string): ParseBackupResult {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return fail({ code: 'not_json' })
  }

  // The file must be an MSM backup, in a layout version this app understands.
  if (!isRecord(data) || data.app !== BACKUP_APP_NAME) {
    return fail({ code: 'not_msm_backup' })
  }
  if (data.formatVersion !== BACKUP_FORMAT_VERSION) {
    return fail({ code: 'unsupported_version' })
  }

  // Top-level structure.
  if (typeof data.createdAt !== 'string' || Number.isNaN(Date.parse(data.createdAt))) {
    return fail({ code: 'invalid_structure', field: 'createdAt' })
  }
  if (!Array.isArray(data.customers)) {
    return fail({ code: 'invalid_structure', field: 'customers' })
  }
  if (!Array.isArray(data.appointments)) {
    return fail({ code: 'invalid_structure', field: 'appointments' })
  }
  const counts = data.counts
  if (
    !isRecord(counts) ||
    !isIntegerInRange(counts.customers, 0, Number.MAX_SAFE_INTEGER) ||
    !isIntegerInRange(counts.appointments, 0, Number.MAX_SAFE_INTEGER)
  ) {
    return fail({ code: 'invalid_structure', field: 'counts' })
  }
  // A cut-off or hand-edited file usually fails this check.
  if (
    counts.customers !== data.customers.length ||
    counts.appointments !== data.appointments.length
  ) {
    return fail({ code: 'count_mismatch' })
  }

  // Customers: every record valid, ids unique.
  const customers: Customer[] = []
  const customerIds = new Set<string>()
  for (const [index, raw] of data.customers.entries()) {
    const checked = readCustomer(raw)
    if (!checked.ok) {
      return fail({
        code: 'invalid_customer',
        index,
        ...(checked.field === null ? {} : { field: checked.field }),
      })
    }
    if (customerIds.has(checked.value.id)) {
      return fail({ code: 'duplicate_customer_id', index })
    }
    customerIds.add(checked.value.id)
    customers.push(checked.value)
  }

  // Appointments: every record valid, ids unique, and every appointment must
  // point at a customer that is inside the same file (deleted ones count).
  const appointments: Appointment[] = []
  const appointmentIds = new Set<string>()
  for (const [index, raw] of data.appointments.entries()) {
    const checked = readAppointment(raw)
    if (!checked.ok) {
      return fail({
        code: 'invalid_appointment',
        index,
        ...(checked.field === null ? {} : { field: checked.field }),
      })
    }
    if (appointmentIds.has(checked.value.id)) {
      return fail({ code: 'duplicate_appointment_id', index })
    }
    if (!customerIds.has(checked.value.customerId)) {
      return fail({ code: 'unknown_customer', index, field: 'customerId' })
    }
    appointmentIds.add(checked.value.id)
    appointments.push(checked.value)
  }

  return {
    ok: true,
    backup: {
      app: BACKUP_APP_NAME,
      formatVersion: BACKUP_FORMAT_VERSION,
      createdAt: data.createdAt,
      counts: { customers: customers.length, appointments: appointments.length },
      customers,
      appointments,
    },
  }
}
