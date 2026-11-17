import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertIcon, AppointmentsIcon } from '../../app/icons'
import {
  checkAppointmentForm,
  checkAppointmentTimeFields,
  CUSTOM_DURATION_CHOICE,
  DEFAULT_DURATION_CHOICE,
  DURATION_PRESETS,
  getFormDuration,
  parseStartTime,
} from '../../lib/appointments/appointmentForm'
import type {
  AppointmentFormErrors,
  AppointmentFormValues,
} from '../../lib/appointments/appointmentForm'
import { formatDuration, getTimeRangeText } from '../../lib/appointments/appointmentDisplay'
import { loadSelectableCustomers } from '../../lib/appointments/appointmentCustomers'
import {
  createAppointment,
  createAppointmentWithNewCustomer,
} from '../../lib/appointments/appointmentService'
import { MAX_NOTES_LENGTH } from '../../lib/appointments/appointmentLogic'
import {
  cleanCustomerInput,
  findPossibleDuplicates,
} from '../../lib/customers/customersLogic'
import type { DuplicateMatch } from '../../lib/customers/customersLogic'
import type { Appointment } from '../../lib/db/types'
import { Dialog } from '../../components/Dialog'
import { shiftJalaliMonth } from '../../lib/time/jalali'
import { getTodayInTehran } from '../../lib/time/today'
import { toPersianDigits } from '../../lib/time/format'
import { canShiftMonth, getShownMonthOf } from './calendarMonth'
import type { ShownMonth } from './calendarMonth'
import {
  describeSaveFailure,
  getFormErrorMessage,
  SAVE_ERROR_MESSAGE,
} from './appointmentFormMessages'
import type {
  FailureField,
  SaveFailureMessage,
} from './appointmentFormMessages'
import {
  describeDuplicateMatch,
  getCustomerErrorMessage,
} from '../customers/messages'
import CustomerPicker from './CustomerPicker'
import JalaliCalendar from './JalaliCalendar'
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

// Error messages of the fields, by field. A missing key means "no error".
type FieldMessages = Partial<
  Record<Exclude<FailureField, null>, string>
>

// The date picker needs a set of days with appointments; the dialog does not
// show dots, so it always passes this empty set.
const NO_MARKED_DATES: ReadonlySet<string> = new Set()

// Turns the codes found by the form check into messages per field.
function messagesFromFormErrors(errors: AppointmentFormErrors): FieldMessages {
  const messages: FieldMessages = {}
  if (errors.customer) {
    messages.customer = getFormErrorMessage(errors.customer)
  }
  if (errors.startTime) {
    messages.startTime = getFormErrorMessage(errors.startTime)
  }
  if (errors.duration) {
    messages.duration = getFormErrorMessage(errors.duration)
  }
  return messages
}

// Which customer the appointment is booked for.
type CustomerMode = 'existing' | 'new'

