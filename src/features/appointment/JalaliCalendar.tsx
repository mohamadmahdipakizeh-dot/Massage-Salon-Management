import {
  buildJalaliMonthGrid,
  formatJalaliLongDate,
  formatJalaliMonthTitle,
  JALALI_WEEKDAY_LABELS,
} from '../../lib/time/jalali'
import { toPersianDigits } from '../../lib/time/format'
import { getSelectedDayLabel } from './appointmentMessages'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoIcon,
} from './appointmentIcons'
import './JalaliCalendar.css'

interface JalaliCalendarProps {
  // The Jalali month to show.
  year: number
  month: number
  // The selected day and today, as stored dates ("YYYY-MM-DD").
  selectedDate: string
  today: string
  // Days of this month that get a small dot (they have appointments).
  datesWithAppointments: ReadonlySet<string>
  // False at the edge of the supported years: the arrow is disabled.
  canGoPrevious: boolean
  canGoNext: boolean
  onSelectDate: (date: string) => void
  // -1 = previous month, 1 = next month.
  onChangeMonth: (monthsToAdd: number) => void
}

// The monthly Jalali calendar of the Appointments screen. It only shows the
// month it is given and reports clicks; the screen decides what to do with
// them. Month math lives in lib/time/jalali.ts.
function JalaliCalendar({
  year,
  month,
  selectedDate,
  today,
  datesWithAppointments,
  canGoPrevious,
  canGoNext,
  onSelectDate,
  onChangeMonth,
}: JalaliCalendarProps) {
  const weeks = buildJalaliMonthGrid(year, month)

  return (
    <section className="calendar" aria-label="تقویم نوبت‌ها">
      <header className="calendar__header">
        {/* In right-to-left text "previous" is on the right, so its arrow
            points right; "next" is on the left. */}
        <button
          type="button"
          className="calendar__nav"
          aria-label="ماه قبل"
          onClick={() => onChangeMonth(-1)}
          disabled={!canGoPrevious}
        >
          <ChevronRightIcon />
        </button>
        {/* aria-live: screen readers announce the new month. */}
        <h3 className="calendar__title" aria-live="polite">
          {formatJalaliMonthTitle(year, month)}
        </h3>
        <button
          type="button"
          className="calendar__nav"
          aria-label="ماه بعد"
          onClick={() => onChangeMonth(1)}
          disabled={!canGoNext}
        >
          <ChevronLeftIcon />
        </button>
      </header>

      <table className="calendar__grid">
        <thead>
          <tr>
            {JALALI_WEEKDAY_LABELS.map((label) => (
              <th key={label} scope="col" className="calendar__weekday">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((cell, columnIndex) => {
                // Empty cell before the 1st or after the last day.
                if (cell === null) {
                  return <td key={columnIndex} className="calendar__cell" />
                }

                const isSelected = cell.date === selectedDate
                const isToday = cell.date === today
                const hasAppointments = datesWithAppointments.has(cell.date)

                const classNames = ['calendar__day']
                if (isSelected) classNames.push('calendar__day--selected')
                if (isToday) classNames.push('calendar__day--today')

                return (
                  <td key={columnIndex} className="calendar__cell">
                    <button
                      type="button"
                      className={classNames.join(' ')}
                      onClick={() => onSelectDate(cell.date)}
                      aria-pressed={isSelected}
                      aria-current={isToday ? 'date' : undefined}
                      // The full date is the accessible name, so screen
                      // readers do not read only a bare number.
                      aria-label={
                        formatJalaliLongDate(cell.date) +
                        (hasAppointments ? '، دارای نوبت' : '')
                      }
                    >
                      {toPersianDigits(cell.day)}
                      {hasAppointments && (
                        <span className="calendar__dot" aria-hidden="true" />
                      )}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {/* A text line that says which day is selected (not only a color). */}
      <p className="calendar__selected">
        <InfoIcon />
        {getSelectedDayLabel(
          formatJalaliLongDate(selectedDate),
          selectedDate === today,
        )}
      </p>
    </section>
  )
}

export default JalaliCalendar
