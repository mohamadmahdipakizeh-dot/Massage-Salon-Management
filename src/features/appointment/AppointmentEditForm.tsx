import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertIcon } from '../../app/icons'
import {
  checkAppointmentTimeFields,
  getFormValuesFromAppointment,
} from '../../lib/appointments/appointmentForm'
import type { AppointmentFormValues } from '../../lib/appointments/appointmentForm'
import {
  checkAmountInput,
  formatToman,
} from '../../lib/appointments/appointmentMoney'
import { updateAppointmentDetails } from '../../lib/appointments/appointmentService'
import { updateDetailsFromHistory } from '../../lib/appointments/historyEdit'
import {
  cleanEditReason,
  isEditReasonError,
} from '../../lib/appointments/historyEditReason'
import type { Appointment } from '../../lib/db/types'
import { getEditReasonErrorMessage } from './editReasonMessages'
import EditReasonField from './EditReasonField'
import {
  describeSaveFailure,
  getAmountErrorMessage,
  messagesFromFormErrors,
  SAVE_ERROR_MESSAGE,
} from './appointmentFormMessages'
import type { FailureField, FieldMessages } from './appointmentFormMessages'
import AppointmentFields from './AppointmentFields'

interface AppointmentEditFormProps {
  // The appointment being edited (as last saved).
  appointment: Appointment
  // Called when the user leaves the form without saving.
  onCancel: () => void
  // Called after the changes were saved, with the saved appointment.
  onSaved: (appointment: Appointment) => void
  // True when the form was opened from the History screen: the user must then
  // write the reason of the change, and it is saved with the appointment.
  // Left out (false) on the Appointments screen, where nothing changes.
  requireReason?: boolean
}

