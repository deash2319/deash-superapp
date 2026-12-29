'use client'

import { BellIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Card } from '@/lib/ui/card'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { CATEGORY_LABELS } from '../../domain/wedding.constants'
import { formatMoney } from '../../domain/wedding-amount.entity'
import { vendorMoney, vendorReminds } from '../../domain/wedding-vendor.entity'
import { useWeddingSidePanel } from '../hooks/use-wedding-side-panel.hook'
import type { WeddingVendors } from '../hooks/use-wedding-vendors.hook'
import { WeddingAddButton } from './wedding-add-button.component'
import {
  DESKTOP_TABLE,
  WeddingDesktopPage,
  WeddingDesktopTotals,
} from './wedding-desktop-page.component'
import { WeddingMissing } from './wedding-form-parts.component'
import { WeddingSidePanel } from './wedding-side-panel.component'
import { WeddingVendorForm } from './wedding-vendor-form.component'

const BACK = '/wedding/vendors'

/**
 * Vendors on a laptop (ADR-0021): a table of everyone we pay (category, contact, paid, still to
 * pay, reminder), with the vendor form in the side panel. Its payment links open Expenses with
 * that payment open.
 */
export const WeddingVendorsDesktop = ({
  vendors,
  initialOpen = null,
}: {
  vendors: WeddingVendors
  initialOpen?: string | null
}) => {
  const router = useRouter()
  const { data, paid, soon } = vendors
  const panel = useWeddingSidePanel({
    initialOpen,
    onClosed: initialOpen ? () => router.replace(BACK) : undefined,
  })
  const open =
    panel.openKey && panel.openKey !== 'new'
      ? (data.vendors.find((vendor) => vendor.id === panel.openKey) ?? null)
      : null

  return (
    <WeddingDesktopPage
      title="Vendors"
      extra={
        <WeddingDesktopTotals
          label="Vendor totals"
          items={[
            { value: formatMoney(paid), label: 'paid' },
            { value: formatMoney(soon), label: 'due soon' },
          ]}
        />
      }
      action={<WeddingAddButton onClick={() => panel.pick('new')}>+ Add vendor</WeddingAddButton>}
    >
      <div className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          {data.vendors.length === 0 ? (
            <EmptyState title="No vendors yet" message="Add the venue, florist or photographer." />
          ) : (
            <Card isDense className={DESKTOP_TABLE.frame}>
              <table aria-label="Vendors" className={cn(DESKTOP_TABLE.table, 'min-w-[40rem]')}>
                <thead className={DESKTOP_TABLE.head}>
                  <tr>
                    <th scope="col" className={cn(DESKTOP_TABLE.th, 'w-[26%]')}>
                      Vendor
                    </th>
                    <th scope="col" className={DESKTOP_TABLE.th}>
                      Category
                    </th>
                    <th scope="col" className={DESKTOP_TABLE.th}>
                      Contact
                    </th>
                    <th scope="col" className={cn(DESKTOP_TABLE.th, 'text-right')}>
                      Paid
                    </th>
                    <th scope="col" className={cn(DESKTOP_TABLE.th, 'text-right')}>
                      Still to pay
                    </th>
                    <th scope="col" className={DESKTOP_TABLE.th}>
                      <span className="sr-only">Reminder</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.vendors.map((vendor) => {
                    const money = vendorMoney(vendor.id, data.expenses)
                    const contact = [vendor.contactName, vendor.phone].filter(Boolean).join(' · ')
                    const isOpen = panel.openKey === vendor.id
                    return (
                      <tr
                        key={vendor.id}
                        className={cn(DESKTOP_TABLE.row, isOpen && 'bg-muted/60')}
                      >
                        <th scope="row" className={cn(DESKTOP_TABLE.cell, 'font-normal')}>
                          <button
                            id={`vendor-row-${vendor.id}`}
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => panel.pick(vendor.id, `vendor-row-${vendor.id}`)}
                            className={cn(
                              DESKTOP_TABLE.rowButton,
                              'wedding-display text-[19px]',
                              isOpen && 'underline underline-offset-4',
                            )}
                          >
                            {vendor.name}
                          </button>
                        </th>
                        <td className={cn(DESKTOP_TABLE.cell, 'text-muted-foreground')}>
                          {CATEGORY_LABELS[vendor.category]}
                        </td>
                        <td className={cn(DESKTOP_TABLE.cell, 'text-muted-foreground')}>
                          {contact || '–'}
                        </td>
                        <td className={cn(DESKTOP_TABLE.cell, 'text-right tabular-nums')}>
                          {formatMoney(money.paidCents)}
                        </td>
                        <td
                          className={cn(
                            DESKTOP_TABLE.cell,
                            'text-right font-semibold text-(--wedding-earth) tabular-nums',
                          )}
                        >
                          {formatMoney(money.toPayCents)}
                        </td>
                        <td className={DESKTOP_TABLE.cell}>
                          {vendorReminds(vendor.id, data.expenses) && (
                            <BellIcon
                              role="img"
                              aria-label="Reminder on"
                              className="size-4.5 text-(--wedding-earth)"
                            />
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Card>
          )}
        </div>

        {panel.openKey !== null && (
          <WeddingSidePanel
            title={panel.openKey === 'new' ? 'Add vendor' : (open?.name ?? 'Vendor')}
            focusKey={panel.openKey}
            onClose={panel.close}
            askingAbout={panel.isAsking ? (open?.name ?? 'the new vendor') : null}
            onKeepEditing={panel.keepEditing}
            onDiscard={() => panel.discard()}
            className="w-[22rem] shrink-0"
          >
            {panel.openKey !== 'new' && !open ? (
              <WeddingMissing
                title="That vendor is gone"
                backHref={BACK}
                backLabel="Back to vendors"
              />
            ) : (
              <WeddingVendorForm
                key={panel.openKey}
                vendor={open}
                onDone={panel.close}
                onDirtyChange={panel.setIsDirty}
                placement="panel"
              />
            )}
          </WeddingSidePanel>
        )}
      </div>
    </WeddingDesktopPage>
  )
}
