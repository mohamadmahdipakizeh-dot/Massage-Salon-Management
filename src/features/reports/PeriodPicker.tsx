import type { PeriodKind } from '../../lib/reports/reportPeriods'
import ChevronIcon from './ChevronIcon'
import {
  NEXT_PERIOD_LABEL,
  PERIOD_KIND_GROUP_LABEL,
  PERIOD_KIND_LABELS,
  PERIOD_KIND_ORDER,
  PREVIOUS_PERIOD_LABEL,
} from './reportsMessages'

interface PeriodPickerProps {
  kind: PeriodKind
  // The text between the arrows, e.g. "آذر ۱۴۰۵".
  title: string
  onSelectKind: (kind: PeriodKind) => void
  onPrevious: () => void
  onNext: () => void
}

// The top of the Reports screen: three buttons to choose daily / weekly /
// monthly, and below them the chosen period with arrows to go to the previous
// or next one. In the right-to-left page the "previous" arrow is on the right.
function PeriodPicker({
  kind,
  title,
  onSelectKind,
  onPrevious,
  onNext,
}: PeriodPickerProps) {
  return (
    <div className="reports-picker">
      <div className="reports-kinds" role="group" aria-label={PERIOD_KIND_GROUP_LABEL}>
        {PERIOD_KIND_ORDER.map((option) => (
          <button
            key={option}
            type="button"
            className="reports-kinds__button"
            aria-pressed={option === kind}
            onClick={() => onSelectKind(option)}
          >
            {PERIOD_KIND_LABELS[option]}
          </button>
        ))}
      </div>

      <div className="reports-navigator">
        <button
          type="button"
          className="reports-navigator__arrow"
          aria-label={PREVIOUS_PERIOD_LABEL}
          onClick={onPrevious}
        >
          <ChevronIcon direction="right" />
        </button>
        {/* aria-live lets screen readers announce the new period. */}
        <p className="reports-navigator__title" aria-live="polite">
          {title}
        </p>
        <button
          type="button"
          className="reports-navigator__arrow"
          aria-label={NEXT_PERIOD_LABEL}
          onClick={onNext}
        >
          <ChevronIcon direction="left" />
        </button>
      </div>
    </div>
  )
}

export default PeriodPicker
