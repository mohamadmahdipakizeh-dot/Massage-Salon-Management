import { useCallback, useEffect, useState } from 'react'
import { AlertIcon } from '../../app/icons'
import { loadSelectableCustomers } from '../../lib/appointments/appointmentCustomers'
import { customerMatchesQuery } from '../../lib/customers/customersLogic'
import type { Customer } from '../../lib/db/types'
import { toPersianDigits } from '../../lib/time/format'
import { getResultsCountLabel } from '../customers/messages'
import { CheckCircleIcon } from './appointmentIcons'
import './CustomerPicker.css'

interface CustomerPickerProps {
  // The chosen customer, or null while nothing is chosen.
  selectedId: string | null
  onSelect: (customerId: string) => void
  // Message of a problem with this field (for example "choose a customer").
  // When set, the search box is marked invalid and the message is shown.
  errorMessage?: string
}

// The id of the error text; the search box points to it with
// aria-describedby so screen readers read it together with the field.
const ERROR_ID = 'customer-picker-error'

// Lets the user choose ONE existing customer: a search box and a scrollable
// list below it. It loads the customers by itself when it appears.
//
// The search matches a part of the name or of the phone number (typed with
// any kind of digits), using the same rule as the Customers screen.
function CustomerPicker({
  selectedId,
  onSelect,
  errorMessage,
}: CustomerPickerProps) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [query, setQuery] = useState('')

  const load = useCallback(async () => {
    setStatus('loading')
    try {
      setCustomers(await loadSelectableCustomers())
      setStatus('ready')
    } catch (error) {
      console.error('Could not load the customers.', error)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const isSearching = query.trim() !== ''
  const shownCustomers = customers.filter((customer) =>
    customerMatchesQuery(customer, query),
  )
  const selectedCustomer = customers.find((customer) => customer.id === selectedId)

  return (
    <div className="customer-picker">
      <label className="appt-field__label" htmlFor="customer-picker-search">
        جست‌وجوی مشتری
      </label>
      <input
        id="customer-picker-search"
        type="search"
        className="appt-field__input"
        placeholder="نام یا شماره تماس"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-invalid={errorMessage ? true : undefined}
        aria-describedby={errorMessage ? ERROR_ID : undefined}
        disabled={status !== 'ready'}
      />
      {errorMessage && (
        <p id={ERROR_ID} className="appt-field__error">
          {errorMessage}
        </p>
      )}

      {status === 'loading' && (
        <p className="customer-picker__message" role="status">
          در حال بارگذاری مشتریان…
        </p>
      )}

      {status === 'error' && (
        <div className="customer-picker__error" role="alert">
          <AlertIcon />
          <p>خواندن اطلاعات مشتریان انجام نشد.</p>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void load()}
          >
            تلاش دوباره
          </button>
        </div>
      )}

      {status === 'ready' && customers.length === 0 && (
        <p className="customer-picker__message">
          هنوز مشتری‌ای ثبت نشده است. از تب «مشتری جدید» یک مشتری بسازید.
        </p>
      )}

      {status === 'ready' && customers.length > 0 && (
        <>
          {/* Says who is chosen in words, not only with a color. */}
          <p className="customer-picker__status" aria-live="polite">
            {selectedCustomer
              ? `مشتری انتخاب‌شده: ${selectedCustomer.name}`
              : getResultsCountLabel(
                  shownCustomers.length,
                  customers.length,
                  isSearching,
                )}
          </p>

          {shownCustomers.length === 0 ? (
            <p className="customer-picker__message">
              مشتری‌ای با این مشخصات پیدا نشد.
            </p>
          ) : (
            <ul className="customer-picker__list">
              {shownCustomers.map((customer) => {
                const isSelected = customer.id === selectedId
                return (
                  <li key={customer.id}>
                    <button
                      type="button"
                      className={
                        isSelected
                          ? 'customer-picker__item customer-picker__item--selected'
                          : 'customer-picker__item'
                      }
                      aria-pressed={isSelected}
                      onClick={() => onSelect(customer.id)}
                    >
                      <span className="customer-picker__name">{customer.name}</span>
                      <span className="customer-picker__phone" dir="ltr">
                        {toPersianDigits(customer.phone)}
                      </span>
                      {isSelected && <CheckCircleIcon />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

export default CustomerPicker