// The form that edits a saved appointment: date, start time, duration, massage
// type, notes and amount. It is shown inside the details dialog.
//
// What is NOT editable here (approved decisions): the customer (to move an
// appointment to another customer, cancel it and book a new one), and the
// status and payment status, which have their own buttons in the dialog. The
// reminder is kept as it is.
//
// The form only collects and checks the typed values. If the date, start time
// or duration changed, updateAppointmentDetails checks the daily limit and
// the time conflicts again inside its database transaction, and a refusal is
// shown here as a message (the appointment is not changed).
//
// From History (`requireReason`), a "reason" field is added. The form checks
// it together with the other fields, and the changes are saved with
// updateDetailsFromHistory, which stores the reason and the date of the edit.
function AppointmentEditForm({
  appointment,
  onCancel,
  onSaved,
  requireReason = false,
}: AppointmentEditFormProps) {
  // The form opens with the stored values.
  const [values, setValues] = useState<AppointmentFormValues>(() =>
    getFormValuesFromAppointment(appointment),
  )
  // The amount is typed as text and checked when the form is saved.
  const [amountText, setAmountText] = useState(String(appointment.amountToman))

  // The reason of the change (used only when `requireReason` is true) and its
  // error message.
  const [reasonText, setReasonText] = useState('')
  const [reasonMessage, setReasonMessage] = useState<string | undefined>(undefined)

  const [fieldMessages, setFieldMessages] = useState<FieldMessages>({})
  // A message about the whole form (limit reached, time conflict, ...).
  const [formMessage, setFormMessage] = useState<string | null>(null)
  // True while the changes are being saved; it blocks a second click.
  const [isSaving, setIsSaving] = useState(false)

  const formRef = useRef<HTMLFormElement>(null)
  // Counts the failed attempts. When it changes, focus moves to the first
  // field that has an error.
  const [focusRequest, setFocusRequest] = useState(0)

  useEffect(() => {
    if (focusRequest > 0) {
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus()
    }
  }, [focusRequest])

  // Removes the message of one field (the user is fixing it).
  function clearMessage(field: Exclude<FailureField, null>) {
    setFieldMessages((current) => {
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  // Changes some values and removes the messages that are now out of date.
  function changeValues(
    changes: Partial<AppointmentFormValues>,
    clearedField: Exclude<FailureField, null> | null,
  ) {
    setValues((current) => ({ ...current, ...changes }))
    setFormMessage(null)
    if (clearedField !== null) {
      clearMessage(clearedField)
    }
  }

  function changeReason(text: string) {
    setReasonText(text)
    setFormMessage(null)
    setReasonMessage(undefined)
  }

  function changeAmount(text: string) {
    setAmountText(text)
    setFormMessage(null)
    clearMessage('amount')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) {
      return
    }
    setFormMessage(null)

    // Check every field first and report all problems at once.
    const timeCheck = checkAppointmentTimeFields(values)
    const amountCheck = checkAmountInput(amountText)
    // The reason is checked only when it is required (History).
    const reasonCheck = requireReason ? cleanEditReason(reasonText) : null
    if (!timeCheck.ok || !amountCheck.ok || (reasonCheck !== null && !reasonCheck.ok)) {
      const messages: FieldMessages = timeCheck.ok
        ? {}
        : messagesFromFormErrors(timeCheck.errors)
      if (!amountCheck.ok) {
        messages.amount = getAmountErrorMessage(amountCheck.error)
      }
      setFieldMessages(messages)
      setReasonMessage(
        reasonCheck !== null && !reasonCheck.ok
          ? getEditReasonErrorMessage(reasonCheck.error)
          : undefined,
      )
      setFocusRequest((count) => count + 1)
      return
    }
    setFieldMessages({})
    setReasonMessage(undefined)
    setIsSaving(true)

    try {
      const details = {
        date: timeCheck.value.date,
        startMinute: timeCheck.value.startMinute,
        durationMinutes: timeCheck.value.durationMinutes,
        massageType: timeCheck.value.massageType,
        notes: timeCheck.value.notes,
        amountToman: amountCheck.value,
        // This form does not edit the reminder. It is sent as it is, because
        // leaving it out would reset it to the default (30 minutes).
        reminderMinutes: appointment.reminderMinutes,
      }
      // From History the change is saved together with its reason and the
      // date of the edit; elsewhere it is saved as before.
      const result = requireReason
        ? await updateDetailsFromHistory(appointment.id, details, reasonText)
        : await updateAppointmentDetails(appointment.id, details)

      if (result.ok) {
        onSaved(result.appointment)
        return
      }

      // The data layer refused the reason (the checks above should have found
      // it already, so this is only a safety net).
      if (isEditReasonError(result)) {
        setReasonMessage(getEditReasonErrorMessage(result.error))
        setFocusRequest((count) => count + 1)
        return
      }

      const failure = describeSaveFailure(result)
      if (failure.field === null) {
        setFormMessage(failure.message)
      } else {
        setFieldMessages({ [failure.field]: failure.message })
        setFocusRequest((count) => count + 1)
      }
    } catch (error) {
      console.error('Could not save the appointment changes.', error)
      setFormMessage(SAVE_ERROR_MESSAGE)
    } finally {
      setIsSaving(false)
    }
  }

  // The amount field. While the typed text is a valid amount, its formatted
  // value (with thousands separators) is shown under the field, so a big
  // number is easy to check.
  const amountCheck = checkAmountInput(amountText)
  const amountField = (
    <div className="appt-field">
      <label className="appt-field__label" htmlFor="appointment-amount">
        مبلغ (تومان)
      </label>
      <input
        id="appointment-amount"
        type="text"
        inputMode="numeric"
        dir="ltr"
        className="appt-field__input appt-field__input--ltr"
        autoComplete="off"
        value={amountText}
        onChange={(event) => changeAmount(event.target.value)}
        aria-invalid={fieldMessages.amount ? true : undefined}
        aria-describedby={
          fieldMessages.amount ? 'appointment-amount-error' : 'appointment-amount-hint'
        }
      />
      {fieldMessages.amount ? (
        <p id="appointment-amount-error" className="appt-field__error">
          {fieldMessages.amount}
        </p>
      ) : (
        <p id="appointment-amount-hint" className="appt-field__hint">
          {amountCheck.ok ? formatToman(amountCheck.value) : 'مبلغ به تومان'}
        </p>
      )}
    </div>
  )

  return (
    <form
      ref={formRef}
      className="appointment-edit"
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
    >
      <p className="appointment-edit__hint">
        مشتری این نوبت قابل تغییر نیست. برای مشتری دیگر، این نوبت را لغو کنید و
        نوبت جدید ثبت کنید.
      </p>

      <AppointmentFields
        values={values}
        messages={fieldMessages}
        onChange={changeValues}
        extraDetails={amountField}
      />

      {requireReason && (
        <EditReasonField
          id="appointment-edit-reason"
          value={reasonText}
          onChange={changeReason}
          errorMessage={reasonMessage}
        />
      )}

      {formMessage && (
        <p className="appointment-details__error" role="alert">
          <AlertIcon />
          {formMessage}
        </p>
      )}

      <div className="appointment-edit__actions">
        <button
          type="button"
          className="button button--ghost"
          onClick={onCancel}
          disabled={isSaving}
        >
          انصراف
        </button>
        <button type="submit" className="button button--primary" disabled={isSaving}>
          {isSaving ? 'در حال ذخیره…' : 'ذخیره تغییرات'}
        </button>
      </div>
    </form>
  )
}

export default AppointmentEditForm
