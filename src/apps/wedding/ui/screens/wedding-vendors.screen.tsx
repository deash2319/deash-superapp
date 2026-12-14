'use client'

import { BellIcon } from 'lucide-react'
import Link from 'next/link'
import { EmptyState } from '@/lib/ui/states'
import { CATEGORY_LABELS } from '../../domain/wedding.constants'
import { formatMoney, sumCents } from '../../domain/wedding-amount.entity'
import { daysBetween, type DateKey } from '../../domain/wedding-day.entity'
import { dueSoon, isPaid } from '../../domain/wedding-expense.entity'
import { vendorMoney, vendorReminds, type VendorMoney } from '../../domain/wedding-vendor.entity'
import { WeddingAddLink } from '../components/wedding-add-button.component'
import { WeddingPageHeader } from '../components/wedding-page-header.component'
import { WeddingSummaryBand } from '../components/wedding-summary-band.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

/** "due in 9 days", "due today", "2 days late", or "to pay" with no date. */
const dueWords = (nextDueOn: DateKey | null, today: DateKey) => {
  if (!nextDueOn) return 'to pay'
  const days = daysBetween(today, nextDueOn)
  if (days < 0) return days === -1 ? '1 day late' : `${-days} days late`
  if (days === 0) return 'due today'
  if (days === 1) return 'due tomorrow'
  return `due in ${days} days`
}

/** "$1,500 paid · $2,000 due in 9 days", "$900 paid in full", or "No payments yet". */
export const vendorMoneyLine = (money: VendorMoney, today: DateKey) => {
  const { paidCents, toPayCents, nextDueOn } = money
  if (paidCents === 0 && toPayCents === 0) return 'No payments yet'
  if (toPayCents === 0) return `${formatMoney(paidCents)} paid in full`
  const owed = `${formatMoney(toPayCents)} ${dueWords(nextDueOn, today)}`
  return paidCents === 0 ? owed : `${formatMoney(paidCents)} paid · ${owed}`
}

/** Everyone we pay, with what they've had and what is next. */
export const WeddingVendorsScreen = () => {
  const { data, today } = useWeddingStore()
  const theirs = data.expenses.filter((expense) => expense.vendorId !== null)
  const paid = sumCents(theirs.filter(isPaid).map((expense) => expense.amountCents))
  const soon = sumCents(dueSoon(theirs, today).map((expense) => expense.amountCents))

  return (
    <main className="flex flex-1 flex-col">
      <WeddingPageHeader
        kicker="Our wedding"
        title="Vendors"
        action={<WeddingAddLink href="/wedding/vendors/new">+ Add vendor</WeddingAddLink>}
      />
      <div className="flex flex-col px-6">
        {data.vendors.length === 0 ? (
          <EmptyState title="No vendors yet" message="Add the venue, florist or photographer." />
        ) : (
          <ul aria-label="Vendors" className="flex flex-col">
            {data.vendors.map((vendor) => {
              const contact = [vendor.contactName, vendor.phone].filter(Boolean).join(' · ')
              const reminds = vendorReminds(vendor.id, data.expenses)
              return (
                <li key={vendor.id} className="border-b">
                  <Link
                    href={`/wedding/vendors/${vendor.id}`}
                    className="flex min-h-16 items-center gap-3 py-2.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="wedding-display block truncate text-[21px] font-semibold">
                        {vendor.name}
                      </span>
                      <span className="block text-[13px] text-muted-foreground">
                        {contact
                          ? `${CATEGORY_LABELS[vendor.category]} · ${contact}`
                          : CATEGORY_LABELS[vendor.category]}
                      </span>
                      <span className="block text-[13px] text-(--wedding-earth)">
                        {vendorMoneyLine(vendorMoney(vendor.id, data.expenses), today)}
                      </span>
                    </span>
                    {reminds && (
                      <BellIcon
                        role="img"
                        aria-label="Reminder on"
                        className="size-5 shrink-0 text-(--wedding-earth)"
                      />
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <WeddingSummaryBand
        label="Vendor totals"
        items={[
          { value: formatMoney(paid), label: 'Paid' },
          { value: formatMoney(soon), label: 'Due soon' },
        ]}
      />
    </main>
  )
}
