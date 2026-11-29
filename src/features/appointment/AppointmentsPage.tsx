import { useState } from 'react'
import type { ReactNode } from 'react'
import { AlertIcon, AppointmentsIcon, PlusIcon } from '../../app/icons'
import type { Appointment } from '../../lib/db/types'
import type { DayAppointmentItem } from '../../lib/appointments/appointmentQueries'
import { summarizeDay } from '../../lib/appointments/appointmentSummaries'
import { formatJalaliLongDate } from '../../lib/time/jalali'
import { toPersianDigits } from '../../lib/time/format'
import AppointmentCard from './AppointmentCard'
import AppointmentDetailsDialog from './AppointmentDetailsDialog'
import {
  getDayCountLabel,
  getDayHeading,
  LOAD_ERROR_MESSAGE,
} from './appointmentMessages'
import {
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
} from './appointmentIcons'
import JalaliCalendar from './JalaliCalendar'
import NewAppointmentDialog from './NewAppointmentDialog'
import { useAppointmentsPage } from './useAppointmentsPage'
import './AppointmentsPage.css'

interface SummaryCardProps {
  label: string
  value: number
  // Which color treatment the card gets (see the CSS).
  tone: 'today' | 'reserved' | 'completed' | 'cancelled'
  icon: ReactNode
}

// One of the four summary cards at the top of the page.
function SummaryCard({ label, value, tone, icon }: SummaryCardProps) {
  return (
    <div className={`summary-card summary-card--${tone}`}>
      <p className="summary-card__label">
        <span className="summary-card__icon">{icon}</span>
        {label}
      </p>
      <p className="summary-card__value">{toPersianDigits(value)}</p>
    </div>
  )
}

// The Appointments screen (Phase 8.9).
// It has no <h1>: the top bar (AppShell) already shows the page title.
//
// It shows the summary cards, the Jalali calendar and the list of the
// selected day, and opens the New Appointment dialog from its two buttons.
function AppointmentsPage() {
  const {
    status,
    overview,
    today,
    selectedDate,
    selectDate,
    goToDate,
    shownMonth,
    changeMonth,
    canGoPrevious,
    canGoNext,
    reload,
    retry,
  } = useAppointmentsPage()

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  // The appointment whose details dialog is open (null = closed).
  const [detailsItem, setDetailsItem] = useState<DayAppointmentItem | null>(null)

  // After a new appointment was saved: close the dialog, show the day of the
  // new appointment (the user sees it in the list) and read the data again.
  // `reload` is needed because, when the saved day is the one already shown,
  // nothing else would trigger a new read.
  function handleSaved(appointment: Appointment) {
    setIsDialogOpen(false)
    goToDate(appointment.date)
    void reload()
  }

  return (
    <section className="appointments-page">
      <div className="appointments-page__header">
        <p className="appointments-page__subtitle">
          مدیریت و برنامه‌ریزی نوبت‌های سالن
        </p>
        <button
          type="button"
          className="button button--primary"
          onClick={() => setIsDialogOpen(true)}
        >
          <PlusIcon />
          ثبت نوبت جدید
        </button>
      </div>

      {/* The first read of the data. */}
      {status === 'loading' && overview === null && (
        <p className="appointments-page__message" role="status">
          در حال بارگذاری…
        </p>
      )}

      {status === 'error' && (
        <div className="appointments-error" role="alert">
          <AlertIcon />
          <p className="appointments-error__text">{LOAD_ERROR_MESSAGE}</p>
          <button
            type="button"
            className="button button--secondary"
            onClick={retry}
          >
            تلاش دوباره
          </button>
        </div>
      )}

      {overview !== null && status !== 'error' && (
        <>
          {/* The numbers are always about today, whatever day is selected
              in the calendar. */}
          <section aria-labelledby="summary-heading">
            <h2 id="summary-heading" className="appointments-page__section-title">
              خلاصه‌ی امروز
            </h2>
            <div className="appointments-page__summary">
              <SummaryCard
                label="نوبت‌های امروز"
                value={overview.todaySummary.total}
                tone="today"
                icon={<AppointmentsIcon />}
              />
              <SummaryCard
                label="نوبت‌های رزروشده"
                value={overview.todaySummary.reserved}
                tone="reserved"
                icon={<ClockIcon />}
              />
              <SummaryCard
                label="نوبت‌های انجام‌شده"
                value={overview.todaySummary.completed}
                tone="completed"
                icon={<CheckCircleIcon />}
              />
              <SummaryCard
                label="نوبت‌های لغوشده"
                value={overview.todaySummary.cancelled}
                tone="cancelled"
                icon={<XCircleIcon />}
              />
            </div>
          </section>

          <div className="appointments-page__columns">
            <div className="appointments-page__calendar">
              <JalaliCalendar
                year={shownMonth.year}
                month={shownMonth.month}
                selectedDate={selectedDate}
                today={today}
                datesWithAppointments={overview.datesWithAppointments}
                canGoPrevious={canGoPrevious}
                canGoNext={canGoNext}
                onSelectDate={selectDate}
                onChangeMonth={changeMonth}
              />
            </div>

            <section
              className="appointments-page__day"
              aria-labelledby="day-heading"
            >
              <div className="appointments-page__day-header">
                <h2 id="day-heading" className="appointments-page__day-title">
                  {getDayHeading(formatJalaliLongDate(selectedDate))}
                </h2>
                {/* Only reserved and completed count toward the limit. */}
                <p className="appointments-page__day-count">
                  {getDayCountLabel(
                    summarizeDay(overview.dayItems.map((item) => item.appointment))
                      .total,
                  )}
                </p>
              </div>

              {overview.dayItems.length > 0 ? (
                <ul className="appointments-page__list">
                  {overview.dayItems.map((item) => (
                    <AppointmentCard
                      key={item.appointment.id}
                      appointment={item.appointment}
                      customer={item.customer}
                      onViewDetails={() => setDetailsItem(item)}
                    />
                  ))}
                </ul>
              ) : (
                <div className="appointments-empty">
                  <span className="appointments-empty__icon">
                    <AppointmentsIcon />
                  </span>
                  <p className="appointments-empty__title">
                    برای این روز نوبتی ثبت نشده است
                  </p>
                  <p className="appointments-empty__text">
                    با ثبت نوبت جدید، برنامه‌ی این روز را بسازید.
                  </p>
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => setIsDialogOpen(true)}
                  >
                    <PlusIcon />
                    ثبت نوبت جدید
                  </button>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Rendered only while open, so the form always starts empty on the
          day that is selected right now. */}
      {isDialogOpen && (
        <NewAppointmentDialog
          initialDate={selectedDate}
          onClose={() => setIsDialogOpen(false)}
          onSaved={handleSaved}
        />
      )}

      {/* Rendered only while open. After each change, the page reads its
          data again (so the list, calendar dots and summary cards update)
          while the dialog stays open and shows the saved values. */}
      {detailsItem !== null && (
        <AppointmentDetailsDialog
          key={detailsItem.appointment.id}
          item={detailsItem}
          onClose={() => setDetailsItem(null)}
          onChanged={() => void reload()}
        />
      )}
    </section>
  )
}

export default AppointmentsPage
