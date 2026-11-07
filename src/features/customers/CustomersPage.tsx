import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  AlertIcon,
  AppointmentsIcon,
  PlusIcon,
  SearchIcon,
  UserPlusIcon,
  UsersIcon,
} from '../../app/icons'
import { Dialog } from '../../components/Dialog'
import { EMPTY_CUSTOMER_SUMMARY } from '../../lib/customers/customerSummaries'
import type { Customer } from '../../lib/db/types'
import { toPersianDigits } from '../../lib/time/format'
import CustomerCard from './CustomerCard'
import CustomerDetailsDialog from './CustomersDetailDialog'
import CustomerForm from './CustomerForm'
import { getResultsCountLabel, LOAD_ERROR_MESSAGE } from './messages'
import { useCustomers } from './useCustomers'
import './CustomersPage.css'

interface StatCardProps {
  label: string
  value: number
  unit: string
  icon: ReactNode
}

// One number card at the top of the page (for example "total customers").
function StatCard({ label, value, unit, icon }: StatCardProps) {
  return (
    <div className="stat-card">
      <div>
        <p className="stat-card__label">{label}</p>
        <p className="stat-card__value">
          <span className="stat-card__number">{toPersianDigits(value)}</span>
          <span className="stat-card__unit">{unit}</span>
        </p>
      </div>
      <span className="stat-card__icon">{icon}</span>
    </div>
  )
}

// The Customers screen (Phase 8.8).
// It has no <h1>: the top bar (AppShell) already shows the page title.
//
// Two dialogs open from here: "add customer", and the details dialog of one
// customer (view, edit, delete).
function CustomersPage() {
  const {
    status,
    customers,
    totalCount,
    summaries,
    upcomingReservedCount,
    query,
    setQuery,
    reload,
  } = useCustomers()

  // Whether the "add customer" dialog is open.
  const [isAddOpen, setIsAddOpen] = useState(false)
  // The customer whose details dialog is open (null = no dialog).
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  )

  // True while the search field has real text (spaces alone do not count).
  const isSearching = query.trim() !== ''

  function openAddDialog() {
    setIsAddOpen(true)
  }

  // After a customer is saved: close the dialog, clear the search (otherwise
  // a new customer that does not match the typed text would be invisible),
  // and read the list again.
  function handleCustomerAdded() {
    setIsAddOpen(false)
    setQuery('')
    void reload()
  }

  // A customer was edited inside the details dialog (it stays open): only the
  // list behind it needs to be refreshed.
  function handleCustomerChanged() {
    void reload()
  }

  // A customer was deleted: close the details dialog and refresh the list.
  function handleCustomerDeleted() {
    setSelectedCustomer(null)
    void reload()
  }

  return (
    <section className="customers-page">
      <div className="customers-page__header">
        <p className="customers-page__subtitle">مدیریت اطلاعات مشتریان</p>
        <button
          type="button"
          className="button button--primary"
          onClick={openAddDialog}
        >
          <PlusIcon />
          افزودن مشتری جدید
        </button>
      </div>

      {status === 'loading' && (
        <p className="customers-page__message" role="status">
          در حال بارگذاری…
        </p>
      )}

      {status === 'error' && (
        <div className="customers-error" role="alert">
          <AlertIcon />
          <p className="customers-error__text">{LOAD_ERROR_MESSAGE}</p>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => void reload()}
          >
            تلاش دوباره
          </button>
        </div>
      )}

      {/* No customer yet: an invitation to add the first one. */}
      {status === 'ready' && totalCount === 0 && (
        <div className="customers-empty">
          <span className="customers-empty__icon">
            <UserPlusIcon />
          </span>
          <p className="customers-empty__title">هنوز مشتری‌ای ثبت نشده است</p>
          <p className="customers-empty__text">
            نام و شماره‌ی تماس مشتریان را اینجا ثبت کنید تا هنگام ثبت نوبت،
            سریع پیدایشان کنید.
          </p>
          <button
            type="button"
            className="button button--primary"
            onClick={openAddDialog}
          >
            <UserPlusIcon />
            افزودن اولین مشتری
          </button>
        </div>
      )}

      {status === 'ready' && totalCount > 0 && (
        <>
          <div className="customers-page__stats">
            <StatCard
              label="کل مشتریان"
              value={totalCount}
              unit="نفر"
              icon={<UsersIcon />}
            />
            <StatCard
              label="نوبت‌های رزروشده‌ی پیش‌رو"
              value={upcomingReservedCount}
              unit="نوبت"
              icon={<AppointmentsIcon />}
            />
          </div>

          <div className="customers-search">
            <SearchIcon className="customers-search__icon" />
            <input
              className="customers-search__input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جستجو بر اساس نام یا شماره تماس..."
              aria-label="جستجوی مشتری"
              autoComplete="off"
              enterKeyHint="search"
            />
          </div>

          {/* aria-live: screen readers announce the new count while typing. */}
          <p className="customers-page__count" aria-live="polite">
            {getResultsCountLabel(customers.length, totalCount, isSearching)}
          </p>

          {customers.length > 0 ? (
            <ul className="customers-page__list">
              {customers.map((customer) => (
                <CustomerCard
                  key={customer.id}
                  customer={customer}
                  summary={summaries.get(customer.id) ?? EMPTY_CUSTOMER_SUMMARY}
                  onViewDetails={setSelectedCustomer}
                />
              ))}
            </ul>
          ) : (
            <div className="customers-empty customers-empty--compact">
              <span className="customers-empty__icon">
                <SearchIcon />
              </span>
              <p className="customers-empty__title">
                مشتری‌ای با این مشخصات پیدا نشد
              </p>
              <p className="customers-empty__text">
                نام یا شماره‌ی دیگری را امتحان کنید.
              </p>
            </div>
          )}
        </>
      )}

      {/* The dialogs exist only while they are open, so each one always
          starts fresh. */}
      {isAddOpen && (
        <Dialog
          title="افزودن مشتری جدید"
          icon={<UserPlusIcon className="dialog__title-icon" />}
          onClose={() => setIsAddOpen(false)}
        >
          <CustomerForm
            submitLabel="ذخیره مشتری"
            onSaved={handleCustomerAdded}
            onCancel={() => setIsAddOpen(false)}
          />
        </Dialog>
      )}

      {selectedCustomer && (
        <CustomerDetailsDialog
          // key: a different customer always gets a brand-new dialog state.
          key={selectedCustomer.id}
          customer={selectedCustomer}
          summary={
            summaries.get(selectedCustomer.id) ?? EMPTY_CUSTOMER_SUMMARY
          }
          onClose={() => setSelectedCustomer(null)}
          onChanged={handleCustomerChanged}
          onDeleted={handleCustomerDeleted}
        />
      )}
    </section>
  )
}

export default CustomersPage