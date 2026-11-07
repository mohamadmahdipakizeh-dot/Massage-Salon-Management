import { useEffect, useRef, useState } from 'react'
import { AlertIcon, UsersIcon } from '../../app/icons'
import { Dialog } from '../../components/Dialog'
import { softDeleteCustomer } from '../../lib/customers/customersService'
import type { CustomerSummary } from '../../lib/customers/customerSummaries'
import type { Appointment, Customer } from '../../lib/db/types'
import {
  formatJalaliDate,
  formatTime,
  toPersianDigits,
} from '../../lib/time/format'
import CustomerForm from './CustomerForm'
import {
  DELETE_ERROR_MESSAGE,
  getAppointmentCountLabel,
  getCustomerErrorMessage,
  getDeleteBlockedMessage,
} from './messages'
import './CustomerDetail.css'

// The screens this dialog can show:
//   view           - the customer's information (start)
//   edit           - the form for changing name and phone
//   confirm-delete - "are you sure?" before deleting
//   delete-blocked - deleting was refused because of future appointments
type Mode = 'view' | 'edit' | 'confirm-delete' | 'delete-blocked'

// Heading of the dialog for each screen.
const DIALOG_TITLES: Record<Mode, string> = {
  view: 'جزئیات مشتری',
  edit: 'ویرایش مشتری',
  'confirm-delete': 'حذف مشتری',
  'delete-blocked': 'حذف مشتری',
}

interface CustomerDetailsDialogProps {
  customer: Customer
  // Appointment count and last appointment date of this customer.
  summary: CustomerSummary
  // Called when the user closes the dialog (✕ or Esc).
  onClose: () => void
  // Called after the customer's data was changed (edited), so the list
  // behind the dialog can be read again. The dialog stays open.
  onChanged: () => void
  // Called after the customer was deleted. The parent must close the dialog
  // and refresh the list.
  onDeleted: () => void
}

// Jalali date with Persian digits, for example "۱۴۰۵/۰۸/۱۲".
// A damaged date in the database must not crash the dialog, so if it cannot
// be converted the stored text is shown as it is.
function formatAppointmentDate(date: string): string {
  try {
    return toPersianDigits(formatJalaliDate(date))
  } catch {
    return date
  }
}

