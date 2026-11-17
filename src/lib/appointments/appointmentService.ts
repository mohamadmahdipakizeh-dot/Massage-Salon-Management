import { cleanCustomerInput } from '../customers/customersLogic'
import type {
  CustomerInput,
  CustomerInputError,
} from '../customers/customersLogic'
import { db } from '../db/database'
import type {
  Appointment,
  AppointmentStatus,
  Customer,
  EntityId,
  PaymentStatus,
} from '../db/types'
import {
  cleanAppointmentDetails,
  statusChangeNeedsRuleCheck,
} from './appointmentLogic'
import type {
  AppointmentDetailsError,
  AppointmentDetailsInput,
  CleanAppointmentDetails,
} from './appointmentLogic'
import { checkAppointmentRules, getDatesToCheck, validateAppointmentTime } from './rules'
import type { RuleViolation } from './rules'
import type { AppointmentTime } from './time'

// Database operations for appointments. The rules themselves live in
// rules.ts (time/limit/conflict) and appointmentLogic.ts (other fields); this
// file loads the data, applies those rules and saves the result.
//
// Every "check and save" runs inside ONE database transaction. Without it,
// two browser tabs could both pass the conflict check and then both save,
// producing overlapping appointments.
//
// Expected problems are returned as result objects, not thrown.

// ===== Types =====

// Everything needed to create an appointment.
export interface NewAppointmentInput
  extends AppointmentTime,
    AppointmentDetailsInput {
  customerId: EntityId
  // Defaults to 'reserved'. A past appointment may be recorded directly as
  // 'completed'.
  status?: AppointmentStatus
  // Defaults to 'unpaid'.
  paymentStatus?: PaymentStatus
}

// Everything that can be edited on an existing appointment. The customer,
// status and payment status are changed with their own functions, and the
// customer can never be changed.
export interface EditAppointmentInput
  extends AppointmentTime,
    AppointmentDetailsInput {}

// Result of creating or changing an appointment.
export type SaveAppointmentResult =
  | { ok: true; appointment: Appointment }
  | {
      ok: false
      error: AppointmentDetailsError | 'customer_not_found' | 'not_found'
    }
  // A time rule failed (invalid time, daily limit, conflict). `violation`
  // says which one; the screen turns it into a Persian message.
  | { ok: false; error: 'rule_violation'; violation: RuleViolation }

// Everything needed to create an appointment together with a brand-new
// customer (the "new customer" tab of the New Appointment dialog).
export type NewAppointmentWithoutCustomer = Omit<NewAppointmentInput, 'customerId'>

// Result of creating an appointment together with a new customer.
export type SaveAppointmentWithNewCustomerResult =
  | { ok: true; appointment: Appointment; customer: Customer }
  | { ok: false; error: CustomerInputError | AppointmentDetailsError }
  | { ok: false; error: 'rule_violation'; violation: RuleViolation }

// ===== Helpers =====

// Loads every appointment that could affect a check for `date`: the day
// before, the day itself and the day after (an appointment may run past
// midnight). Must be called with a VALID date (getDatesToCheck throws on
// impossible dates), and inside the transaction that will also save.
async function loadAppointmentsAround(date: string): Promise<Appointment[]> {
  return db.appointments.where('date').anyOf(getDatesToCheck(date)).toArray()
}

// Copies cleaned details onto an appointment object. An empty massage type or
// empty notes remove the field, so clearing the text in the edit form really
// clears it.
function applyDetails(
  appointment: Appointment,
  details: CleanAppointmentDetails,
): void {
  appointment.amountToman = details.amountToman
  appointment.reminderMinutes = details.reminderMinutes
  if (details.massageType === null) {
    delete appointment.massageType
  } else {
    appointment.massageType = details.massageType
  }
  if (details.notes === null) {
    delete appointment.notes
  } else {
    appointment.notes = details.notes
  }
}

// Builds the record of a new appointment (not saved yet). Used by both create
// functions so a new appointment always gets the same defaults.
function buildNewAppointment(
  input: NewAppointmentWithoutCustomer,
  customerId: EntityId,
  status: AppointmentStatus,
  details: CleanAppointmentDetails,
): Appointment {
  const now = Date.now()
  const appointment: Appointment = {
    id: crypto.randomUUID(),
    customerId,
    date: input.date,
    startMinute: input.startMinute,
    durationMinutes: input.durationMinutes,
    status,
    paymentStatus: input.paymentStatus ?? 'unpaid',
    amountToman: details.amountToman,
    reminderMinutes: details.reminderMinutes,
    createdAt: now,
    updatedAt: now,
  }
  applyDetails(appointment, details)
  return appointment
}

