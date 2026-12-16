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
import {
  changeStatusFromHistory,
  setPaymentFromHistory,
} from '../../lib/appointments/historyEdit'
import type { WithReasonError } from '../../lib/appointments/historyEdit'
import {
  cleanEditReason,
  isEditReasonError,
} from '../../lib/appointments/historyEditReason'
import type {
  Appointment,
  AppointmentStatus,
  PaymentStatus,
} from '../../lib/db/types'
import { toPersianDigits } from '../../lib/time/format'
import { formatJalaliLongDate } from '../../lib/time/jalali'
import { getReminderLabel } from './reminderMessages'
import AppointmentEditForm from './AppointmentEditForm'
import EditReasonPanel from './EditReasonPanel'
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
import {
  CONFIRM_CANCELLING_BUTTON,
  formatEditMoment,
  getEditReasonErrorMessage,
  getPaymentChangeTitle,
  getStatusChangeTitle,
  HISTORY_DIALOG_HINT,
  LAST_EDIT_LABEL,
  LAST_EDIT_REASON_LABEL,
} from './editReasonMessages'
import './AppointmentDetailsDialog.css'
import './EditReason.css'

// A status or payment change that waits for its reason (History only).
type PendingChange =
  | { kind: 'status'; status: AppointmentStatus }
  | { kind: 'payment'; paymentStatus: PaymentStatus }

interface AppointmentDetailsDialogProps {
  // The appointment to show, with its customer (as read by the page).
  item: DayAppointmentItem
  // Called when the user closes the dialog.
  onClose: () => void
  // Called after the appointment was changed and saved, so the page can read
  // its data again. The dialog stays open.
  onChanged: () => void
  // True when the dialog is opened from the History screen (Phase 8.11). Every
  // change (status, payment, edit form) then needs a written reason, which is
  // saved with the date of the edit. False (the default) keeps the behaviour
  // of the Appointments screen exactly as it was.
  requireReason?: boolean
}

