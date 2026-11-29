import { useEffect, useRef, useState } from 'react'
import { AlertIcon, AppointmentsIcon } from '../../app/icons'
import { Dialog } from '../../components/Dialog'
import {
  formatDuration,
  getTimeRangeText,
} from '../../lib/appointments/appointmentDisplay'
import { formatToman } from '../../lib/appointments/appointmentMoney'
import type { DayAppointmentItem } from '../../lib/appointments/appointmentQueries'
import {
  changeAppointmentStatus,
  setPaymentStatus,
} from '../../lib/appointments/appointmentService'
import type { SaveAppointmentResult } from '../../lib/appointments/appointmentService'
import type {
  Appointment,
  AppointmentStatus,
  PaymentStatus,
} from '../../lib/db/types'
import { toPersianDigits } from '../../lib/time/format'
import { formatJalaliLongDate } from '../../lib/time/jalali'
import AppointmentEditForm from './AppointmentEditForm'
import { CheckCircleIcon } from './appointmentIcons'
import {
  CANCEL_CONFIRM_TEXT,
  CANCEL_CONFIRM_TITLE,
  CHANGE_ERROR_MESSAGE,
  describeChangeFailure,
  PAYMENT_ORDER,
  STATUS_ORDER,
} from './appointmentDetailsMessages'
import {
  PAYMENT_LABELS,
  STATUS_LABELS,
  UNKNOWN_CUSTOMER_NAME,
} from './appointmentMessages'
import './AppointmentDetailsDialog.css'

interface AppointmentDetailsDialogProps {
  // The appointment to show, with its customer (as read by the page).
  item: DayAppointmentItem
  // Called when the user closes the dialog.
  onClose: () => void
  // Called after the appointment was changed and saved, so the page can read
  // its data again. The dialog stays open.
  onChanged: () => void
}

