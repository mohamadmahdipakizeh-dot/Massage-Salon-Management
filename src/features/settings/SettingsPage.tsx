import BackupSection from './BackupSection'
import RestoreSection from './RestoreSection'
import StorageSection from './StorageSection'
import { SETTINGS_SUBTITLE } from './settingsMessages'
import './SettingsPage.css'

// The Settings screen (Phase 8.10).
// It has no <h1>: the top bar (AppShell) already shows the page title.
//
// Three cards: "Backup" (download a backup file), "Restore" (replace the
// current data with a backup file) and "Persistent storage" (Phase 8.14a:
// whether the browser may clear the data automatically).
function SettingsPage() {
  return (
    <div className="settings-page">
      <p className="settings-page__subtitle">{SETTINGS_SUBTITLE}</p>
      <BackupSection />
      <RestoreSection />
      <StorageSection />
    </div>
  )
}

export default SettingsPage
