'use client'

import { BellIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Card } from '@/lib/ui/card'
import { EmptyState } from '@/lib/ui/states'
import { cn } from '@/lib/utils'
import { CATEGORIES, CATEGORY_LABELS } from '../../domain/wedding.constants'
import { formatMoney } from '../../domain/wedding-amount.entity'
import { paymentStatus, paymentStatusLabel } from '../../domain/wedding-expense.entity'
import type { WeddingExpenses } from '../hooks/use-wedding-expenses.hook'
import { useWeddingSidePanel } from '../hooks/use-wedding-side-panel.hook'
import { WeddingAddButton } from './wedding-add-button.component'
import { WeddingChoice } from './wedding-choice.component'
import {
  DESKTOP_TABLE,
  WeddingDesktopPage,
  WeddingDesktopTotals,
} from './wedding-desktop-page.component'
import { budgetLine } from './wedding-expenses-phone.component'
import { WeddingExpenseForm } from './wedding-expense-form.component'
import { WeddingMissing } from './wedding-form-parts.component'
import { WeddingSidePanel } from './wedding-side-panel.component'

const BACK = '/wedding/expenses'

/**
 * Expenses on a laptop (ADR-0021): the totals and budget beside the title, the due-soon notice,
 * category chips, then every payment in a table, with the payment form in the side panel.
 */
export const WeddingExpensesDesktop = ({
  expenses,
  initialOpen = null,
}: {
  expenses: WeddingExpenses
  initialOpen?: string | null
}) => {
  const router = useRouter()
  const { data, today, filter, setFilter, budget, soon, next, shown } = expenses
  const panel = useWeddingSidePanel({
    initialOpen,
    onClosed: initialOpen ? () => router.replace(BACK) : undefined,
  })
  const open =
    panel.openKey && panel.openKey !== 'new'
      ? (data.expenses.find((expense) => expense.id === panel.openKey) ?? null)
      : null
  const vendorName = new Map(data.vendors.map((vendor) => [vendor.id, vendor.name]))

  return (
    <WeddingDesktopPage
      title="Expenses"
      extra={
        <>
          <WeddingDesktopTotals
            label="Money totals"
            items={[
              { value: formatMoney(budget.paidCents), label: 'paid' },
              { value: formatMoney(budget.toPayCents), label: 'still to pay' },
            ]}
          />
          <p className="text-sm text-muted-foreground">
            {budgetLine(budget.budgetCents, budget.leftCents)}
          </p>
        </>
      }
      action={<WeddingAddButton onClick={() => panel.pick('new')}>+ Add expense</WeddingAddButton>}
    >
      {next && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-xl bg-(--wedding-earth)/10 px-4 py-3 text-sm font-medium"
        >
          <BellIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-(--wedding-earth)" />
          <span>
            {`${next.description}, ${formatMoney(next.amountCents)}, is ${paymentStatusLabel(
              paymentStatus(next, today),
            ).toLowerCase()}`}
            {soon.length > 1 && ` · ${soon.length - 1} more due soon`}
          </span>
        </p>
      )}

      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
            {(['all', ...CATEGORIES] as const).map((each) => (
              <WeddingChoice
                key={each}
                size="chip"
                pressed={filter === each}
                onClick={() => setFilter(each)}
              >
                {each === 'all' ? 'All' : CATEGORY_LABELS[each]}
              </WeddingChoice>
            ))}
          </div>

          {shown.length === 0 ? (
            <EmptyState
              title={filter === 'all' ? 'Nothing spent yet' : 'Nothing here yet'}
              message="Add a payment to start tracking the budget."
            />
          ) : (
            <Card isDense className={DESKTOP_TABLE.frame}>
              <table aria-label="Payments" className={cn(DESKTOP_TABLE.table, 'min-w-[38rem]')}>
                <thead className={DESKTOP_TABLE.head}>
                  <tr>
                    <th scope="col" className={cn(DESKTOP_TABLE.th, 'w-[32%]')}>
                      What it is for
                    </th>
                    <th scope="col" className={DESKTOP_TABLE.th}>
                      Category
                    </th>
                    <th scope="col" className={DESKTOP_TABLE.th}>
                      Vendor
                    </th>
                    <th scope="col" className={cn(DESKTOP_TABLE.th, 'text-right')}>
                      Amount
                    </th>
                    <th scope="col" className={DESKTOP_TABLE.th}>
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((expense) => {
                    const status = paymentStatus(expense, today)
                    const isOpen = panel.openKey === expense.id
                    return (
                      <tr
                        key={expense.id}
                        className={cn(DESKTOP_TABLE.row, isOpen && 'bg-muted/60')}
                      >
                        <th scope="row" className={cn(DESKTOP_TABLE.cell, 'font-normal')}>
                          <button
                            id={`expense-row-${expense.id}`}
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => panel.pick(expense.id, `expense-row-${expense.id}`)}
                            className={cn(
                              DESKTOP_TABLE.rowButton,
                              isOpen && 'underline underline-offset-4',
                            )}
                          >
                            {expense.description}
                          </button>
                        </th>
                        <td className={cn(DESKTOP_TABLE.cell, 'text-muted-foreground')}>
                          {CATEGORY_LABELS[expense.category]}
                        </td>
                        <td className={cn(DESKTOP_TABLE.cell, 'text-muted-foreground')}>
                          {(expense.vendorId && vendorName.get(expense.vendorId)) || '–'}
                        </td>
                        <td
                          className={cn(
                            DESKTOP_TABLE.cell,
                            'text-right font-semibold tabular-nums',
                          )}
                        >
                          {formatMoney(expense.amountCents)}
                        </td>
                        <td
                          className={cn(
                            DESKTOP_TABLE.cell,
                            'font-semibold',
                            status.kind === 'paid' ? 'text-primary' : 'text-(--wedding-earth)',
                          )}
                        >
                          {paymentStatusLabel(status)}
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
            title={panel.openKey === 'new' ? 'Add expense' : 'Edit payment'}
            focusKey={panel.openKey}
            onClose={panel.close}
            askingAbout={panel.isAsking ? (open?.description ?? 'the new payment') : null}
            onKeepEditing={panel.keepEditing}
            onDiscard={() => panel.discard()}
            className="w-[22rem] shrink-0"
          >
            {panel.openKey !== 'new' && !open ? (
              <WeddingMissing
                title="That payment is gone"
                backHref={BACK}
                backLabel="Back to expenses"
              />
            ) : (
              <WeddingExpenseForm
                key={panel.openKey}
                expense={open}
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