// The dialog that books a new appointment, for an EXISTING customer (picked
// from a list) or for a NEW customer (name and phone typed in the dialog).
//
// The user picks or types the customer, a day in the Jalali calendar, a start time and a
// duration; the end time is calculated and shown, never typed. The massage
// type and notes are optional free text.
//
// The dialog only collects and checks the typed values. The daily limit and
// time conflicts are checked by createAppointment inside its database
// transaction, and a refusal is shown here as a message. With a new customer,
// the customer and the appointment are saved together: if the appointment is
// refused, no customer is created. Before saving, the dialog warns when a
// customer with the same phone or name already exists (the user decides; the
// same rule as the Customers screen). A new appointment is saved as reserved, unpaid, with amount 0 and the default reminder
// (approved decision).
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
  })
  const [customerMode, setCustomerMode] = useState<CustomerMode>('existing')
  // Name and phone typed in the "new customer" tab.
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '' })
  // Customers that look like the new one. null = not checked yet (or the
  // user changed the name/phone since); [] is never stored.
  const [duplicates, setDuplicates] = useState<DuplicateMatch[] | null>(null)
  const duplicateWarningRef = useRef<HTMLDivElement>(null)
  // The month shown by the date picker. It starts on the month of the
  // initial date, and moves when the user clicks the arrows.
  const [shownMonth, setShownMonth] = useState<ShownMonth>(() =>
    getShownMonthOf(initialDate),
  )
  // Today in Tehran, only used to mark today in the date picker.
  const [today] = useState(getTodayInTehran)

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

  function changeMonth(monthsToAdd: number) {
    setShownMonth((current) =>
      canShiftMonth(current, monthsToAdd)
        ? shiftJalaliMonth(current.year, current.month, monthsToAdd)
        : current,
    )
  }

  // The end time is shown while the user types, as soon as both the start
  // time and the duration are valid. It is never stored: it is always
  // start + duration.
  const startMinute = parseStartTime(values.startTime)
  const durationMinutes = getFormDuration(values)
  const endText =
    startMinute !== null && durationMinutes !== null
      ? getTimeRangeText(startMinute, durationMinutes)
      : null

  // Saves for an existing customer.
  async function saveForExistingCustomer() {
    const checked = checkAppointmentForm(values)
    if (!checked.ok) {
      setFieldMessages(messagesFromFormErrors(checked.errors))
      setFocusRequest((count) => count + 1)
      return
    }
    setFieldMessages({})

    // amountToman is 0 and the reminder is the default (30 minutes): the
    // amount and payment are set later, in the appointment details.
    const result = await createAppointment({
      customerId: checked.value.customerId,
      date: checked.value.date,
      startMinute: checked.value.startMinute,
      durationMinutes: checked.value.durationMinutes,
      massageType: checked.value.massageType,
      notes: checked.value.notes,
      amountToman: 0,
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
          className="new-appointment__group"
          role="group"
          aria-labelledby="appointment-group-customer"
        >
          <p id="appointment-group-customer" className="new-appointment__legend">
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

        {/* ----- Date: the same Jalali calendar as the screen ----- */}
        <div
          className="new-appointment__group"
          role="group"
          aria-labelledby="appointment-group-date"
        >
          <p id="appointment-group-date" className="new-appointment__legend">
            تاریخ نوبت
          </p>
          <JalaliCalendar
            year={shownMonth.year}
            month={shownMonth.month}
            selectedDate={values.date}
            today={today}
            datesWithAppointments={NO_MARKED_DATES}
            canGoPrevious={canShiftMonth(shownMonth, -1)}
            canGoNext={canShiftMonth(shownMonth, 1)}
            onSelectDate={(date) => changeValues({ date }, null)}
            onChangeMonth={changeMonth}
          />
        </div>

        {/* ----- Time ----- */}
        <div
          className="new-appointment__group"
          role="group"
          aria-labelledby="appointment-group-time"
        >
          <p id="appointment-group-time" className="new-appointment__legend">
            زمان
          </p>

          <div className="new-appointment__row">
            <div className="appt-field">
              <label className="appt-field__label" htmlFor="appointment-start">
                ساعت شروع
              </label>
              <input
                id="appointment-start"
                type="text"
                // Times are typed left to right, but sit at the right edge
                // like the other fields of this right-to-left form.
                dir="ltr"
                className="appt-field__input appt-field__input--ltr"
                placeholder="14:30"
                autoComplete="off"
                value={values.startTime}
                onChange={(event) =>
                  changeValues({ startTime: event.target.value }, 'startTime')
                }
                aria-invalid={fieldMessages.startTime ? true : undefined}
                aria-describedby={
                  fieldMessages.startTime
                    ? 'appointment-start-error'
                    : 'appointment-start-hint'
                }
              />
              {fieldMessages.startTime ? (
                <p id="appointment-start-error" className="appt-field__error">
                  {fieldMessages.startTime}
                </p>
              ) : (
                <p id="appointment-start-hint" className="appt-field__hint">
                  ساعت ۲۴ ساعته، مثل 14:30
                </p>
              )}
            </div>

            <div className="appt-field">
              <label className="appt-field__label" htmlFor="appointment-duration">
                مدت نوبت
              </label>
              <select
                id="appointment-duration"
                className="appt-field__input"
                value={values.durationChoice}
                onChange={(event) =>
                  changeValues({ durationChoice: event.target.value }, 'duration')
                }
              >
                {DURATION_PRESETS.map((minutes) => (
                  <option key={minutes} value={String(minutes)}>
                    {formatDuration(minutes)}
                  </option>
                ))}
                <option value={CUSTOM_DURATION_CHOICE}>مدت دیگر…</option>
              </select>
            </div>
          </div>

          {values.durationChoice === CUSTOM_DURATION_CHOICE && (
            <div className="appt-field">
              <label className="appt-field__label" htmlFor="appointment-custom-duration">
                مدت به دقیقه
              </label>
              <input
                id="appointment-custom-duration"
                type="text"
                inputMode="numeric"
                dir="ltr"
                className="appt-field__input appt-field__input--ltr"
                placeholder="75"
                autoComplete="off"
                value={values.customDuration}
                onChange={(event) =>
                  changeValues({ customDuration: event.target.value }, 'duration')
                }
                aria-invalid={fieldMessages.duration ? true : undefined}
                aria-describedby={
                  fieldMessages.duration ? 'appointment-duration-error' : undefined
                }
              />
              {fieldMessages.duration && (
                <p id="appointment-duration-error" className="appt-field__error">
                  {fieldMessages.duration}
                </p>
              )}
            </div>
          )}

          {/* The end time cannot be edited: it is start time + duration. */}
          <div className="appt-field">
            <span className="appt-field__label">ساعت پایان</span>
            <p className="appt-readonly" aria-live="polite">
              {endText ? (
                <>
                  <span dir="ltr">{endText.end}</span>
                  {endText.endsNextDay && (
                    <span className="appt-readonly__note">(فردا)</span>
                  )}
                </>
              ) : (
                <span className="appt-readonly__empty">
                  بعد از وارد کردن ساعت و مدت، محاسبه می‌شود
                </span>
              )}
            </p>
          </div>
        </div>

        {/* ----- Optional details ----- */}
        <div
          className="new-appointment__group"
          role="group"
          aria-labelledby="appointment-group-details"
        >
          <p id="appointment-group-details" className="new-appointment__legend">
            جزئیات
          </p>

          <div className="appt-field">
            <label className="appt-field__label" htmlFor="appointment-massage-type">
              نوع ماساژ (اختیاری)
            </label>
            <input
              id="appointment-massage-type"
              type="text"
              className="appt-field__input"
              autoComplete="off"
              value={values.massageType}
              onChange={(event) =>
                changeValues({ massageType: event.target.value }, 'massageType')
              }
              aria-invalid={fieldMessages.massageType ? true : undefined}
              aria-describedby={
                fieldMessages.massageType ? 'appointment-massage-type-error' : undefined
              }
            />
            {fieldMessages.massageType && (
              <p id="appointment-massage-type-error" className="appt-field__error">
                {fieldMessages.massageType}
              </p>
            )}
          </div>

          <div className="appt-field">
            <label className="appt-field__label" htmlFor="appointment-notes">
              توضیحات (اختیاری)
            </label>
            <textarea
              id="appointment-notes"
              className="appt-field__input appt-field__textarea"
              rows={3}
              value={values.notes}
              onChange={(event) =>
                changeValues({ notes: event.target.value }, 'notes')
              }
              aria-invalid={fieldMessages.notes ? true : undefined}
              aria-describedby={
                fieldMessages.notes ? 'appointment-notes-error' : 'appointment-notes-hint'
              }
            />
            {fieldMessages.notes ? (
              <p id="appointment-notes-error" className="appt-field__error">
                {fieldMessages.notes}
              </p>
            ) : (
              <p id="appointment-notes-hint" className="appt-field__hint">
                حداکثر {toPersianDigits(MAX_NOTES_LENGTH)} نویسه
              </p>
            )}
          </div>
        </div>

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
