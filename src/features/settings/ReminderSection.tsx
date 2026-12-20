import {
  REMINDER_CARD_DESCRIPTION,
  REMINDER_CARD_LIMITS,
  REMINDER_CARD_TITLE,
} from './reminderSettingsMessages'

// The "Appointment reminder" card of the Settings screen (Phase 8.15).
// It only explains how the reminder works and what it can not do; there is
// nothing to set here (the reminder time is chosen per appointment).
function ReminderSection() {
  return (
    <section className="settings-card" aria-labelledby="reminder-title">
      <h2 id="reminder-title" className="settings-card__title">
        {REMINDER_CARD_TITLE}
      </h2>
      <p className="settings-card__text">{REMINDER_CARD_DESCRIPTION}</p>
      <p className="settings-card__warning">{REMINDER_CARD_LIMITS}</p>
    </section>
  )
}

export default ReminderSection
