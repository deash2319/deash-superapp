'use client'

import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'
import { Input } from '@/lib/ui/input'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  NAME_MAX_LENGTH,
  type Category,
} from '../../domain/wedding.constants'
import { centsToInput, toCents } from '../../domain/wedding-amount.entity'
import type { DateKey } from '../../domain/wedding-day.entity'
import {
  expenseDraftSchema,
  type Expense,
  type ExpenseDraft,
} from '../../domain/wedding-expense.entity'
import { WeddingChoice, WeddingChoiceGroup } from '../components/wedding-choice.component'
import {
  FIELD_INPUT,
  FIELD_LABEL,
  WeddingBackHeader,
  WeddingFormFooter,
  WeddingMissing,
  WeddingRemove,
} from '../components/wedding-form-parts.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

const BACK = '/wedding/expenses'

export type ExpenseFormValues = {
  description: string
  amount: string
  category: Category
  vendorId: string
  dueOn: string
  isPaid: boolean
  paidOn: string
  remind: boolean
}

const toValues = (expense: Expense | null, today: DateKey): ExpenseFormValues => ({
  description: expense?.description ?? '',
  amount: expense ? centsToInput(expense.amountCents) : '',
  category: expense?.category ?? 'venue',
  vendorId: expense?.vendorId ?? '',
  dueOn: expense?.dueOn ?? '',
  isPaid: expense ? expense.paidOn !== null : false,
  paidOn: expense?.paidOn ?? today,
  remind: expense?.remind ?? true,
})

/** What the form sends: an amount the domain can't read becomes 0, which it turns down. */
export const toExpenseDraft = (values: ExpenseFormValues): ExpenseDraft => ({
  description: values.description,
  amountCents: toCents(values.amount) ?? 0,
  category: values.category,
  vendorId: values.vendorId || null,
  dueOn: values.dueOn || null,
  paidOn: values.isPaid ? values.paidOn || null : null,
  remind: values.remind,
})

const ExpenseForm = ({ expense }: { expense: Expense | null }) => {
  const id = useId()
  const router = useRouter()
  const { data, today, run } = useWeddingStore()
  const [values, setValues] = useState(() => toValues(expense, today))
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false)
  const set = (change: Partial<ExpenseFormValues>) => setValues((old) => ({ ...old, ...change }))

  const pickVendor = (vendorId: string) => {
    const vendor = data.vendors.find((each) => each.id === vendorId)
    // A new payment for a vendor is usually in the vendor's category.
    set(vendor && !expense ? { vendorId, category: vendor.category } : { vendorId })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const draft = toExpenseDraft(values)
    const parsed = expenseDraftSchema.safeParse(draft)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the payment.')
    setError(null)
    setIsSaving(true)
    const isSaved = await run(
      (app) => app.saveExpense({ id: expense?.id ?? null, draft }),
      expense ? 'Payment saved' : 'Payment added',
    )
    setIsSaving(false)
    if (isSaved) router.push(BACK)
  }

  const remove = async () => {
    if (!expense) return
    const removed = await run(
      (app) => app.deleteExpense(expense.id),
      `${expense.description} removed`,
    )
    if (removed) router.push(BACK)
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <div className="flex flex-col px-6 pt-2 pb-4">
        <label htmlFor={`${id}-description`} className={FIELD_LABEL}>
          What it is for
        </label>
        <Input
          id={`${id}-description`}
          value={values.description}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="off"
          placeholder="Venue deposit"
          onChange={(event) => set({ description: event.target.value })}
          className={FIELD_INPUT}
        />

        <label htmlFor={`${id}-amount`} className={FIELD_LABEL}>
          Amount
        </label>
        <Input
          id={`${id}-amount`}
          value={values.amount}
          inputMode="decimal"
          autoComplete="off"
          placeholder="$0"
          onChange={(event) => set({ amount: event.target.value })}
          className={FIELD_INPUT}
        />

        <WeddingChoiceGroup label="Category">
          {CATEGORIES.map((category) => (
            <WeddingChoice
              key={category}
              size="chip"
              pressed={values.category === category}
              onClick={() => set({ category })}
            >
              {CATEGORY_LABELS[category]}
            </WeddingChoice>
          ))}
        </WeddingChoiceGroup>

        <label htmlFor={`${id}-vendor`} className={FIELD_LABEL}>
          Vendor
        </label>
        <select
          id={`${id}-vendor`}
          value={values.vendorId}
          onChange={(event) => pickVendor(event.target.value)}
          className="h-12 rounded-xl border bg-card px-3 text-base"
        >
          <option value="">No vendor</option>
          {data.vendors.map((vendor) => (
            <option key={vendor.id} value={vendor.id}>
              {vendor.name}
            </option>
          ))}
        </select>

        <WeddingChoiceGroup label="Paid yet?">
          <WeddingChoice pressed={values.isPaid} onClick={() => set({ isPaid: true })}>
            Paid
          </WeddingChoice>
          <WeddingChoice
            pressed={!values.isPaid}
            tone="earth"
            onClick={() => set({ isPaid: false })}
          >
            To pay
          </WeddingChoice>
        </WeddingChoiceGroup>

        {values.isPaid ? (
          <>
            <label htmlFor={`${id}-paid-on`} className={FIELD_LABEL}>
              Paid on
            </label>
            <Input
              id={`${id}-paid-on`}
              type="date"
              value={values.paidOn}
              onChange={(event) => set({ paidOn: event.target.value })}
              className={FIELD_INPUT}
            />
          </>
        ) : (
          <>
            <label htmlFor={`${id}-due-on`} className={FIELD_LABEL}>
              Due on
            </label>
            <Input
              id={`${id}-due-on`}
              type="date"
              value={values.dueOn}
              onChange={(event) => set({ dueOn: event.target.value })}
              className={FIELD_INPUT}
            />
            <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={values.remind}
                onChange={(event) => set({ remind: event.target.checked })}
                className="size-5 accent-(--wedding-hero)"
              />
              Show it under “due soon” when it is near
            </label>
          </>
        )}

        {expense && (
          <WeddingRemove
            label="Remove this payment"
            question={`Remove ${expense.description}?`}
            isConfirming={isConfirmingRemove}
            onAsk={() => setIsConfirmingRemove(true)}
            onKeep={() => setIsConfirmingRemove(false)}
            onRemove={() => void remove()}
          />
        )}
      </div>
      <WeddingFormFooter
        saveLabel="Save payment"
        cancelHref={BACK}
        error={error}
        isSaving={isSaving}
      />
    </form>
  )
}

/** Add a payment, or change one, such as marking it paid: `expenseId` null adds. */
export const WeddingExpenseFormScreen = ({ expenseId }: { expenseId: string | null }) => {
  const { data } = useWeddingStore()
  const expense = expenseId ? (data.expenses.find((each) => each.id === expenseId) ?? null) : null
  return (
    <main className="flex flex-1 flex-col">
      <WeddingBackHeader
        kicker="Expenses"
        title={expenseId ? 'Edit payment' : 'Add expense'}
        backHref={BACK}
      />
      {expenseId && !expense ? (
        <WeddingMissing title="That payment is gone" backHref={BACK} backLabel="Back to expenses" />
      ) : (
        <ExpenseForm key={expense?.id ?? 'new'} expense={expense} />
      )}
    </main>
  )
}
