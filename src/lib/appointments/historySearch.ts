import { customerMatchesQuery } from '../customers/customersLogic'
import type { DayAppointmentItem } from './appointmentQueries'

// Searching the History list by customer name or phone (Phase 8.11). Pure
// functions: no database, no screen, so they are easy to test.

// How many appointments the list shows at first and adds with each press of
// "show more" (approved: 30).
export const HISTORY_PAGE_SIZE = 30

// Keeps the items whose customer matches the typed text. The order of the
// items (newest first) is not changed.
//
// The customer's name or phone must match, with the same rules as the Customers
// search (Persian/Arabic letter variants and digit styles are ignored). An
// empty text keeps everything. An appointment whose customer record is missing
// cannot match a text.
export function filterHistory(
  items: readonly DayAppointmentItem[],
  text: string,
): DayAppointmentItem[] {
  if (text.trim() === '') {
    return [...items]
  }

  return items.filter(
    (item) =>
      item.customer !== undefined && customerMatchesQuery(item.customer, text),
  )
}
