import { Link } from 'react-router-dom'
import { APPOINTMENTS_PATH } from '../dashboard/dashboardLinks'
import type { ReminderBannerItem } from './useReminderWatcher'
import {
  REMINDER_BANNER_CLOSE,
  REMINDER_BANNER_CLOSE_LABEL,
  REMINDER_BANNER_LABEL,
  REMINDER_BANNER_LINK,
} from './reminderTexts'
import './ReminderBanner.css'

interface ReminderBannerProps {
  items: ReminderBannerItem[]
  // Called with the key of the reminder the user closed.
  onDismiss: (key: string) => void
}

// The strip of due reminders at the top of the page (Phase 8.15). It stays
// below the top bar while the page scrolls. It draws nothing when no reminder
// is due.
function ReminderBanner({ items, onDismiss }: ReminderBannerProps) {
  if (items.length === 0) return null

  return (
    <section className="reminder-banner" aria-label={REMINDER_BANNER_LABEL}>
      {items.map((item) => (
        <div key={item.key} className="reminder-banner__item">
          <p className="reminder-banner__text">{item.text}</p>
          <div className="reminder-banner__actions">
            <Link to={APPOINTMENTS_PATH} className="reminder-banner__link">
              {REMINDER_BANNER_LINK}
            </Link>
            <button
              type="button"
              className="button button--soft reminder-banner__close"
              aria-label={REMINDER_BANNER_CLOSE_LABEL}
              onClick={() => onDismiss(item.key)}
            >
              {REMINDER_BANNER_CLOSE}
            </button>
          </div>
        </div>
      ))}
    </section>
  )
}

export default ReminderBanner
