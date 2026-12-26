import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import {
  getErrorText,
  getFolderPermission,
  isFolderPickerSupported,
  loadBackupFolder,
  pickBackupFolder,
  runFolderWriteTest,
} from './folderAccess'
import type { DirectoryHandleLike } from './folderAccess'

// A folder that lives in memory. `options` makes it misbehave on purpose.
function makeFakeDirectory(
  options: {
    failCreateWritable?: boolean
    appendInsteadOfReplace?: boolean
    ignoreRemove?: boolean
  } = {},
): DirectoryHandleLike & { files: Map<string, string> } {
  const files = new Map<string, string>()

  return {
    name: 'FakeFolder',
    files,
    async getFileHandle(name, handleOptions) {
      if (!files.has(name)) {
        if (handleOptions?.create !== true) {
          throw new DOMException('not found', 'NotFoundError')
        }
        files.set(name, '')
      }
      return {
        async getFile() {
          return { text: async () => files.get(name) ?? '' }
        },
        async createWritable() {
          if (options.failCreateWritable) {
            throw new DOMException('no permission', 'NotAllowedError')
          }
          let buffer = ''
          return {
            async write(data: string) {
              buffer += data
            },
            async close() {
              files.set(
                name,
                options.appendInsteadOfReplace ? (files.get(name) ?? '') + buffer : buffer,
              )
            },
          }
        },
      }
    },
    async removeEntry(name) {
      if (!options.ignoreRemove) files.delete(name)
    },
  }
}

describe('runFolderWriteTest', () => {
  it('passes every step in a healthy folder and leaves no files behind', async () => {
    const directory = makeFakeDirectory()
    const steps = await runFolderWriteTest(directory, new Date('2026-12-23T10:00:00Z'))

    expect(steps.map((step) => step.id)).toEqual([
      'write',
      'read',
      'overwrite',
      'second_file',
      'remove',
    ])
    expect(steps.every((step) => step.ok)).toBe(true)
    expect(directory.files.size).toBe(0)
  })

  it('stops at the first failed step and reports the error name', async () => {
    const steps = await runFolderWriteTest(
      makeFakeDirectory({ failCreateWritable: true }),
    )
    expect(steps).toHaveLength(1)
    expect(steps[0]?.id).toBe('write')
    expect(steps[0]?.ok).toBe(false)
    expect(steps[0]?.detail).toContain('NotAllowedError')
  })

  it('notices a write that appends instead of replacing', async () => {
    const steps = await runFolderWriteTest(
      makeFakeDirectory({ appendInsteadOfReplace: true }),
    )
    const overwrite = steps.find((step) => step.id === 'overwrite')
    expect(overwrite?.ok).toBe(false)
  })

  it('notices that removing a file does not work', async () => {
    const steps = await runFolderWriteTest(makeFakeDirectory({ ignoreRemove: true }))
    const remove = steps.find((step) => step.id === 'remove')
    expect(remove?.ok).toBe(false)
  })
})

describe('folder support and permission', () => {
  it('reports that the picker is missing where the browser has none', async () => {
    // The tests run without a browser window.
    expect(isFolderPickerSupported()).toBe(false)
    expect(await pickBackupFolder()).toEqual({ ok: false, reason: 'unsupported' })
  })

  it('has no stored folder at first', async () => {
    expect(await loadBackupFolder()).toBeNull()
  })

  it('says "unsupported" when the handle cannot tell its permission', async () => {
    expect(await getFolderPermission(makeFakeDirectory())).toBe('unsupported')
  })

  it('returns the permission the handle reports', async () => {
    const directory: DirectoryHandleLike = {
      ...makeFakeDirectory(),
      queryPermission: async () => 'granted',
    }
    expect(await getFolderPermission(directory)).toBe('granted')
  })
})

describe('getErrorText', () => {
  it('joins the name and the message of an error', () => {
    expect(getErrorText(new DOMException('no permission', 'NotAllowedError'))).toBe(
      'NotAllowedError: no permission',
    )
  })

  it('turns other values into text', () => {
    expect(getErrorText('plain text')).toBe('plain text')
  })
})
