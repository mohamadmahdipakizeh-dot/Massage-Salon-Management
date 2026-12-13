import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { openDatabase } from '../lib/db/database'
import {
  DATABASE_ERROR_HINTS,
  DATABASE_ERROR_INTRO,
  DATABASE_ERROR_RETRY_LABEL,
  DATABASE_ERROR_TITLE,
  DATABASE_ERROR_WARNING,
} from './databaseMessages'
import './DatabaseGate.css'

// The three states of the check:
//  - checking: the database is being opened (normally a few milliseconds)
//  - ready:    it opened, so the app can be drawn
//  - failed:   it could not be opened, so an explanation is drawn instead
type DatabaseStatus = 'checking' | 'ready' | 'failed'

interface DatabaseGateProps {
  // The whole app. It is drawn only after the database opened successfully.
  children: ReactNode
}

// A "gate" in front of the app: it opens the local database first and lets
// the app through only if that worked. Without it, every screen would start
// reading a database that is not available and show confusing errors.
export default function DatabaseGate({ children }: DatabaseGateProps) {
  const [status, setStatus] = useState<DatabaseStatus>('checking')

  // Open the database once when the app starts.
  useEffect(() => {
    // Set to true if the component is removed before the answer arrives,
    // so we never update the state of a component that no longer exists.
    let cancelled = false

    void openDatabase().then((opened) => {
      if (!cancelled) setStatus(opened ? 'ready' : 'failed')
    })

    return () => {
      cancelled = true
    }
  }, [])

  // Called by the retry button: show "checking" again and repeat the attempt.
  function handleRetry() {
    setStatus('checking')
    void openDatabase().then((opened) => {
      setStatus(opened ? 'ready' : 'failed')
    })
  }

  // Draw nothing while checking; it takes a moment and a flash of text
  // would be more distracting than a blank page.
  if (status === 'checking') return null

  if (status === 'ready') return <>{children}</>

  // status === 'failed'
  return (
    <main className="database-error" role="alert">
      <h1 className="database-error__title">{DATABASE_ERROR_TITLE}</h1>
      <p className="database-error__text">{DATABASE_ERROR_INTRO}</p>

      <ul className="database-error__hints">
        {DATABASE_ERROR_HINTS.map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ul>

      <p className="database-error__warning">{DATABASE_ERROR_WARNING}</p>

      <button
        type="button"
        className="button button--primary"
        onClick={handleRetry}
      >
        {DATABASE_ERROR_RETRY_LABEL}
      </button>
    </main>
  )
}