// The dialog opened by "view details" on a customer card. From here the user
// can read the information, edit it, or delete the customer.
//
// Deleting is a soft delete done by customerService: the customer disappears
// from the lists, but the record and all appointments stay in the database.
// A customer with reserved appointments from today on cannot be deleted; the
// dialog then lists those appointments.
function CustomerDetailsDialog({
  customer: initialCustomer,
  summary,
  onClose,
  onChanged,
  onDeleted,
}: CustomerDetailsDialogProps) {
  // The dialog keeps its own copy, so after an edit it immediately shows the
  // new name and phone without waiting for the list behind it.
  const [customer, setCustomer] = useState(initialCustomer)
  const [mode, setMode] = useState<Mode>('view')
  // The appointments that block deleting (only used in 'delete-blocked').
  const [blockingAppointments, setBlockingAppointments] = useState<
    Appointment[]
  >([])
  const [deleteError, setDeleteError] = useState<string | null>(null)
  // True while the delete runs; it blocks a second click.
  const [isDeleting, setIsDeleting] = useState(false)

  const editButtonRef = useRef<HTMLButtonElement>(null)
  const noticeRef = useRef<HTMLDivElement>(null)
  // The screen shown before the current one. Used to decide where focus goes.
  const previousModeRef = useRef<Mode>('view')

  // Moves focus when the screen changes (the dialog content is replaced, so
  // the element that had focus disappears):
  //   - to the message when the delete screens appear (screen readers read it)
  //   - back to the "edit" button when the user returns to the view
  // The form moves focus to its own name field by itself.
  useEffect(() => {
    const previousMode = previousModeRef.current
    previousModeRef.current = mode

    if (mode === 'confirm-delete' || mode === 'delete-blocked') {
      noticeRef.current?.focus()
    } else if (mode === 'view' && previousMode !== 'view') {
      editButtonRef.current?.focus()
    }
  }, [mode])

  // After the form saved the customer: show the new data and tell the parent.
  function handleSaved(savedCustomer: Customer) {
    setCustomer(savedCustomer)
    setMode('view')
    onChanged()
  }

  function openDeleteConfirmation() {
    setDeleteError(null)
    setMode('confirm-delete')
  }

  // The user confirmed the delete. The service checks for future appointments
  // and deletes inside one transaction, so we only react to its answer.
  async function handleDelete() {
    if (isDeleting) {
      return
    }
    setIsDeleting(true)
    setDeleteError(null)

    try {
      const result = await softDeleteCustomer(customer.id)

      if (result.ok) {
        onDeleted()
        return
      }

      if (result.error === 'has_future_appointments') {
        setBlockingAppointments(result.appointments)
        setMode('delete-blocked')
        return
      }

      // 'not_found': the customer was already deleted (for example in another
      // browser tab). Explain it, and refresh the list behind the dialog.
      setDeleteError(getCustomerErrorMessage('not_found'))
      onChanged()
    } catch (error) {
      console.error('Could not delete the customer.', error)
      setDeleteError(DELETE_ERROR_MESSAGE)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Dialog
      title={DIALOG_TITLES[mode]}
      icon={<UsersIcon className="dialog__title-icon" />}
      onClose={onClose}
    >
      {/* ----- View ----- */}
      {mode === 'view' && (
        <div className="customer-details">
          <dl className="customer-details__list">
            <div className="customer-details__row">
              <dt className="customer-details__label">نام</dt>
              <dd className="customer-details__value">{customer.name}</dd>
            </div>
            <div className="customer-details__row">
              <dt className="customer-details__label">شماره تماس</dt>
              <dd className="customer-details__value">
                <span className="customer-details__phone" dir="ltr">
                  {toPersianDigits(customer.phone)}
                </span>
              </dd>
            </div>
            <div className="customer-details__row">
              <dt className="customer-details__label">نوبت‌ها</dt>
              <dd className="customer-details__value">
                {getAppointmentCountLabel(summary.appointmentCount)}
              </dd>
            </div>
            {/* Hidden when the customer has no past or today appointment. */}
            {summary.lastAppointmentDate !== null && (
              <div className="customer-details__row">
                <dt className="customer-details__label">آخرین نوبت</dt>
                <dd className="customer-details__value">
                  {formatAppointmentDate(summary.lastAppointmentDate)}
                </dd>
              </div>
            )}
          </dl>

          <div className="customer-details__actions">
            <button
              type="button"
              className="button button--ghost customer-details__delete"
              onClick={openDeleteConfirmation}
            >
              حذف مشتری
            </button>
            <button
              ref={editButtonRef}
              type="button"
              className="button button--primary"
              onClick={() => setMode('edit')}
            >
              ویرایش اطلاعات
            </button>
          </div>
        </div>
      )}

      {/* ----- Edit: the same form as "add customer", filled in ----- */}
      {mode === 'edit' && (
        <CustomerForm
          customer={customer}
          submitLabel="ذخیره تغییرات"
          onSaved={handleSaved}
          onCancel={() => setMode('view')}
        />
      )}

      {/* ----- Delete: ask for confirmation ----- */}
      {mode === 'confirm-delete' && (
        <div className="customer-details">
          <div
            ref={noticeRef}
            className="customer-details__notice customer-details__notice--danger"
            role="alert"
            tabIndex={-1}
          >
            <AlertIcon />
            <div>
              <p className="customer-details__notice-title">
                «{customer.name}» حذف شود؟
              </p>
              <p className="customer-details__notice-text">
                این مشتری از فهرست و جست‌وجو حذف می‌شود. اطلاعات نوبت‌های
                گذشته‌ی او پاک نمی‌شود.
              </p>
            </div>
          </div>

          {deleteError && (
            <p className="customer-details__error" role="alert">
              {deleteError}
            </p>
          )}

          <div className="customer-details__actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => setMode('view')}
              disabled={isDeleting}
            >
              انصراف
            </button>
            <button
              type="button"
              className="button button--danger"
              onClick={() => void handleDelete()}
              disabled={isDeleting}
            >
              {isDeleting ? 'در حال حذف…' : 'حذف مشتری'}
            </button>
          </div>
        </div>
      )}

      {/* ----- Delete refused: future reserved appointments exist ----- */}
      {mode === 'delete-blocked' && (
        <div className="customer-details">
          <div
            ref={noticeRef}
            className="customer-details__notice"
            role="alert"
            tabIndex={-1}
          >
            <AlertIcon />
            <div>
              <p className="customer-details__notice-title">حذف انجام نشد</p>
              <p className="customer-details__notice-text">
                {getDeleteBlockedMessage(blockingAppointments.length)}
              </p>
            </div>
          </div>

          <ul className="customer-details__appointments">
            {blockingAppointments.map((appointment) => (
              <li
                key={appointment.id}
                className="customer-details__appointment"
              >
                <span>{formatAppointmentDate(appointment.date)}</span>
                <span className="customer-details__appointment-time">
                  ساعت <span dir="ltr">{formatTime(appointment.startMinute)}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="customer-details__actions">
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setMode('view')}
            >
              بازگشت
            </button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

export default CustomerDetailsDialog