// ===== Create =====

// Creates an appointment after checking the customer and all rules, in one
// transaction. The new appointment starts as 'reserved' / 'unpaid' unless the
// input says otherwise. Past dates are allowed (approved).
export async function createAppointment(
  input: NewAppointmentInput,
): Promise<SaveAppointmentResult> {
  const details = cleanAppointmentDetails(input)
  if (!details.ok) {
    return details
  }

  // Check the time values first: loadAppointmentsAround needs a real date.
  const timeCheck = validateAppointmentTime(input)
  if (!timeCheck.ok) {
    return { ok: false, error: 'rule_violation', violation: timeCheck.violation }
  }

  const status = input.status ?? 'reserved'

  return db.transaction(
    'rw',
    db.customers,
    db.appointments,
    async (): Promise<SaveAppointmentResult> => {
      // The customer must exist and must not be deleted.
      const customer = await db.customers.get(input.customerId)
      if (!customer || customer.deletedAt !== null) {
        return { ok: false, error: 'customer_not_found' }
      }

      const existing = await loadAppointmentsAround(input.date)
      const ruleCheck = checkAppointmentRules(
        {
          date: input.date,
          startMinute: input.startMinute,
          durationMinutes: input.durationMinutes,
          status,
        },
        existing,
      )
      if (!ruleCheck.ok) {
        return {
          ok: false,
          error: 'rule_violation',
          violation: ruleCheck.violation,
        }
      }

      const appointment = buildNewAppointment(
        input,
        input.customerId,
        status,
        details.value,
      )
      await db.appointments.add(appointment)
      return { ok: true, appointment }
    },
  )
}

// Creates a NEW customer and their first appointment together, in one
// transaction (the "new customer" tab of the New Appointment dialog).
//
// All checks (customer fields, details, time rules, daily limit, conflicts)
// run BEFORE anything is written. So if the appointment is refused, no
// customer is created; and if one of the two writes fails, the database
// transaction undoes the other.
//
// It does NOT look for duplicate customers: the screen should call
// findDuplicateCustomers first and let the user decide, as on the Customers
// screen.
export async function createAppointmentWithNewCustomer(
  customerInput: CustomerInput,
  appointmentInput: NewAppointmentWithoutCustomer,
): Promise<SaveAppointmentWithNewCustomerResult> {
  // Errors are reported in form order: customer fields first.
  const customerData = cleanCustomerInput(customerInput)
  if (!customerData.ok) {
    return customerData
  }
  const details = cleanAppointmentDetails(appointmentInput)
  if (!details.ok) {
    return details
  }
  const timeCheck = validateAppointmentTime(appointmentInput)
  if (!timeCheck.ok) {
    return { ok: false, error: 'rule_violation', violation: timeCheck.violation }
  }

  const status = appointmentInput.status ?? 'reserved'

  return db.transaction(
    'rw',
    db.customers,
    db.appointments,
    async (): Promise<SaveAppointmentWithNewCustomerResult> => {
      const existing = await loadAppointmentsAround(appointmentInput.date)
      const ruleCheck = checkAppointmentRules(
        {
          date: appointmentInput.date,
          startMinute: appointmentInput.startMinute,
          durationMinutes: appointmentInput.durationMinutes,
          status,
        },
        existing,
      )
      if (!ruleCheck.ok) {
        return {
          ok: false,
          error: 'rule_violation',
          violation: ruleCheck.violation,
        }
      }

      const now = Date.now()
      const customer: Customer = {
        id: crypto.randomUUID(),
        name: customerData.value.name,
        phone: customerData.value.phone,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      }
      const appointment = buildNewAppointment(
        appointmentInput,
        customer.id,
        status,
        details.value,
      )

      await db.customers.add(customer)
      await db.appointments.add(appointment)
      return { ok: true, appointment, customer }
    },
  )
}

// ===== Edit =====

