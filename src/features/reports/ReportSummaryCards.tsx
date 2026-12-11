import { formatToman } from '../../lib/appointments/appointmentMoney'
import type { ReportSummary } from '../../lib/reports/reportStats'
import {
  CARD_COMPLETED_HINT,
  CARD_COMPLETED_LABEL,
  CARD_LOST_LABEL,
  CARD_REVENUE_HINT,
  CARD_REVENUE_LABEL,
  CARD_UNPAID_HINT,
  CARD_UNPAID_LABEL,
  formatCount,
  getLostHint,
} from './reportsMessages'

interface ReportSummaryCardsProps {
  summary: ReportSummary
}

interface CardProps {
  label: string
  value: string
  hint: string
}

// One small card: a label, a big value and a hint.
function Card({ label, value, hint }: CardProps) {
  return (
    <div className="reports-card reports-stat">
      <p className="reports-stat__label">{label}</p>
      <p className="reports-stat__value">{value}</p>
      <p className="reports-stat__hint">{hint}</p>
    </div>
  )
}

// The four cards of the chosen period: revenue (completed AND paid), unpaid
// money (kept apart from revenue), completed appointments, and cancelled plus
// no-show appointments.
function ReportSummaryCards({ summary }: ReportSummaryCardsProps) {
  return (
    <div className="reports-stats">
      <Card
        label={CARD_REVENUE_LABEL}
        value={formatToman(summary.revenueToman)}
        hint={CARD_REVENUE_HINT}
      />
      <Card
        label={CARD_UNPAID_LABEL}
        value={formatToman(summary.unpaidToman)}
        hint={CARD_UNPAID_HINT}
      />
      <Card
        label={CARD_COMPLETED_LABEL}
        value={formatCount(summary.completedCount)}
        hint={CARD_COMPLETED_HINT}
      />
      <Card
        label={CARD_LOST_LABEL}
        value={formatCount(summary.cancelledCount + summary.noShowCount)}
        hint={getLostHint(summary.cancelledCount, summary.noShowCount)}
      />
    </div>
  )
}

export default ReportSummaryCards
