import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { CloseIcon } from '../app/icons'
import './Dialog.css'

interface DialogProps {
  // Heading of the dialog. It is also its accessible name for screen readers.
  title: string
  // Optional icon shown before the title (pass an icon with the class
  // "dialog__title-icon").
  icon?: ReactNode
  // Called when the user closes the dialog (close button or Esc key). The
  // parent must then stop rendering the dialog.
  onClose: () => void
  children: ReactNode
}

// A modal dialog built on the browser's native <dialog> element.
//
// How to use it: render <Dialog> only while it should be visible, for example
//   {isOpen && <Dialog title="..." onClose={() => setIsOpen(false)}>...</Dialog>}
// When it is rendered it opens; when it is not rendered it is gone. A side
// effect (wanted): the form inside starts fresh each time it is opened.
//
// The browser provides the Esc key, focus trapping and making the page behind
// inert. Clicking the dark area does NOT close it, so a half-filled form is
// not lost by an accidental click.
//
// Starting focus: put the attribute data-autofocus on the element that should
// receive focus when the dialog opens (for example the first form field).
// Without it, the browser focuses the first focusable element (the close
// button).
export function Dialog({ title, icon, onClose, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  // The element that had focus before the dialog opened (usually the button
  // that opened it). Focus goes back to it when the dialog closes.
  const returnFocusRef = useRef<Element | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }

    // Remember it only once. (In development React runs effects twice; the
    // second run must not overwrite the real original element.)
    if (returnFocusRef.current === null) {
      returnFocusRef.current = document.activeElement
    }
    // Opens as a modal. Calling showModal() on an already open dialog would
    // throw an error, hence the check.
    if (!dialog.open) {
      dialog.showModal()
      // showModal() focuses the first focusable element. If the content
      // names a better starting point, move focus there.
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }

    return () => {
      const target = returnFocusRef.current
      if (target instanceof HTMLElement) {
        target.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby={titleId}
      onClose={onClose}
    >
      <div className="dialog__panel">
        <header className="dialog__header">
          <h2 id={titleId} className="dialog__title">
            {icon}
            {title}
          </h2>
          <button
            type="button"
            className="dialog__close"
            aria-label="بستن"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </header>
        <div className="dialog__body">{children}</div>
      </div>
    </dialog>
  )
}