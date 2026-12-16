import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertIcon, AppointmentsIcon } from '../../app/icons'
import { Dialog } from '../../components/Dialog'
import { loadSelectableCustomers } from '../../lib/appointments/appointmentCustomers'
import {
  checkAppointmentForm,
  checkAppointmentTimeFields,
  DEFAULT_DURATION_CHOICE,
  DEFAULT_REMINDER_CHOICE,
} from '../../lib/appointments/appointmentForm'
import type { AppointmentFormValues } from '../../lib/appointments/appointmentForm'
import {
  createAppointment,
  createAppointmentWithNewCustomer,
} from '../../lib/appointments/appointmentService'
import {
  cleanCustomerInput,
  findPossibleDuplicates,
} from '../../lib/customers/customersLogic'
import type { DuplicateMatch } from '../../lib/customers/customersLogic'
import type { Appointment } from '../../lib/db/types'
import { toPersianDigits } from '../../lib/time/format'
import {
  describeDuplicateMatch,
  getCustomerErrorMessage,
} from '../customers/messages'
import {
  describeSaveFailure,
  messagesFromFormErrors,
  SAVE_ERROR_MESSAGE,
} from './appointmentFormMessages'
import type {
  FailureField,
  FieldMessages,
  SaveFailureMessage,
} from './appointmentFormMessages'
import AppointmentFields from './AppointmentFields'
import CustomerPicker from './CustomerPicker'
import './NewAppointmentDialog.css'

interface NewAppointmentDialogProps {
  // The day that is selected on the Appointments screen. The date picker
  // starts on it.
  initialDate: string
  // Called when the user closes the dialog without saving (✕, Esc, cancel).
  onClose: () => void
  // Called after the appointment was saved. The parent closes the dialog and
  // refreshes the screen.
  onSaved: (appointment: Appointment) => void
}

// Which customer the appointment is booked for.
type CustomerMode = 'existing' | 'new'

