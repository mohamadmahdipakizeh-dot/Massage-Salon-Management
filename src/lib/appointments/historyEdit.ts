import { db } from '../db/database'
import { hasSameContent } from './appointmentContent'
import {
  changeAppointmentStatus,
  setPaymentStatus,
  updateAppointmentDetails,
} from './appointmentService'
import { cleanEditReason } from './historyEditReason'
import type { EditReasonError } from './historyEditReason'

// Changing an appointment from the History screen (Phase 8.11).
//
// Rule decided by the user: a change made from History needs a written reason,
// and the date of that edit is kept with it. These functions run the SAME
// changes as appointmentService.ts (so all existing rules still apply) and
// then store `lastHistoryEdit` = { at: when, reason: why } on the appointment.
//
// Everything happens in ONE transaction: if saving the note fails, the change
// itself is undone too. A change that changed nothing (for example a payment
// set to the value it already had) is not noted.

// What the three service functions return and accept, taken from the service
// itself so these wrappers can never drift away from it.
type StatusResult = Awaited<ReturnType<typeof changeAppointmentStatus>>
type PaymentResult = Awaited<ReturnType<typeof setPaymentStatus>>
type DetailsResult = Awaited<ReturnType<typeof updateAppointmentDetails>>
type NewStatus = Parameters<typeof changeAppointmentStatus>[1]
type NewPayment = Parameters<typeof setPaymentStatus>[1]
type NewDetails = Parameters<typeof updateAppointmentDetails>[1]

// A normal service result, or a refusal because the reason is missing or bad.
export type WithReasonError<R> = R | { ok: false; error: EditReasonError }

// Shared steps of the three functions: check the reason, run the change inside
// a transaction, and write the note only when something really changed.
async function runHistoryEdit<R extends { ok: boolean }>(
  appointmentId: string,
  rawReason: string,
  now: Date,
  performChange: () => Promise<R>,
): Promise<WithReasonError<R>> {
  const reason = cleanEditReason(rawReason)
  if (!reason.ok) return { ok: false, error: reason.error }

  // The outer transaction covers both tables, so the transactions inside the
  // service functions join it instead of starting separate ones.
  return db.transaction('rw', db.customers, db.appointments, async () => {
    const before = await db.appointments.get(appointmentId)
    const result = await performChange()
    // A refused change (rule violation, not found...) is returned as it is.
    if (!result.ok) return result

    const after = await db.appointments.get(appointmentId)
    if (before === undefined || after === undefined || hasSameContent(before, after)) {
      return result
    }

    await db.appointments.update(appointmentId, {
      lastHistoryEdit: { at: now.getTime(), reason: reason.value },
    })
    const updated = await db.appointments.get(appointmentId)
    // Give the caller the appointment as saved, including the new note.
    return updated === undefined ? result : { ...result, appointment: updated }
  })
}

// Changes the status of an appointment from History.
export function changeStatusFromHistory(
  appointmentId: string,
  newStatus: NewStatus,
  reason: string,
  now: Date = new Date(),
): Promise<WithReasonError<StatusResult>> {
  return runHistoryEdit(appointmentId, reason, now, () =>
    changeAppointmentStatus(appointmentId, newStatus),
  )
}

// Changes the payment status of an appointment from History.
export function setPaymentFromHistory(
  appointmentId: string,
  newPayment: NewPayment,
  reason: string,
  now: Date = new Date(),
): Promise<WithReasonError<PaymentResult>> {
  return runHistoryEdit(appointmentId, reason, now, () =>
    setPaymentStatus(appointmentId, newPayment),
  )
}

// Saves the edited details (date, time, duration, massage type, notes, amount)
// of an appointment from History.
export function updateDetailsFromHistory(
  appointmentId: string,
  newDetails: NewDetails,
  reason: string,
  now: Date = new Date(),
): Promise<WithReasonError<DetailsResult>> {
  return runHistoryEdit(appointmentId, reason, now, () =>
    updateAppointmentDetails(appointmentId, newDetails),
  )
}
