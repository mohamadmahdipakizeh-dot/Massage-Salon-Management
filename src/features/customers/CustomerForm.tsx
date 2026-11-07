import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertIcon } from '../../app/icons'
import { cleanCustomerInput } from '../../lib/customers/customersLogic'
import type {
  CustomerInputError,
  DuplicateMatch,
} from '../../lib/customers/customersLogic'
import {
  createCustomer,
  findDuplicateCustomers,
  updateCustomer,
} from '../../lib/customers/customersService'
import type { Customer } from '../../lib/db/types'
import { toPersianDigits } from '../../lib/time/format'
import {
  describeDuplicateMatch,
  getCustomerErrorMessage,
  SAVE_ERROR_MESSAGE,
} from './messages'
import './CustomerForm.css'

interface CustomerFormProps {
  // The customer being edited. Leave it out to create a new customer.
  customer?: Customer
  // Text of the main button, for example "ذخیره مشتری".
  submitLabel: string
  // Called after the customer has really been saved.
  onSaved: (customer: Customer) => void
  // Called when the user gives up ("cancel").
  onCancel: () => void
}

// Error texts shown under each field.
interface FieldErrors {
  name?: string
  phone?: string
}

// Form for creating or editing a customer (name + phone), used inside a
// Dialog. Steps of a save:
//   1. Check the input; show Persian errors under the fields.
//   2. Look for possible duplicates (same phone or same name). If there are
//      any, show them and let the user choose: save anyway, or go back.
//      Nothing is merged or refused automatically.
//   3. Save, then tell the parent through onSaved.
function CustomerForm({
  customer,
  submitLabel,
  onSaved,
  onCancel,
}: CustomerFormProps) {
  const nameId = useId()
  const phoneId = useId()

  const [name, setName] = useState(customer?.name ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  // An error about the whole form (for example "saving failed").
  const [formError, setFormError] = useState<string | null>(null)
  // null = normal form is shown; a list = the duplicate warning is shown.
  const [duplicates, setDuplicates] = useState<DuplicateMatch[] | null>(null)
  // True while a save is running; it blocks a second click.
  const [isSaving, setIsSaving] = useState(false)

  const nameInputRef = useRef<HTMLInputElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)
  const warningRef = useRef<HTMLDivElement>(null)

  // Moves focus when the step changes: to the warning when it appears (so
  // screen readers announce it), and back to the name field when the user
  // returns to the form.
  useEffect(() => {
    if (duplicates !== null) {
      warningRef.current?.focus()
    } else {
      nameInputRef.current?.focus()
    }
  }, [duplicates])

  // Shows the Persian message under the field the error belongs to and puts
  // the cursor there.
  function showInputError(error: CustomerInputError) {
    const message = getCustomerErrorMessage(error)
    if (error === 'name_required') {
      setFieldErrors({ name: message })
      nameInputRef.current?.focus()
    } else {
      setFieldErrors({ phone: message })
      phoneInputRef.current?.focus()
    }
  }

  // Writes the customer (create or update) and reports the result. It never
  // throws: unexpected problems become a message in the form.
  async function persist(): Promise<void> {
    try {
      const input = { name, phone }
      const result = customer
        ? await updateCustomer(customer.id, input)
        : await createCustomer(input)

      if (result.ok) {
        onSaved(result.customer)
        return
      }

      // The save was refused: go back to the form and explain why.
      setDuplicates(null)
      if (result.error === 'not_found') {
        setFormError(getCustomerErrorMessage('not_found'))
      } else {
        showInputError(result.error)
      }
    } catch (error) {
      console.error('Could not save the customer.', error)
      setDuplicates(null)
      setFormError(SAVE_ERROR_MESSAGE)
    }
  }

  // Step 1 and 2: check the input and look for duplicates; save when there
  // is nothing to ask the user.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) {
      return
    }

    setFormError(null)
    setFieldErrors({})

    const cleaned = cleanCustomerInput({ name, phone })
    if (!cleaned.ok) {
      showInputError(cleaned.error)
      return
    }

    setIsSaving(true)
    try {
      const matches = await findDuplicateCustomers(cleaned.value, customer?.id)
      if (matches.length > 0) {
        setDuplicates(matches)
      } else {
        await persist()
      }
    } catch (error) {
      console.error('Could not look for duplicate customers.', error)
      setFormError(SAVE_ERROR_MESSAGE)
    } finally {
      setIsSaving(false)
    }
  }

  // The user looked at the possible duplicates and still wants to save.
  async function handleSaveAnyway() {
    if (isSaving) {
      return
    }
    setIsSaving(true)
    try {
      await persist()
    } finally {
      setIsSaving(false)
    }
  }

  // ----- Duplicate warning -----
  if (duplicates !== null) {
    return (
      <div className="customer-form">
        <div
          ref={warningRef}
          className="duplicate-warning"
          role="alert"
          tabIndex={-1}
        >
          <AlertIcon />
          <div>
            <p className="duplicate-warning__title">
              مشتری مشابهی قبلاً ثبت شده است
            </p>
            <p className="duplicate-warning__text">
              اگر این‌ها همان مشتری هستند، دوباره ثبتش نکنید. اگر شخص دیگری
              است، می‌توانید به‌هر حال ذخیره کنید.
            </p>
          </div>
        </div>

        <ul className="duplicate-list">
          {duplicates.map((match) => (
            <li key={match.customer.id} className="duplicate-list__item">
              <span className="duplicate-list__name">{match.customer.name}</span>
              <span className="duplicate-list__phone" dir="ltr">
                {toPersianDigits(match.customer.phone)}
              </span>
              <span className="duplicate-list__reason">
                {describeDuplicateMatch(match)}
              </span>
            </li>
          ))}
        </ul>

        <div className="customer-form__actions">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setDuplicates(null)}
            disabled={isSaving}
          >
            بازگشت و ویرایش
          </button>
          <button
            type="button"
            className="button button--primary"
            onClick={() => void handleSaveAnyway()}
            disabled={isSaving}
          >
            {isSaving ? 'در حال ذخیره…' : 'ذخیره به‌هر حال'}
          </button>
        </div>
      </div>
    )
  }

  // ----- Normal form -----
  return (
    // noValidate: the browser's own error bubbles are turned off, because the
    // form shows its own Persian messages.
    <form className="customer-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="field__label" htmlFor={nameId}>
          نام و نام خانوادگی
        </label>
        <input
          ref={nameInputRef}
          id={nameId}
          className="field__input"
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setFieldErrors((previous) => ({ ...previous, name: undefined }))
          }}
          aria-invalid={fieldErrors.name !== undefined}
          aria-describedby={fieldErrors.name ? `${nameId}-error` : undefined}
          autoComplete="off"
          data-autofocus
        />
        {fieldErrors.name && (
          <p id={`${nameId}-error`} className="field__error">
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div className="field">
        <label className="field__label" htmlFor={phoneId}>
          شماره تماس
        </label>
        <input
          ref={phoneInputRef}
          id={phoneId}
          className="field__input field__input--phone"
          type="tel"
          inputMode="tel"
          dir="ltr"
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value)
            setFieldErrors((previous) => ({ ...previous, phone: undefined }))
          }}
          placeholder="09123456789"
          aria-invalid={fieldErrors.phone !== undefined}
          aria-describedby={fieldErrors.phone ? `${phoneId}-error` : undefined}
          autoComplete="off"
        />
        {fieldErrors.phone && (
          <p id={`${phoneId}-error`} className="field__error">
            {fieldErrors.phone}
          </p>
        )}
      </div>

      {formError && (
        <p className="customer-form__error" role="alert">
          <AlertIcon />
          {formError}
        </p>
      )}

      <div className="customer-form__actions">
        <button
          type="button"
          className="button button--ghost"
          onClick={onCancel}
          disabled={isSaving}
        >
          انصراف
        </button>
        <button
          type="submit"
          className="button button--primary"
          disabled={isSaving}
        >
          {isSaving ? 'در حال ذخیره…' : submitLabel}
        </button>
      </div>
    </form>
  )
}

export default CustomerForm