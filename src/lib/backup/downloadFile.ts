// Saves a piece of text as a file on the user's device (a normal browser
// download). Browser only: it uses the page (document), so it has no unit test.
//
// How it works: the text is wrapped in a Blob (an in-memory file), the browser
// gives that Blob a temporary address, and a hidden link pointing at the
// address is "clicked" from code, which starts the download.
//
// Important limit: the browser does NOT tell the page whether the user really
// saved the file, so callers must say "download started", never "file saved".
export function downloadTextFile(
  fileName: string,
  text: string,
  mimeType: string = 'application/json',
): void {
  const blob = new Blob([text], { type: `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()

  // Release the temporary address a little later (revoking it at once can
  // cancel the download in some browsers).
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
