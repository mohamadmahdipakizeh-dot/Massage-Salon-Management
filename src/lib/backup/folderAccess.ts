import Dexie from 'dexie'
import type { Table } from 'dexie'

// Access to a folder chosen by the user, outside the browser's own storage
// (Phase 8.16, feasibility test).
//
// It uses the browser's "File System Access" feature: the user picks a folder
// once, the app may then write files into it. Files written there survive
// "clear site data" and even removing the app, which is why this is the way to
// get a REAL backup. Limits: Chrome/Edge only (Firefox and Safari do not have
// it), and the app can write only while it is running.
//
// The TypeScript library does not describe these features completely, so the
// small interfaces below describe only what this app uses.

// ===== Minimal types =====

// A stream that a file is written through.
export interface WritableFileLike {
  write(data: string): Promise<void>
  close(): Promise<void>
}

export interface FileHandleLike {
  getFile(): Promise<{ text(): Promise<string> }>
  // Replaces the whole content of the file when it is closed.
  createWritable(): Promise<WritableFileLike>
}

export interface DirectoryHandleLike {
  // The name of the folder (not its full path; the browser hides that).
  name: string
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike>
  removeEntry(name: string): Promise<void>
  // Optional on purpose: a browser that lacks them is reported as
  // "unsupported" instead of crashing.
  queryPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionState>
  requestPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionState>
}

interface PickerWindow {
  showDirectoryPicker?: (options?: {
    id?: string
    mode?: 'read' | 'readwrite'
    startIn?: string
  }) => Promise<DirectoryHandleLike>
}

// ===== Helpers =====

