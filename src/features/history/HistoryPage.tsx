import { useState } from 'react'
import { AlertIcon, AppointmentsIcon } from '../../app/icons'
import type { DayAppointmentItem } from '../../lib/appointments/appointmentQueries'
import AppointmentDetailsDialog from '../appointment/AppointmentDetailsDialog'
import HistoryCard from './HistoryCard'
import {
  CLEAR_SEARCH_BUTTON,
  EMPTY_TEXT,
  EMPTY_TITLE,
  HISTORY_SUBTITLE,
  LOADING_MESSAGE,
  LOAD_ERROR_MESSAGE,
  NO_RESULTS_TEXT,
  NO_RESULTS_TITLE,
  RETRY_BUTTON,
  SEARCH_LABEL,
  SEARCH_PLACEHOLDER,
  SHOW_MORE_BUTTON,
  getResultCountText,
} from './historyMessages'
import { useHistoryPage } from './useHistoryPage'
import './HistoryPage.css'

// The History screen (Phase 8.11): every PAST appointment, newest first, with
// a search by name/phone. «مشاهده جزئیات» opens the details dialog, where every
// change needs a written reason (requireReason).
// It has no <h1>: the top bar (AppShell) already shows the page title.
//
// The root also has the class "appointments-page". That class defines the
// status colors and the general spacing, so the History screen looks like the
// Appointments screen. The same goes for the message, error and empty-state
// classes below, which come from the Appointments screen.
function HistoryPage() {
  const {
    status,
    isEmpty,
    text,
    isSearching,
    changeText,
    clearSearch,
    matchingCount,
    visibleItems,
    hasMore,
    showMore,
    retry,
    reload,
  } = useHistoryPage()

  // The appointment whose details dialog is open (null = no dialog).
  const [detailsItem, setDetailsItem] = useState<DayAppointmentItem | null>(null)

  return (
    <section className="appointments-page history-page">
      <p className="appointments-page__subtitle">{HISTORY_SUBTITLE}</p>

      {status === 'loading' && (
        <p className="appointments-page__message" role="status">
          {LOADING_MESSAGE}
        </p>
      )}

      {status === 'error' && (
        <div className="appointments-error" role="alert">
          <AlertIcon />
          <p className="appointments-error__text">{LOAD_ERROR_MESSAGE}</p>
          <button type="button" className="button button--secondary" onClick={retry}>
            {RETRY_BUTTON}
          </button>
        </div>
      )}

      {status === 'ready' && (
        <>
          {/* The search box is hidden while there is nothing to search. */}
          {!isEmpty && (
            <div className="history-search">
              <label className="history-search__label" htmlFor="history-search">
                {SEARCH_LABEL}
              </label>
              <input
                id="history-search"
                type="search"
                className="appt-field__input"
                placeholder={SEARCH_PLACEHOLDER}
                autoComplete="off"
                value={text}
                onChange={(event) => changeText(event.target.value)}
              />
            </div>
          )}

          {isEmpty && (
            <div className="appointments-empty">
              <span className="appointments-empty__icon">
                <AppointmentsIcon />
              </span>
              <p className="appointments-empty__title">{EMPTY_TITLE}</p>
              <p className="appointments-empty__text">{EMPTY_TEXT}</p>
            </div>
          )}

          {!isEmpty && matchingCount === 0 && (
            <div className="appointments-empty">
              <span className="appointments-empty__icon">
                <AppointmentsIcon />
              </span>
              <p className="appointments-empty__title">{NO_RESULTS_TITLE}</p>
              <p className="appointments-empty__text">{NO_RESULTS_TEXT}</p>
              <button
                type="button"
                className="button button--secondary"
                onClick={clearSearch}
              >
                {CLEAR_SEARCH_BUTTON}
              </button>
            </div>
          )}

          {matchingCount > 0 && (
            <>
              {/* role="status" lets screen readers announce the new count
                  while the user types. */}
              <p className="history-count" role="status">
                {getResultCountText(matchingCount, isSearching)}
              </p>
              <ul className="appointments-page__list">
                {visibleItems.map((item) => (
                  <HistoryCard
                    key={item.appointment.id}
                    item={item}
                    onViewDetails={() => setDetailsItem(item)}
                  />
                ))}
              </ul>
              {hasMore && (
                <button
                  type="button"
                  className="button button--secondary history-more"
                  onClick={showMore}
                >
                  {SHOW_MORE_BUTTON}
                </button>
              )}
            </>
          )}
        </>
      )}

      {/* The dialog is inside the page root on purpose: the status colors
          (--status-*) come from .appointments-page. requireReason makes every
          change ask for a written reason. After a change, the list is read
          again while the dialog stays open and shows the saved values. */}
      {detailsItem !== null && (
        <AppointmentDetailsDialog
          key={detailsItem.appointment.id}
          item={detailsItem}
          requireReason
          onClose={() => setDetailsItem(null)}
          onChanged={() => void reload()}
        />
      )}
    </section>
  )
}

export default HistoryPage