// The dialog that books a new appointment, for an EXISTING customer (picked
// from a list) or for a NEW customer (name and phone typed in the dialog).
//
// The user picks or types the customer, a day in the Jalali calendar, a start
// time and a duration; the end time is calculated and shown, never typed. The massage
// type and notes are optional free text.
//
// The dialog only collects and checks the typed values. The daily limit and
// time conflicts are checked by createAppointment inside its database
// transaction, and a refusal is shown here as a message. With a new customer,
// the customer and the appointment are saved together: if the appointment is
// refused, no customer is created. Before saving, the dialog warns when a
// customer with the same phone or name already exists (the user decides; the
// same rule as the Customers screen). A new appointment is saved as reserved,
// unpaid, with amount 0 and the reminder chosen in the form (default: 60
// minutes).
function NewAppointmentDialog({
  initialDate,
  onClose,
  onSaved,
}: NewAppointmentDialogProps) {
  const [values, setValues] = useState<AppointmentFormValues>({
    customerId: null,
    date: initialDate,
    startTime: '',
    durationChoice: DEFAULT_DURATION_CHOICE,
    customDuration: '',
    massageType: '',
    notes: '',
    reminderChoice: DEFAULT_REMINDER_CHOICE,
  })
  const [customerMode, setCustomerMode] = useState<CustomerMode>('existing')
  // Name and phone typed in the "new customer" tab.
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '' })
  // Customers that look like the new one. null = not checked yet (or the
  // user changed the name/phone since); [] is never stored.
  const [duplicates, setDuplicates] = useState<DuplicateMatch[] | null>(null)
  const duplicateWarningRef = useRef<HTMLDivElement>(null)
  const [fieldMessages, setFieldMessages] = useState<FieldMessages>({})
  // A message about the whole form (limit reached, time conflict, ...).
  const [formMessage, setFormMessage] = useState<string | null>(null)
  // True while the appointment is being saved; it blocks a second click.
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

  // When the duplicate warning appears, move focus to it so screen readers
  // announce it and keyboard users land on its buttons.
  useEffect(() => {
    if (duplicates !== null) {
      duplicateWarningRef.current?.focus()
    }
  }, [duplicates])

  // Switches between the two tabs. Messages about the customer belong to the
  // tab that is closing, so they are removed.
  function switchCustomerMode(mode: CustomerMode) {
    setCustomerMode(mode)
    setDuplicates(null)
    setFormMessage(null)
    setFieldMessages((current) => {
      const next = { ...current }
      delete next.customer
      delete next.customerName
      delete next.customerPhone
      return next
    })
  }

  // Changes the name or phone of the new customer. A new name/phone must be
  // checked for duplicates again, so an old warning is removed.
  function changeNewCustomer(
    field: 'name' | 'phone',
    value: string,
  ) {
    setNewCustomer((current) => ({ ...current, [field]: value }))
    setDuplicates(null)
    setFormMessage(null)
    setFieldMessages((current) => {
      const next = { ...current }
      delete next[field === 'name' ? 'customerName' : 'customerPhone']
      return next
    })
  }

  // The user decided the warning is about an existing customer: go to the
  // "existing customer" tab with that customer chosen. The other fields of
  // the form stay as they are.
  function chooseDuplicate(customerId: string) {
    switchCustomerMode('existing')
    setValues((current) => ({ ...current, customerId }))
  }

  // Shows the failure returned by a save: a field message (and focus on that
  // field) or a message for the whole form.
  function showFailure(failure: SaveFailureMessage) {
    if (failure.field === null) {
      setFormMessage(failure.message)
    } else {
      setFieldMessages({ [failure.field]: failure.message })
      setFocusRequest((count) => count + 1)
    }
  }

  // Changes some values and removes the messages that are now out of date
  // (the user is fixing the problem), so an old error does not stay on screen.
  function changeValues(
    changes: Partial<AppointmentFormValues>,
    clearedField: Exclude<FailureField, null> | null,
  ) {
    setValues((current) => ({ ...current, ...changes }))
    setFormMessage(null)
    if (clearedField !== null) {
      setFieldMessages((current) => {
        const next = { ...current }
        delete next[clearedField]
        return next
      })
    }
  }

  // Saves for an existing customer.
  async function saveForExistingCustomer() {
    const checked = checkAppointmentForm(values)
    if (!checked.ok) {
      setFieldMessages(messagesFromFormErrors(checked.errors))
      setFocusRequest((count) => count + 1)
      return
    }
    setFieldMessages({})

    // amountToman is 0: the amount and payment are set later, in the
    // appointment details. The reminder is the one chosen in the form.
    const result = await createAppointment({
      customerId: checked.value.customerId,
      date: checked.value.date,
      startMinute: checked.value.startMinute,
      durationMinutes: checked.value.durationMinutes,
      massageType: checked.value.massageType,
      notes: checked.value.notes,
      amountToman: 0,
      reminderMinutes: checked.value.reminderMinutes,
    })

    if (result.ok) {
      onSaved(result.appointment)
      return
    }
    showFailure(describeSaveFailure(result))
  }

  // Saves for a new customer: checks the customer fields and the time
  // fields, asks about duplicates once, then saves both together.
  async function saveForNewCustomer() {
    const customerCheck = cleanCustomerInput(newCustomer)
    const timeCheck = checkAppointmentTimeFields(values)

    // Report the problems of all fields at once.
    if (!customerCheck.ok || !timeCheck.ok) {
      const messages: FieldMessages = timeCheck.ok
        ? {}
        : messagesFromFormErrors(timeCheck.errors)
      if (!customerCheck.ok) {
        const field =
          customerCheck.error === 'name_required'
            ? 'customerName'
            : 'customerPhone'
        messages[field] = getCustomerErrorMessage(customerCheck.error)
      }
      setFieldMessages(messages)
      setFocusRequest((count) => count + 1)
      return
    }
    setFieldMessages({})

    // The duplicate check runs once per name/phone. After the user sees the
    // warning and presses the button again, `duplicates` is not null, so the
    // customer is saved anyway (the user's decision).
    if (duplicates === null) {
      const found = findPossibleDuplicates(
        customerCheck.value,
        await loadSelectableCustomers(),
      )
      if (found.length > 0) {
        setDuplicates(found)
        return
      }
    }

    const result = await createAppointmentWithNewCustomer(customerCheck.value, {
      date: timeCheck.value.date,
      startMinute: timeCheck.value.startMinute,
      durationMinutes: timeCheck.value.durationMinutes,
      massageType: timeCheck.value.massageType,
      notes: timeCheck.value.notes,
      amountToman: 0,
      reminderMinutes: timeCheck.value.reminderMinutes,
    })

    if (result.ok) {
      onSaved(result.appointment)
      return
    }
    showFailure(describeSaveFailure(result))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) {
      return
    }
    setFormMessage(null)
    setIsSaving(true)

    try {
      if (customerMode === 'existing') {
        await saveForExistingCustomer()
      } else {
        await saveForNewCustomer()
      }
    } catch (error) {
      console.error('Could not save the appointment.', error)
      setFormMessage(SAVE_ERROR_MESSAGE)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog
      title="ثبت نوبت جدید"
      icon={<AppointmentsIcon className="dialog__title-icon" />}
      onClose={onClose}
    >
      <form
        ref={formRef}
        className="new-appointment"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        {/* ----- Customer: pick an existing one or type a new one ----- */}
        <div
          className="appointment-fields__group"
          role="group"
          aria-labelledby="appointment-group-customer"
        >
          <p id="appointment-group-customer" className="appointment-fields__legend">
            مشتری
          </p>

          <div className="new-appointment__tabs" role="group" aria-label="نوع مشتری">
            <button
              type="button"
              className="new-appointment__tab"
              aria-pressed={customerMode === 'existing'}
              onClick={() => switchCustomerMode('existing')}
            >
              مشتری موجود
            </button>
            <button
              type="button"
              className="new-appointment__tab"
              aria-pressed={customerMode === 'new'}
              onClick={() => switchCustomerMode('new')}
            >
              مشتری جدید
            </button>
          </div>

          {customerMode === 'existing' ? (
            <CustomerPicker
              selectedId={values.customerId}
              onSelect={(customerId) => changeValues({ customerId }, 'customer')}
              errorMessage={fieldMessages.customer}
            />
          ) : (
            <>
              <div className="appt-field">
                <label className="appt-field__label" htmlFor="new-customer-name">
                  نام و نام خانوادگی
                </label>
                <input
                  id="new-customer-name"
                  type="text"
                  className="appt-field__input"
                  autoComplete="off"
                  value={newCustomer.name}
                  onChange={(event) => changeNewCustomer('name', event.target.value)}
                  aria-invalid={fieldMessages.customerName ? true : undefined}
                  aria-describedby={
                    fieldMessages.customerName ? 'new-customer-name-error' : undefined
                  }
                />
                {fieldMessages.customerName && (
                  <p id="new-customer-name-error" className="appt-field__error">
                    {fieldMessages.customerName}
                  </p>
                )}
              </div>

              <div className="appt-field">
                <label className="appt-field__label" htmlFor="new-customer-phone">
                  شماره تماس
                </label>
                <input
                  id="new-customer-phone"
                  type="tel"
                  dir="ltr"
                  className="appt-field__input appt-field__input--ltr"
                  placeholder="09123456789"
                  autoComplete="off"
                  value={newCustomer.phone}
                  onChange={(event) => changeNewCustomer('phone', event.target.value)}
                  aria-invalid={fieldMessages.customerPhone ? true : undefined}
                  aria-describedby={
                    fieldMessages.customerPhone ? 'new-customer-phone-error' : undefined
                  }
                />
                {fieldMessages.customerPhone && (
                  <p id="new-customer-phone-error" className="appt-field__error">
                    {fieldMessages.customerPhone}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* ----- Date, time and details: the fields shared with the edit form ----- */}
        <AppointmentFields
          values={values}
          messages={fieldMessages}
          onChange={changeValues}
        />

        {/* Possible duplicate of the new customer: the user decides. */}
        {duplicates !== null && (
          <div
            ref={duplicateWarningRef}
            className="appt-duplicate"
            role="alert"
            tabIndex={-1}
          >
            <AlertIcon />
            <div className="appt-duplicate__content">
              <p className="appt-duplicate__title">
                مشتری مشابهی قبلاً ثبت شده است
              </p>
              <p className="appt-duplicate__text">
                اگر همان فرد است، او را انتخاب کنید. اگر فرد دیگری است، نوبت را
                با مشتری جدید ثبت کنید.
              </p>
              <ul className="appt-duplicate__list">
                {duplicates.map((match) => (
                  <li key={match.customer.id} className="appt-duplicate__item">
                    <span className="appt-duplicate__name">{match.customer.name}</span>
                    <span className="appt-duplicate__phone" dir="ltr">
                      {toPersianDigits(match.customer.phone)}
                    </span>
                    <span className="appt-duplicate__reason">
                      {describeDuplicateMatch(match)}
                    </span>
                    <button
                      type="button"
                      className="button button--soft"
                      onClick={() => chooseDuplicate(match.customer.id)}
                      disabled={isSaving}
                    >
                      انتخاب این مشتری
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {formMessage && (
          <p className="new-appointment__error" role="alert">
            <AlertIcon />
            {formMessage}
          </p>
        )}

        <div className="new-appointment__actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            disabled={isSaving}
          >
            انصراف
          </button>
          <button
            type="submit"
            className="button button--primary"
            disabled={isSaving}
          >
            {isSaving
              ? 'در حال ثبت…'
              : duplicates !== null
                ? 'ثبت با مشتری جدید'
                : 'ثبت نوبت'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export default NewAppointmentDialog