// The dialog that shows ONE appointment in full, lets the user change its
// status and payment status, and opens an edit form for its other details
// (date, time, duration, massage type, notes and amount).
//
// Status and payment are changed with one tap and saved at once. Only
// "cancel" asks for a confirmation first. A change can be refused by the
// appointment rules (an appointment that comes back from cancelled/no-show
// needs time again): the reason is shown as a message and nothing changes.
//
// The dialog keeps its own copy of the appointment, updated after every
// successful save, so it always shows the saved values.
function AppointmentDetailsDialog({
  item,
  onClose,
  onChanged,
}: AppointmentDetailsDialogProps) {
  const [appointment, setAppointment] = useState(item.appointment)
  const customer = item.customer
  // 'view' shows the details; 'edit' shows the edit form instead.
  const [mode, setMode] = useState<'view' | 'edit'>('view')

  // True while a change is being saved; it blocks further taps.
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  // True while the "cancel this appointment?" question is shown.
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false)
  const confirmRef = useRef<HTMLDivElement>(null)

  // Move focus to the question when it appears, so screen readers read it
  // and keyboard users land on its buttons.
  useEffect(() => {
    if (isConfirmingCancel) {
      confirmRef.current?.focus()
    }
  }, [isConfirmingCancel])

  const time = getTimeRangeText(
    appointment.startMinute,
    appointment.durationMinutes,
  )

  // Runs one change (status or payment) and shows its result.
  async function applyChange(change: () => Promise<SaveAppointmentResult>) {
    if (isSaving) {
      return
    }
    setIsSaving(true)
    setErrorMessage(null)

    try {
      const result = await change()
      if (result.ok) {
        setAppointment(result.appointment)
        onChanged()
      } else {
        setErrorMessage(describeChangeFailure(result))
      }
    } catch (error) {
      console.error('Could not change the appointment.', error)
      setErrorMessage(CHANGE_ERROR_MESSAGE)
    } finally {
      setIsSaving(false)
    }
  }

  function handleStatusTap(status: AppointmentStatus) {
    if (status === appointment.status) {
      return
    }
    setErrorMessage(null)

    // Cancelling needs a confirmation; every other status is saved at once.
    if (status === 'cancelled') {
      setIsConfirmingCancel(true)
      return
    }
    setIsConfirmingCancel(false)
    void applyChange(() => changeAppointmentStatus(appointment.id, status))
  }

  function handleConfirmCancel() {
    setIsConfirmingCancel(false)
    void applyChange(() => changeAppointmentStatus(appointment.id, 'cancelled'))
  }

  function handlePaymentTap(paymentStatus: PaymentStatus) {
    if (paymentStatus === appointment.paymentStatus) {
      return
    }
    setIsConfirmingCancel(false)
    void applyChange(() => setPaymentStatus(appointment.id, paymentStatus))
  }

  // Leaves the view and opens the edit form. The status/payment messages
  // belong to the view, so they are removed.
  function handleEditStart() {
    setIsConfirmingCancel(false)
    setErrorMessage(null)
    setMode('edit')
  }

  // The edit form saved the changes: show them in the view again and tell
  // the page to read its data again.
  function handleEditSaved(updated: Appointment) {
    setAppointment(updated)
    setMode('view')
    onChanged()
  }

  return (
    <Dialog
      title={mode === 'edit' ? 'ویرایش نوبت' : 'جزئیات نوبت'}
      icon={<AppointmentsIcon className="dialog__title-icon" />}
      onClose={onClose}
    >
      {mode === 'edit' ? (
        <AppointmentEditForm
          appointment={appointment}
          onCancel={() => setMode('view')}
          onSaved={handleEditSaved}
        />
      ) : (
      <div className="appointment-details">
        {/* ----- Read-only information ----- */}
        <dl className="appointment-details__list">
          <div className="appointment-details__row">
            <dt className="appointment-details__label">مشتری</dt>
            <dd className="appointment-details__value">
              {customer ? customer.name : UNKNOWN_CUSTOMER_NAME}
            </dd>
          </div>
          {customer && (
            <div className="appointment-details__row">
              <dt className="appointment-details__label">شماره تماس</dt>
              <dd className="appointment-details__value">
                <span dir="ltr" className="appointment-details__ltr">
                  {toPersianDigits(customer.phone)}
                </span>
              </dd>
            </div>
          )}
          <div className="appointment-details__row">
            <dt className="appointment-details__label">تاریخ</dt>
            <dd className="appointment-details__value">
              {formatJalaliLongDate(appointment.date)}
            </dd>
          </div>
          <div className="appointment-details__row">
            <dt className="appointment-details__label">ساعت</dt>
            <dd className="appointment-details__value">
              <span dir="ltr" className="appointment-details__ltr">
                {time.start} - {time.end}
              </span>
              {time.endsNextDay && (
                <span className="appointment-details__note">(پایان: فردا)</span>
              )}
            </dd>
          </div>
          <div className="appointment-details__row">
            <dt className="appointment-details__label">مدت</dt>
            <dd className="appointment-details__value">
              {formatDuration(appointment.durationMinutes)}
            </dd>
          </div>
          {/* Only shown when the user filled them in. */}
          {appointment.massageType && (
            <div className="appointment-details__row">
              <dt className="appointment-details__label">نوع ماساژ</dt>
              <dd className="appointment-details__value">
                {appointment.massageType}
              </dd>
            </div>
          )}
          {appointment.notes && (
            <div className="appointment-details__row">
              <dt className="appointment-details__label">توضیحات</dt>
              <dd className="appointment-details__value appointment-details__notes">
                {appointment.notes}
              </dd>
            </div>
          )}
          <div className="appointment-details__row">
            <dt className="appointment-details__label">مبلغ</dt>
            <dd className="appointment-details__value">
              {formatToman(appointment.amountToman)}
            </dd>
          </div>
        </dl>

        {/* ----- Status ----- */}
        <div
          className="appointment-details__group"
          role="group"
          aria-labelledby="appointment-status-label"
        >
          <p id="appointment-status-label" className="appointment-details__group-title">
            وضعیت نوبت
          </p>
          <div className="appointment-details__choices appointment-details__choices--four">
            {STATUS_ORDER.map((status) => {
              const isSelected = status === appointment.status
              return (
                <button
                  key={status}
                  type="button"
                  className={`appointment-choice appointment-choice--${status}`}
                  aria-pressed={isSelected}
                  disabled={isSaving}
                  onClick={() => handleStatusTap(status)}
                >
                  {isSelected && <CheckCircleIcon />}
                  {STATUS_LABELS[status]}
                </button>
              )
            })}
          </div>
        </div>

        {/* ----- Cancel confirmation ----- */}
        {isConfirmingCancel && (
          <div
            ref={confirmRef}
            className="appointment-details__confirm"
            role="alert"
            tabIndex={-1}
          >
            <AlertIcon />
            <div>
              <p className="appointment-details__confirm-title">
                {CANCEL_CONFIRM_TITLE}
              </p>
              <p className="appointment-details__confirm-text">
                {CANCEL_CONFIRM_TEXT}
              </p>
              <div className="appointment-details__confirm-actions">
                <button
                  type="button"
                  className="button button--danger"
                  onClick={handleConfirmCancel}
                  disabled={isSaving}
                >
                  بله، لغو شود
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setIsConfirmingCancel(false)}
                  disabled={isSaving}
                >
                  نه، برگرد
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ----- Payment ----- */}
        <div
          className="appointment-details__group"
          role="group"
          aria-labelledby="appointment-payment-label"
        >
          <p id="appointment-payment-label" className="appointment-details__group-title">
            وضعیت پرداخت
          </p>
          <div className="appointment-details__choices">
            {PAYMENT_ORDER.map((paymentStatus) => {
              const isSelected = paymentStatus === appointment.paymentStatus
              return (
                <button
                  key={paymentStatus}
                  type="button"
                  className={`appointment-choice appointment-choice--${paymentStatus}`}
                  aria-pressed={isSelected}
                  disabled={isSaving}
                  onClick={() => handlePaymentTap(paymentStatus)}
                >
                  {isSelected && <CheckCircleIcon />}
                  {PAYMENT_LABELS[paymentStatus]}
                </button>
              )
            })}
          </div>
        </div>

        {errorMessage && (
          <p className="appointment-details__error" role="alert">
            <AlertIcon />
            {errorMessage}
          </p>
        )}

        <div className="appointment-details__actions">
          <button
            type="button"
            className="button button--primary"
            onClick={handleEditStart}
            disabled={isSaving}
          >
            ویرایش نوبت
          </button>
          <button type="button" className="button button--secondary" onClick={onClose}>
            بستن
          </button>
        </div>
      </div>
      )}
    </Dialog>
  )
}

export default AppointmentDetailsDialog
