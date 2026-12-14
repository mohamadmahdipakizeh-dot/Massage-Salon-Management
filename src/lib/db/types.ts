// Unique identifier of any record. It is a UUID string created with
// crypto.randomUUID(), not an auto-increment number, so records created on
// different devices (offline) can never get the same id.
export type EntityId = string

// Appointment lifecycle.
// A "cancelled" appointment is treated as if it never existed for the
// 20-per-day limit and for time conflicts. The record itself is kept
// (never silently deleted) and only its status changes.
export type AppointmentStatus =
  | 'reserved'
  | 'completed'
  | 'cancelled'
  | 'no_show'

// Payment state of an appointment.
export type PaymentStatus = 'paid' | 'unpaid'

// Allowed reminder times, in minutes before the appointment.
// "No reminder" is expressed with null in Appointment.reminderMinutes.
// The screens offer only 15 and 60 (Phase 8.15). 30 is kept in the type as a
// legacy value because older appointments and backup files contain it.
export type ReminderMinutes = 15 | 30 | 60

// A customer of the salon.
export interface Customer {
  id: EntityId
  name: string
  // An Iranian phone number in the standard form made by normalizePhone:
  // 11 digits starting with 0, for example 09123456789.
  phone: string
  // Times are milliseconds since 1970 (Date.now()). They are informational
  // only; they must not be trusted to resolve sync conflicts.
  createdAt: number
  updatedAt: number
  // null = active customer.
  // A number = the customer was "deleted": hidden from lists and search, but
  // the record stays so completed appointments keep their customer name and
  // phone in History. Not indexed: IndexedDB cannot index null, so active
  // customers are filtered in code (the customer count is small).
  deletedAt: number | null
}

// One massage appointment.
export interface Appointment {
  id: EntityId
  // The customer this appointment belongs to (Customer.id).
  customerId: EntityId

  // Calendar date of the START of the appointment, "YYYY-MM-DD", Gregorian,
  // in Asia/Tehran time. It is shown to the user as a Jalali date.
  // Plain text in this format sorts correctly, which is used for History
  // ordering and for date-range reports.
  date: string
  // Start time as minutes after midnight (0-1439). Example: 14:30 -> 870.
  startMinute: number
  // Length of the appointment in minutes.
  durationMinutes: number
  // The end time is NOT stored; it is always startMinute + durationMinutes.
  // It may exceed 1440: an appointment that starts at 23:30 and lasts
  // 60 minutes ends the next day at 00:30 and still belongs to `date`.

  // Optional, entered manually.
  massageType?: string
  notes?: string

  status: AppointmentStatus
  paymentStatus: PaymentStatus
  // Price in Toman, a whole number (no decimals), entered manually.
  amountToman: number
  // Minutes before the appointment to remind, or null when reminders are off.
  reminderMinutes: ReminderMinutes | null
  lastHistoryEdit?: {at: number; reason: string}
  // Same meaning as in Customer.
  createdAt: number
  updatedAt: number
}