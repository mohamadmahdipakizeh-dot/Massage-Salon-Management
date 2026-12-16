import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  CUSTOM_DURATION_CHOICE,
  DURATION_PRESETS,
  getFormDuration,
  getReminderFromChoice,
  isLegacyReminderChoice,
  parseStartTime,
  REMINDER_OFF_CHOICE,
} from '../../lib/appointments/appointmentForm'
import type { AppointmentFormValues } from '../../lib/appointments/appointmentForm'
import {
  formatDuration,
  getTimeRangeText,
} from '../../lib/appointments/appointmentDisplay'
import { MAX_NOTES_LENGTH } from '../../lib/appointments/appointmentLogic'
import { SELECTABLE_REMINDER_MINUTES } from '../../lib/appointments/reminderLogic'
import { toPersianDigits } from '../../lib/time/format'
import { shiftJalaliMonth } from '../../lib/time/jalali'
import { getTodayInTehran } from '../../lib/time/today'
import { canShiftMonth, getShownMonthOf } from './calendarMonth'
import type { ShownMonth } from './calendarMonth'
import type {
  FailureField,
  FieldMessages,
} from './appointmentFormMessages'
import JalaliCalendar from './JalaliCalendar'
import { getReminderLabel } from './reminderMessages'
import './AppointmentFields.css'

interface AppointmentFieldsProps {
  // The values typed so far (the customer id is not used here).
  values: AppointmentFormValues
  // Error messages of the fields, by field.
  messages: FieldMessages
  // Called when the user changes a value. `clearedField` is the field whose
  // old error message should disappear (null = none).
  onChange: (
    changes: Partial<AppointmentFormValues>,
    clearedField: Exclude<FailureField, null> | null,
  ) => void
  // Extra fields shown at the end of the "details" group (the edit form uses
  // it for the amount).
  extraDetails?: ReactNode
}

// The date picker does not show dots for days with appointments, so it
// always receives this empty set.
const NO_MARKED_DATES: ReadonlySet<string> = new Set()

// The form fields that both the New Appointment dialog and the edit form of
// the details dialog use: the Jalali date picker, the start time, the
// duration, the calculated end time, the reminder, the massage type and the
// notes.
//
// The component only shows the fields and reports changes; the form that uses
// it owns the values, checks them and saves them.
function AppointmentFields({
  values,
  messages: fieldMessages,
  onChange,
  extraDetails,
}: AppointmentFieldsProps) {
  // The month shown by the date picker. It starts on the month of the date
  // that is chosen when the form opens, and moves with the arrows.
  const [shownMonth, setShownMonth] = useState<ShownMonth>(() =>
    getShownMonthOf(values.date),
  )
  // Today in Tehran, only used to mark today in the date picker.
  const [today] = useState(getTodayInTehran)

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

  return (
    <>
      {/* ----- Date: the same Jalali calendar as the Appointments screen ----- */}
      <div
        className="appointment-fields__group"
        role="group"
        aria-labelledby="appointment-group-date"
      >
        <p id="appointment-group-date" className="appointment-fields__legend">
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
          onSelectDate={(date) => onChange({ date }, null)}
          onChangeMonth={changeMonth}
        />
      </div>

      {/* ----- Time ----- */}
      <div
        className="appointment-fields__group"
        role="group"
        aria-labelledby="appointment-group-time"
      >
        <p id="appointment-group-time" className="appointment-fields__legend">
          زمان
        </p>

        <div className="appointment-fields__row">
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
                onChange({ startTime: event.target.value }, 'startTime')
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
                onChange({ durationChoice: event.target.value }, 'duration')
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
                onChange({ customDuration: event.target.value }, 'duration')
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

        {/* How long before the appointment the reminder is due: 15 minutes,
            60 minutes or no reminder. The old 30-minute value is listed only
            while an old appointment that still has it is selected, so saving
            that appointment does not change its reminder by accident. */}
        <div className="appt-field">
          <label className="appt-field__label" htmlFor="appointment-reminder">
            یادآور
          </label>
          <select
            id="appointment-reminder"
            className="appt-field__input"
            value={values.reminderChoice}
            onChange={(event) =>
              onChange({ reminderChoice: event.target.value }, null)
            }
          >
            {SELECTABLE_REMINDER_MINUTES.map((minutes) => (
              <option key={minutes} value={String(minutes)}>
                {getReminderLabel(minutes)}
              </option>
            ))}
            {isLegacyReminderChoice(values.reminderChoice) && (
              <option value={values.reminderChoice}>
                {getReminderLabel(getReminderFromChoice(values.reminderChoice))}
              </option>
            )}
            <option value={REMINDER_OFF_CHOICE}>{getReminderLabel(null)}</option>
          </select>
        </div>
      </div>

      {/* ----- Optional details ----- */}
      <div
        className="appointment-fields__group"
        role="group"
        aria-labelledby="appointment-group-details"
      >
        <p id="appointment-group-details" className="appointment-fields__legend">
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
              onChange({ massageType: event.target.value }, 'massageType')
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
              onChange({ notes: event.target.value }, 'notes')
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
        {extraDetails}
      </div>
    </>
  )
}

export default AppointmentFields
