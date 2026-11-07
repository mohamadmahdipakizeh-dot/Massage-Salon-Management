import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { customerMatchesQuery } from '../../lib/customers/customersLogic'
import { loadCustomerOverview } from '../../lib/customers/customersOverview'
import type { CustomerOverview } from '../../lib/customers/customersOverview'
import type { CustomerSummary } from '../../lib/customers/customerSummaries'
import type { Customer, EntityId } from '../../lib/db/types'

// Loading state of the page: the first read is running, the data is ready,
// or reading the local database failed.
export type CustomersLoadStatus = 'loading' | 'ready' | 'error'

export interface UseCustomersResult {
  status: CustomersLoadStatus
  // Active customers that match the current search text, sorted by name.
  customers: Customer[]
  // Number of ALL active customers (not affected by the search text).
  totalCount: number
  // Appointment count and last appointment date per customer id.
  summaries: ReadonlyMap<EntityId, CustomerSummary>
  // Reserved appointments dated today or later (stat card).
  upcomingReservedCount: number
  // The text typed in the search field.
  query: string
  setQuery: (query: string) => void
  // Reads everything again. Call it (and wait for it) after adding, editing or
  // deleting a customer.
  reload: () => Promise<void>
}

const EMPTY_OVERVIEW: CustomerOverview = {
  customers: [],
  summaries: new Map(),
  upcomingReservedCount: 0,
}

// Loads the data of the Customers page and handles searching.
//
// The list is read from the database once (and again on reload()); searching
// only filters the list that is already in memory, so typing in the search
// field never touches the database.
export function useCustomers(): UseCustomersResult {
  const [status, setStatus] = useState<CustomersLoadStatus>('loading')
  const [overview, setOverview] = useState<CustomerOverview>(EMPTY_OVERVIEW)
  const [query, setQuery] = useState('')

  // Number of the most recent read. If a newer read starts while an older one
  // is still running, the older result is thrown away, so a slow old answer
  // can never overwrite a newer one.
  const latestRequest = useRef(0)

  const reload = useCallback(async () => {
    latestRequest.current += 1
    const thisRequest = latestRequest.current

    try {
      const result = await loadCustomerOverview()
      if (thisRequest !== latestRequest.current) {
        return
      }
      setOverview(result)
      setStatus('ready')
    } catch (error) {
      if (thisRequest !== latestRequest.current) {
        return
      }
      console.error('Could not load customers.', error)
      setStatus('error')
    }
  }, [])

  // First read when the page opens.
  useEffect(() => {
    void reload()
  }, [reload])

  // Filter in memory. The list is already sorted by name.
  const customers = useMemo(
    () =>
      overview.customers.filter((customer) =>
        customerMatchesQuery(customer, query),
      ),
    [overview.customers, query],
  )

  return {
    status,
    customers,
    totalCount: overview.customers.length,
    summaries: overview.summaries,
    upcomingReservedCount: overview.upcomingReservedCount,
    query,
    setQuery,
    reload,
  }
}