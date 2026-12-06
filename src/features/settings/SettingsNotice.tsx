// A result message shown inside a Settings card (success or error).
export interface Notice {
  kind: 'success' | 'error'
  text: string
  // Name of a downloaded file (only for a success after a download).
  fileName?: string
}

interface SettingsNoticeProps {
  notice: Notice
}

// Shared by the Backup and Restore cards, so both show results the same way.
function SettingsNotice({ notice }: SettingsNoticeProps) {
  return (
    // role="status" / "alert" make screen readers announce the result.
    <div
      className={`settings-notice settings-notice--${notice.kind}`}
      role={notice.kind === 'error' ? 'alert' : 'status'}
    >
      <p>{notice.text}</p>
      {notice.fileName !== undefined && (
        // The file name is English: dir="ltr" keeps its characters in order.
        <p className="settings-notice__file">
          <bdi dir="ltr">{notice.fileName}</bdi>
        </p>
      )}
    </div>
  )
}

export default SettingsNotice
