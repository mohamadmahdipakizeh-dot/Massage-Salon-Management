import { AlertIcon } from '../../app/icons'
import EditReasonField from './EditReasonField'
import { CANCEL_CHANGE_BUTTON, CONFIRM_CHANGE_BUTTON } from './editReasonMessages'
import './EditReason.css'

interface EditReasonPanelProps {
  // Used to connect the text box to its label and messages.
  id: string
  // What is about to change, e.g. "تغییر وضعیت نوبت به «انجام شد»".
  title: string
  // An extra warning line (used when the change is "cancel the appointment").
  warning?: string
  // Text of the confirm button; defaults to "ثبت تغییر".
  confirmLabel?: string
  reasonText: string
  onReasonChange: (text: string) => void
  reasonMessage: string | undefined
  // Raised by the parent to move the keyboard focus into the text box.
  focusRequest: number
  // True while the change is being saved; it blocks the buttons.
  isSaving: boolean
  onConfirm: () => void
  onCancel: () => void
}

// The panel of the details dialog that asks for the reason of a status or
// payment change before it is saved (Phase 8.11, History only). It shows what
// will change, the reason box, and two buttons. Nothing is saved until the
// user presses the confirm button; the parent checks the reason.
function EditReasonPanel({
  id,
  title,
  warning,
  confirmLabel = CONFIRM_CHANGE_BUTTON,
  reasonText,
  onReasonChange,
  reasonMessage,
  focusRequest,
  isSaving,
  onConfirm,
  onCancel,
}: EditReasonPanelProps) {
  return (
    <div className="edit-reason-panel" role="group" aria-label={title}>
      <p className="edit-reason-panel__title">{title}</p>
      {warning && (
        <p className="edit-reason-panel__warning">
          <AlertIcon />
          {warning}
        </p>
      )}
      <EditReasonField
        id={id}
        value={reasonText}
        onChange={onReasonChange}
        errorMessage={reasonMessage}
        focusRequest={focusRequest}
      />
      <div className="edit-reason-panel__actions">
        <button
          type="button"
          className="button button--primary"
          onClick={onConfirm}
          disabled={isSaving}
        >
          {isSaving ? 'در حال ذخیره…' : confirmLabel}
        </button>
        <button
          type="button"
          className="button button--secondary"
          onClick={onCancel}
          disabled={isSaving}
        >
          {CANCEL_CHANGE_BUTTON}
        </button>
      </div>
    </div>
  )
}

export default EditReasonPanel
