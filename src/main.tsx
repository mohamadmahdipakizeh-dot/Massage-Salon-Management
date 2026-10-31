import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { openDatabase } from './lib/db/database'

// Self-hosted Vazirmatn font (installed via npm, no internet request at runtime).
// Only weights 400 (regular) and 700 (bold) are loaded to keep the app light.
// Each file declares @font-face rules; the browser downloads only the
// font subsets (e.g. Arabic/Persian) that the page actually needs.
import '@fontsource/vazirmatn/400.css'
import '@fontsource/vazirmatn/700.css'

// Global styles: design tokens (colors, font) and base reset.
import './styles/global.css'

// The <div id="root"> element from index.html, where React draws the app.
const rootElement = document.getElementById('root')

// Stop early with a clear message if index.html has no #root element.
// This also lets TypeScript know rootElement is not null below.
if (!rootElement) {
  throw new Error('عنصر root در فایل index.html پیدا نشد.')
}

// Open the local database as the app starts.
// We do not wait for it: the screen is drawn right away, and the database
// opens in the background. `void` states that we deliberately ignore the
// returned promise (openDatabase already catches and logs its own errors).
void openDatabase()

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)