// The dialog that shows ONE appointment in full, lets the user change its
// status and payment status, and opens an edit form for its other details
// (date, time, duration, reminder, massage type, notes and amount).
//
// Status and payment are changed with one tap and saved at once. Only
// "cancel" asks for a confirmation first. A change can be refused by the
// appointment rules (an appointment that comes back from cancelled/no-show
// needs time again): the reason is shown as a message and nothing changes.
//
// From History (`requireReason`), nothing is saved at once: tapping a status or
// payment button opens a panel that asks for the reason first, and the edit form
// has a reason field. The last edit (date and reason) is shown in the details.
//
// The dialog keeps its own copy of the appointment, updated after every
// successful save, so it always shows the saved values.
function AppointmentDetailsDialog({
  item,
  onClose,
  onChanged,
  requireReason = false,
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

  // History only: the change waiting for its reason, the typed reason, its
  // error message, and a counter that moves the focus into the reason box.
  const [pending, setPending] = useState<PendingChange | null>(null)
  const [reasonText, setReasonText] = useState('')
  const [reasonMessage, setReasonMessage] = useState<string | undefined>(undefined)
  const [reasonFocusRequest, setReasonFocusRequest] = useState(0)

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

  // Runs one change (status or payment) and shows its result. The History
  // versions of the changes can also be refused because of the reason.
  async function applyChange(
    change: () => Promise<WithReasonError<SaveAppointmentResult>>,
  ) {
    if (isSaving) {
      return
    }
    setIsSaving(true)
    setErrorMessage(null)

    try {
      const result = await change()
      if (result.ok) {
        setAppointment(result.appointment)
        setPending(null)
        onChanged()
      } else if (isEditReasonError(result)) {
        // The reason was refused: keep the panel open and show why.
        setReasonMessage(getEditReasonErrorMessage(result.error))
        setReasonFocusRequest((count) => count + 1)
      } else {
        setPending(null)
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

    // From History, every change first asks for its reason.
    if (requireReason) {
      askForReason({ kind: 'status', status })
      return
    }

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
    if (requireReason) {
      setErrorMessage(null)
      askForReason({ kind: 'payment', paymentStatus })
      return
    }
    setIsConfirmingCancel(false)
    void applyChange(() => setPaymentStatus(appointment.id, paymentStatus))
  }

  // History only: opens the reason panel for a change, with an empty reason.
  function askForReason(change: PendingChange) {
    setIsConfirmingCancel(false)
    setPending(change)
    setReasonText('')
    setReasonMessage(undefined)
    setReasonFocusRequest((count) => count + 1)
  }

  function handleReasonChange(text: string) {
    setReasonText(text)
    setReasonMessage(undefined)
  }

  // History only: checks the reason and, if it is good, saves the change with
  // it. The data layer checks the reason again, so it can never be skipped.
  function handleConfirmPending() {
    if (pending === null) {
      return
    }
    const reason = cleanEditReason(reasonText)
    if (!reason.ok) {
      setReasonMessage(getEditReasonErrorMessage(reason.error))
      setReasonFocusRequest((count) => count + 1)
      return
    }
    const change = pending
    void applyChange(() =>
      change.kind === 'status'
        ? changeStatusFromHistory(appointment.id, change.status, reasonText)
        : setPaymentFromHistory(appointment.id, change.paymentStatus, reasonText),
    )
  }

  // Leaves the view and opens the edit form. The status/payment messages
  // belong to the view, so they are removed.
  function handleEditStart() {
    setIsConfirmingCancel(false)
    setPending(null)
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
          requireReason={requireReason}
        />
      ) : (
      <div className="appointment-details">
        {requireReason && <p className="edit-reason__hint">{HISTORY_DIALOG_HINT}</p>}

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
          <div className="appointment-details__row">
            <dt className="appointment-details__label">یادآور</dt>
            <dd className="appointment-details__value">
              {getReminderLabel(appointment.reminderMinutes)}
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
          {/* Shown when the appointment was changed from History. */}
          {appointment.lastHistoryEdit && (
            <>
              <div className="appointment-details__row">
                <dt className="appointment-details__label">{LAST_EDIT_LABEL}</dt>
                <dd className="appointment-details__value">
                  {formatEditMoment(appointment.lastHistoryEdit.at)}
                </dd>
              </div>
              <div className="appointment-details__row">
                <dt className="appointment-details__label">{LAST_EDIT_REASON_LABEL}</dt>
                <dd className="appointment-details__value appointment-details__notes">
                  {appointment.lastHistoryEdit.reason}
                </dd>
              </div>
            </>
          )}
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

        {/* ----- Reason for a status change (History only) ----- */}
        {pending !== null && pending.kind === 'status' && (
          <EditReasonPanel
            id="appointment-status-reason"
            title={getStatusChangeTitle(pending.status)}
            warning={pending.status === 'cancelled' ? CANCEL_CONFIRM_TEXT : undefined}
            confirmLabel={
              pending.status === 'cancelled' ? CONFIRM_CANCELLING_BUTTON : undefined
            }
            reasonText={reasonText}
            onReasonChange={handleReasonChange}
            reasonMessage={reasonMessage}
            focusRequest={reasonFocusRequest}
            isSaving={isSaving}
            onConfirm={handleConfirmPending}
            onCancel={() => setPending(null)}
          />
        )}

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

        {/* ----- Reason for a payment change (History only) ----- */}
        {pending !== null && pending.kind === 'payment' && (
          <EditReasonPanel
            id="appointment-payment-reason"
            title={getPaymentChangeTitle(pending.paymentStatus)}
            reasonText={reasonText}
            onReasonChange={handleReasonChange}
            reasonMessage={reasonMessage}
            focusRequest={reasonFocusRequest}
            isSaving={isSaving}
            onConfirm={handleConfirmPending}
            onCancel={() => setPending(null)}
          />
        )}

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
