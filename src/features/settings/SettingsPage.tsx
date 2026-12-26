import BackupSection from './BackupSection'
import FolderProbeSection from './FolderProbeSection'
import ReminderSection from './ReminderSection'
import RestoreSection from './RestoreSection'
import StorageSection from './StorageSection'
import { SETTINGS_SUBTITLE } from './settingsMessages'
import './SettingsPage.css'

// The Settings screen (Phase 8.10).
// It has no <h1>: the top bar (AppShell) already shows the page title.
//
// Four cards: "Backup" (download a backup file), "Restore" (replace the
// current data with a backup file), "Persistent storage" (Phase 8.14a:
// whether the browser may clear the data automatically) and "Appointment
// reminder" (Phase 8.15: an explanation of how the reminder works).
// A fifth, TEMPORARY card tests writing backup files into a folder (Phase 8.16);
// it is removed when the real automatic backup is built.
function SettingsPage() {
  return (
    <div className="settings-page">
      <p className="settings-page__subtitle">{SETTINGS_SUBTITLE}</p>
      <BackupSection />
      <RestoreSection />
      <StorageSection />
      <ReminderSection />
      <FolderProbeSection />
    </div>
  )
}

export default SettingsPage
