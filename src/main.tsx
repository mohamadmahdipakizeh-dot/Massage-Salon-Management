import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import DatabaseGate from './app/DatabaseGate'
import { requestPersistentStorage } from './lib/pwa/persistentStorage'
import UpdateNotice from './features/pwa/UpdateNotice'

// Self-hosted Vazirmatn font (installed via npm, no internet request at runtime).
// Weights: 400 (regular), 500 (medium), 600 (semibold) and 700 (bold).
// 500 and 600 were added in Phase 8.8 for labels and card titles.
// Each file declares @font-face rules; the browser downloads only the
// font subsets (e.g. Arabic/Persian) that the page actually needs.
import '@fontsource/vazirmatn/400.css'
import '@fontsource/vazirmatn/500.css'
import '@fontsource/vazirmatn/600.css'
import '@fontsource/vazirmatn/700.css'

// Global styles: design tokens (colors, font) and base reset.
import './styles/global.css'
// Shared button styles (.button, .button--primary, ...), used by many screens.
import './styles/buttons.css'

// The <div id="root"> element from index.html, where React draws the app.
const rootElement = document.getElementById('root')

// Stop early with a clear message if index.html has no #root element.
// This also lets TypeScript know rootElement is not null below.
if (!rootElement) {
  throw new Error('عنصر root در فایل index.html پیدا نشد.')
}

// Ask the browser not to clear our data automatically when disk space is low
// (Phase 8.14a). It is only a request: the browser may refuse, and it never
// replaces backups. The function never throws, so we ignore the promise.
void requestPersistentStorage()

createRoot(rootElement).render(
  <StrictMode>
    {/* DatabaseGate opens the local database first (it used to be done
        here with openDatabase()). If that fails, the user sees an
        explanation instead of a broken app. */}
    <DatabaseGate>
      <App />
    </DatabaseGate>
    {/* Registers the service worker and shows the "new version" notice.
        It stays outside the gate on purpose, so a new version can still be
        offered even when the database cannot be opened. */}
    <UpdateNotice />
  </StrictMode>,
)
