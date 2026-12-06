import BackupSection from './BackupSection'
import RestoreSection from './RestoreSection'
import { SETTINGS_SUBTITLE } from './settingsMessages'
import './SettingsPage.css'

// The Settings screen (Phase 8.10).
// It has no <h1>: the top bar (AppShell) already shows the page title.
//
// Two cards: "Backup" (download a backup file) and "Restore" (replace the
// current data with a backup file).
function SettingsPage() {
  return (
    <div className="settings-page">
      <p className="settings-page__subtitle">{SETTINGS_SUBTITLE}</p>
      <BackupSection />
      <RestoreSection />
    </div>
  )
}

export default SettingsPage
