import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DayAppointmentItem } from '../../lib/appointments/appointmentQueries'
import { loadHistoryItems } from '../../lib/appointments/historyQueries'
import {
  HISTORY_PAGE_SIZE,
  filterHistory,
} from '../../lib/appointments/historySearch'

// 'loading' = first read in progress, 'ready' = data shown, 'error' = the
// read failed and nothing can be shown.
type LoadStatus = 'loading' | 'ready' | 'error'

// All state and logic of the History screen (Phase 8.11): reading the data,
// the search by name/phone, and the "show more" paging. The page component only
// draws what this hook returns.
export function useHistoryPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  // Every past appointment, newest first (the whole list, not only the part
  // that is shown).
  const [items, setItems] = useState<DayAppointmentItem[]>([])
  const [text, setText] = useState('')
  // How many of the matching appointments are shown right now.
  const [visibleCount, setVisibleCount] = useState(HISTORY_PAGE_SIZE)

  // Reads the data again. It keeps the old list on screen while reading, and
  // shows the error state only if the read fails.
  const reload = useCallback(async () => {
    try {
      setItems(await loadHistoryItems())
      setStatus('ready')
    } catch (error) {
      console.error('MSM: reading the history failed.', error)
      setStatus('error')
    }
  }, [])

  // First read, when the screen opens.
  useEffect(() => {
    void reload()
  }, [reload])

  // "Try again" after an error: back to the loading state, then read.
  const retry = useCallback(() => {
    setStatus('loading')
    void reload()
  }, [reload])

  // The appointments that match the typed text (all of them).
  const matching = useMemo(() => filterHistory(items, text), [items, text])

  // Typing starts the list from its first page again.
  function changeText(newText: string) {
    setText(newText)
    setVisibleCount(HISTORY_PAGE_SIZE)
  }

  function clearSearch() {
    changeText('')
  }

  function showMore() {
    setVisibleCount((current) => current + HISTORY_PAGE_SIZE)
  }

  return {
    status,
    // True when the database holds no past appointment at all.
    isEmpty: items.length === 0,
    text,
    isSearching: text.trim() !== '',
    changeText,
    clearSearch,
    matchingCount: matching.length,
    visibleItems: matching.slice(0, visibleCount),
    hasMore: matching.length > visibleCount,
    showMore,
    retry,
    // Reads the list again; the details dialog calls it after a change.
    reload,
  }
}