// Changes date, time, duration, massage type, notes, amount and reminder of an
// existing appointment. The time rules are re-checked only when the date,
// start or duration really changed (the appointment itself is excluded from
// the check). A cancelled or no-show appointment can always be edited,
// because it occupies no time.
export async function updateAppointmentDetails(
  appointmentId: EntityId,
  input: EditAppointmentInput,
): Promise<SaveAppointmentResult> {
  const details = cleanAppointmentDetails(input)
  if (!details.ok) {
    return details
  }

  const timeCheck = validateAppointmentTime(input)
  if (!timeCheck.ok) {
    return { ok: false, error: 'rule_violation', violation: timeCheck.violation }
  }

  return db.transaction(
    'rw',
    db.appointments,
    async (): Promise<SaveAppointmentResult> => {
      const existing = await db.appointments.get(appointmentId)
      if (!existing) {
        return { ok: false, error: 'not_found' }
      }

      const timeChanged =
        existing.date !== input.date ||
        existing.startMinute !== input.startMinute ||
        existing.durationMinutes !== input.durationMinutes

      if (timeChanged) {
        const others = await loadAppointmentsAround(input.date)
        const ruleCheck = checkAppointmentRules(
          {
            id: existing.id,
            date: input.date,
            startMinute: input.startMinute,
            durationMinutes: input.durationMinutes,
            status: existing.status,
          },
          others,
        )
        if (!ruleCheck.ok) {
          return {
            ok: false,
            error: 'rule_violation',
            violation: ruleCheck.violation,
          }
        }
      }

      const updated: Appointment = {
        ...existing,
        date: input.date,
        startMinute: input.startMinute,
        durationMinutes: input.durationMinutes,
        updatedAt: Date.now(),
      }
      applyDetails(updated, details.value)

      await db.appointments.put(updated)
      return { ok: true, appointment: updated }
    },
  )
}

// ===== Status and payment =====

// Changes the status (reserved, completed, cancelled, no_show). Any change is
// allowed (approved). Only when an appointment "comes back" from cancelled or
// no-show to reserved/completed are the daily limit and conflicts checked
// again, and the change can be refused. Setting the same status again does
// nothing.
export async function changeAppointmentStatus(
  appointmentId: EntityId,
  status: AppointmentStatus,
): Promise<SaveAppointmentResult> {
  return db.transaction(
    'rw',
    db.appointments,
    async (): Promise<SaveAppointmentResult> => {
      const existing = await db.appointments.get(appointmentId)
      if (!existing) {
        return { ok: false, error: 'not_found' }
      }
      if (existing.status === status) {
        return { ok: true, appointment: existing }
      }

      if (statusChangeNeedsRuleCheck(existing.status, status)) {
        const others = await loadAppointmentsAround(existing.date)
        const ruleCheck = checkAppointmentRules(
          {
            id: existing.id,
            date: existing.date,
            startMinute: existing.startMinute,
            durationMinutes: existing.durationMinutes,
            status,
          },
          others,
        )
        if (!ruleCheck.ok) {
          return {
            ok: false,
            error: 'rule_violation',
            violation: ruleCheck.violation,
          }
        }
      }

      const updated: Appointment = {
        ...existing,
        status,
        updatedAt: Date.now(),
      }
      await db.appointments.put(updated)
      return { ok: true, appointment: updated }
    },
  )
}

// Changes paid/unpaid. Payment is independent of the status (approved): a
// reserved appointment can already be paid, for example a deposit. Revenue
// reports count only appointments that are both completed AND paid.
// Setting the same value again does nothing.
export async function setPaymentStatus(
  appointmentId: EntityId,
  paymentStatus: PaymentStatus,
): Promise<SaveAppointmentResult> {
  return db.transaction(
    'rw',
    db.appointments,
    async (): Promise<SaveAppointmentResult> => {
      const existing = await db.appointments.get(appointmentId)
      if (!existing) {
        return { ok: false, error: 'not_found' }
      }
      if (existing.paymentStatus === paymentStatus) {
        return { ok: true, appointment: existing }
      }

      const updated: Appointment = {
        ...existing,
        paymentStatus,
        updatedAt: Date.now(),
      }
      await db.appointments.put(updated)
      return { ok: true, appointment: updated }
    },
  )
}

// ===== Read =====

// Returns one appointment by id (any status), or undefined.
export async function getAppointmentById(
  appointmentId: EntityId,
): Promise<Appointment | undefined> {
  return db.appointments.get(appointmentId)
}

// Returns all appointments that START on `date` (any status), earliest first.
// An appointment that started the evening before and runs past midnight
// belongs to the previous date; showing it on the next day is up to the
// screen. The caller filters by status if needed.
export async function listAppointmentsByDate(
  date: string,
): Promise<Appointment[]> {
  const appointments = await db.appointments.where('date').equals(date).toArray()
  return appointments.sort((a, b) => a.startMinute - b.startMinute)
}

// Returns all appointments of one customer (any status), newest first. History
// uses this, also for customers that were deleted later.
export async function listAppointmentsForCustomer(
  customerId: EntityId,
): Promise<Appointment[]> {
  const appointments = await db.appointments
    .where('customerId')
    .equals(customerId)
    .toArray()
  return appointments.sort(
    (a, b) => b.date.localeCompare(a.date) || b.startMinute - a.startMinute,
  )
}
