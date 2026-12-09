import { useCallback, useEffect, useState } from 'react'
import { loadDashboardData } from '../../lib/appointments/dashboardQueries'
import type { DashboardData } from '../../lib/appointments/dashboardQueries'

// 'loading' = first read in progress, 'ready' = data shown, 'error' = the
// read failed and nothing can be shown.
type LoadStatus = 'loading' | 'ready' | 'error'

// All state and logic of the Dashboard (Phase 8.12): it reads the data once
// when the screen opens and again after an appointment was saved. The page
// component only draws what this hook returns.
export function useDashboardPage() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [data, setData] = useState<DashboardData | null>(null)

  // Reads the data again. It keeps the old data on screen while reading, and
  // shows the error state only if the read fails.
  const reload = useCallback(async () => {
    try {
      setData(await loadDashboardData())
      setStatus('ready')
    } catch (error) {
      console.error('MSM: reading the dashboard data failed.', error)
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

  return { status, data, reload, retry }
}
