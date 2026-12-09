import { useEffect, useRef } from 'react'
import { MAX_EDIT_REASON_LENGTH } from '../../lib/appointments/historyEditReason'
import { REASON_HINT, REASON_LABEL, REASON_PLACEHOLDER } from './editReasonMessages'
import './EditReason.css'

interface EditReasonFieldProps {
  // Used to connect the label, the hint and the error message to the field.
  id: string
  value: string
  onChange: (value: string) => void
  // The error message of the field, or undefined when there is none.
  errorMessage: string | undefined
  // Each time this number grows, the field takes the keyboard focus. The
  // parent raises it when the field appears and when its text was refused.
  focusRequest?: number
}

// The "reason of the change" text box (Phase 8.11). It is required whenever an
// appointment is changed from the History screen, and it is used by two
// places: the reason panel of the details dialog (status/payment changes) and
// the edit form.
//
// The field only shows and collects the text. Checking it (empty, too short,
// too long) is done by cleanEditReason in the data layer.
function EditReasonField({
  id,
  value,
  onChange,
  errorMessage,
  focusRequest = 0,
}: EditReasonFieldProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Moves the focus to the field when the parent asks for it.
  useEffect(() => {
    if (focusRequest > 0) {
      inputRef.current?.focus()
    }
  }, [focusRequest])

  const hasError = errorMessage !== undefined

  return (
    <div className="appt-field">
      <label className="appt-field__label" htmlFor={id}>
        {REASON_LABEL}
      </label>
      <textarea
        id={id}
        ref={inputRef}
        className="appt-field__input appt-field__textarea"
        rows={2}
        placeholder={REASON_PLACEHOLDER}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        // The data layer refuses a longer reason, so the field does not cut
        // the text silently: it shows a message instead.
        aria-invalid={hasError ? true : undefined}
        aria-describedby={hasError ? `${id}-error` : `${id}-hint`}
        // A hidden limit for very long pastes only (10 x the real limit).
        maxLength={MAX_EDIT_REASON_LENGTH * 10}
      />
      {hasError ? (
        <p id={`${id}-error`} className="appt-field__error">
          {errorMessage}
        </p>
      ) : (
        <p id={`${id}-hint`} className="appt-field__hint">
          {REASON_HINT}
        </p>
      )}
    </div>
  )
}

export default EditReasonField