// "NotAllowedError: ..." (the name of an error tells the cause best).
export function getErrorText(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`
  }
  return String(error)
}

// True when this browser can show the folder picker.
export function isFolderPickerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as PickerWindow).showDirectoryPicker === 'function'
  )
}

// ===== Picking a folder =====

export type PickFolderResult =
  | { ok: true; handle: DirectoryHandleLike }
  | { ok: false; reason: 'unsupported' | 'cancelled' | 'failed'; detail?: string }

// Shows the browser's folder picker. It must be called directly from a tap or
// click (the browser refuses it otherwise), so call it first in the handler.
export async function pickBackupFolder(): Promise<PickFolderResult> {
  if (!isFolderPickerSupported()) {
    return { ok: false, reason: 'unsupported' }
  }

  try {
    const picker = (window as unknown as PickerWindow).showDirectoryPicker
    // The id makes the browser remember the last location of THIS picker.
    const handle = await picker?.({ id: 'msm-backup', mode: 'readwrite' })
    if (handle === undefined) return { ok: false, reason: 'unsupported' }
    return { ok: true, handle }
  } catch (error) {
    // Closing the picker without choosing is not an error.
    if (error instanceof Error && error.name === 'AbortError') {
      return { ok: false, reason: 'cancelled' }
    }
    return { ok: false, reason: 'failed', detail: getErrorText(error) }
  }
}

// ===== Reading and writing files in the folder =====

// Creates the file (or replaces it) with the given text.
export async function writeTextFile(
  directory: DirectoryHandleLike,
  fileName: string,
  text: string,
): Promise<void> {
  const fileHandle = await directory.getFileHandle(fileName, { create: true })
  const writable = await fileHandle.createWritable()
  await writable.write(text)
  // The content becomes final only when the stream is closed.
  await writable.close()
}

export async function readTextFile(
  directory: DirectoryHandleLike,
  fileName: string,
): Promise<string> {
  const fileHandle = await directory.getFileHandle(fileName)
  const file = await fileHandle.getFile()
  return file.text()
}

export async function removeFile(
  directory: DirectoryHandleLike,
  fileName: string,
): Promise<void> {
  await directory.removeEntry(fileName)
}

// ===== The feasibility test =====

export type FolderTestStepId =
  | 'write'
  | 'read'
  | 'overwrite'
  | 'second_file'
  | 'remove'

export interface FolderTestStep {
  id: FolderTestStepId
  ok: boolean
  // The error text when the step failed.
  detail: string | null
}

const TEST_FILE_A = 'msm-test-a.json'
const TEST_FILE_B = 'msm-test-b.json'

// Tries everything a real automatic backup needs, in a folder the user picked:
// create a file, read it back, replace it with SHORTER text (so a write that
// only appends or does not cut the old content is noticed), create a second
// file and delete both (old backups must be deletable). The test files hold
// no customer data. It stops at the first failed step and then tries to clean
// up the test files.
export async function runFolderWriteTest(
  directory: DirectoryHandleLike,
  now: Date = new Date(),
): Promise<FolderTestStep[]> {
  const steps: FolderTestStep[] = []
  const firstText = JSON.stringify({ test: 'MSM folder test', at: now.toISOString() })
  const secondText = '{"test":2}'

  // Runs one step and records the result. Returns false when it failed.
  async function runStep(
    id: FolderTestStepId,
    action: () => Promise<void>,
  ): Promise<boolean> {
    try {
      await action()
      steps.push({ id, ok: true, detail: null })
      return true
    } catch (error) {
      steps.push({ id, ok: false, detail: getErrorText(error) })
      return false
    }
  }

  const completed =
    (await runStep('write', () => writeTextFile(directory, TEST_FILE_A, firstText))) &&
    (await runStep('read', async () => {
      const text = await readTextFile(directory, TEST_FILE_A)
      if (text !== firstText) throw new Error('The text read back is different.')
    })) &&
    (await runStep('overwrite', async () => {
      await writeTextFile(directory, TEST_FILE_A, secondText)
      const text = await readTextFile(directory, TEST_FILE_A)
      if (text !== secondText) {
        throw new Error('The file was not replaced correctly.')
      }
    })) &&
    (await runStep('second_file', () => writeTextFile(directory, TEST_FILE_B, secondText))) &&
    (await runStep('remove', async () => {
      await removeFile(directory, TEST_FILE_A)
      await removeFile(directory, TEST_FILE_B)
      // The file must really be gone.
      let stillThere = true
      try {
        await directory.getFileHandle(TEST_FILE_A)
      } catch {
        stillThere = false
      }
      if (stillThere) throw new Error('The file still exists after removing it.')
    }))

  if (!completed) {
    // Best-effort cleanup; failures here are not important.
    for (const name of [TEST_FILE_A, TEST_FILE_B]) {
      try {
        await removeFile(directory, name)
      } catch {
        // Nothing to clean up, or no permission: ignore.
      }
    }
  }

  return steps
}

// ===== Remembering the folder between app starts =====

// What happens when the app is closed and opened again is the key question
// of the test, so the folder handle is stored (it can be stored in IndexedDB).
// A separate small database is used, so the main database is not touched.
interface StoredFolder {
  key: string
  handle: DirectoryHandleLike
}

class FolderDatabase extends Dexie {
  declare handles: Table<StoredFolder, string>

  constructor() {
    super('msm-folder')
    this.version(1).stores({ handles: 'key' })
  }
}

const folderDb = new FolderDatabase()
const FOLDER_KEY = 'backup-folder'

// Stores the chosen folder. Returns false when it could not be stored.
export async function saveBackupFolder(handle: DirectoryHandleLike): Promise<boolean> {
  try {
    await folderDb.handles.put({ key: FOLDER_KEY, handle })
    return true
  } catch (error) {
    console.error('MSM: could not store the backup folder.', error)
    return false
  }
}

// The stored folder, or null when there is none or it could not be read.
export async function loadBackupFolder(): Promise<DirectoryHandleLike | null> {
  try {
    const stored = await folderDb.handles.get(FOLDER_KEY)
    return stored?.handle ?? null
  } catch (error) {
    console.error('MSM: could not read the stored backup folder.', error)
    return null
  }
}

export async function forgetBackupFolder(): Promise<void> {
  try {
    await folderDb.handles.delete(FOLDER_KEY)
  } catch (error) {
    console.error('MSM: could not forget the backup folder.', error)
  }
}

// ===== Permission =====

// 'granted' = the app may write now; 'prompt' = the browser must ask again;
// 'denied' = refused; 'unsupported' = this browser cannot tell.
export type FolderPermission = PermissionState | 'unsupported'

export async function getFolderPermission(
  handle: DirectoryHandleLike,
): Promise<FolderPermission> {
  if (typeof handle.queryPermission !== 'function') return 'unsupported'
  try {
    return await handle.queryPermission({ mode: 'readwrite' })
  } catch {
    return 'unsupported'
  }
}

// Asks the user for write permission. Like the picker, it must be called
// directly from a tap or click.
export async function requestFolderPermission(
  handle: DirectoryHandleLike,
): Promise<FolderPermission> {
  if (typeof handle.requestPermission !== 'function') return 'unsupported'
  try {
    return await handle.requestPermission({ mode: 'readwrite' })
  } catch {
    return 'unsupported'
  }
}
