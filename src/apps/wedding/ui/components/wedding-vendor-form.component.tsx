'use client'

import Link from 'next/link'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { Card } from '@/lib/ui/card'
import { Input } from '@/lib/ui/input'
import { cn } from '@/lib/utils'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  NAME_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  PHONE_MAX_LENGTH,
  type Category,
} from '../../domain/wedding.constants'
import { formatMoney } from '../../domain/wedding-amount.entity'
import {
  paymentStatus,
  paymentStatusLabel,
  sortExpenses,
} from '../../domain/wedding-expense.entity'
import {
  vendorDraftSchema,
  type Vendor,
  type VendorDraft,
} from '../../domain/wedding-vendor.entity'
import { WeddingChoice, WeddingChoiceGroup } from './wedding-choice.component'
import {
  FIELD_INPUT,
  FIELD_LABEL,
  WeddingFormFooter,
  WeddingRemove,
} from './wedding-form-parts.component'
import { useWeddingStore } from '../hooks/use-wedding-store.hook'

const BACK = '/wedding/vendors'

type VendorFormValues = {
  name: string
  category: Category
  contactName: string
  phone: string
  notes: string
}

const toValues = (vendor: Vendor | null): VendorFormValues => ({
  name: vendor?.name ?? '',
  category: vendor?.category ?? 'venue',
  contactName: vendor?.contactName ?? '',
  phone: vendor?.phone ?? '',
  notes: vendor?.notes ?? '',
})

type VendorFormProps = {
  vendor: Vendor | null
  /** After a save or a removal: the page goes back to the list, a panel closes itself. */
  onDone: () => void
  /** Told whenever the form starts or stops having unsaved changes (R7). */
  onDirtyChange?: (isDirty: boolean) => void
  /** `panel` in the desktop side panel (ADR-0021): Save in place, Cancel closes it. */
  placement?: 'page' | 'panel'
}

export const WeddingVendorForm = ({
  vendor,
  onDone,
  onDirtyChange,
  placement = 'page',
}: VendorFormProps) => {
  const id = useId()
  const { data, today, run } = useWeddingStore()
  const [start] = useState(() => toValues(vendor))
  const [values, setValues] = useState(start)
  const isDirty = JSON.stringify(values) !== JSON.stringify(start)
  useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange])
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false)
  const set = (change: Partial<VendorFormValues>) => setValues((old) => ({ ...old, ...change }))
  const payments = vendor
    ? sortExpenses(data.expenses.filter((expense) => expense.vendorId === vendor.id))
    : []

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const draft: VendorDraft = values
    const parsed = vendorDraftSchema.safeParse(draft)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the vendor.')
    setError(null)
    setIsSaving(true)
    const isSaved = await run(
      (app) => app.saveVendor({ id: vendor?.id ?? null, draft }),
      vendor ? 'Vendor saved' : 'Vendor added',
    )
    setIsSaving(false)
    if (isSaved) onDone()
  }

  const remove = async () => {
    if (!vendor) return
    if (await run((app) => app.deleteVendor(vendor.id), `${vendor.name} removed`)) {
      onDone()
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <div className={cn('flex flex-col px-6 pt-2 pb-4', placement === 'panel' && 'px-0 pt-0')}>
        <label htmlFor={`${id}-name`} className={FIELD_LABEL}>
          Name
        </label>
        <Input
          id={`${id}-name`}
          value={values.name}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="off"
          onChange={(event) => set({ name: event.target.value })}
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

        <label htmlFor={`${id}-contact`} className={FIELD_LABEL}>
          Contact name (optional)
        </label>
        <Input
          id={`${id}-contact`}
          value={values.contactName}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="off"
          onChange={(event) => set({ contactName: event.target.value })}
          className={FIELD_INPUT}
        />

        <label htmlFor={`${id}-phone`} className={FIELD_LABEL}>
          Phone (optional)
        </label>
        <Input
          id={`${id}-phone`}
          type="tel"
          value={values.phone}
          maxLength={PHONE_MAX_LENGTH}
          autoComplete="off"
          onChange={(event) => set({ phone: event.target.value })}
          className={FIELD_INPUT}
        />

        <label htmlFor={`${id}-notes`} className={FIELD_LABEL}>
          Notes (optional)
        </label>
        <Input
          id={`${id}-notes`}
          value={values.notes}
          maxLength={NOTES_MAX_LENGTH}
          onChange={(event) => set({ notes: event.target.value })}
          className={FIELD_INPUT}
        />

        {vendor && (
          <section aria-label="Payments" className="flex flex-col">
            <h2 className={FIELD_LABEL}>Payments</h2>
            {payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No payments yet.</p>
            ) : (
              <Card as="ul" className="flex flex-col rounded-2xl border px-3.5">
                {payments.map((expense) => (
                  <li key={expense.id} className="border-b last:border-b-0">
                    <Link
                      href={`/wedding/expenses/${expense.id}`}
                      className="flex min-h-12 items-center justify-between gap-3 text-sm"
                    >
                      <span className="min-w-0 truncate">{expense.description}</span>
                      <span className="shrink-0 text-right">
                        {`${formatMoney(expense.amountCents)} · ${paymentStatusLabel(
                          paymentStatus(expense, today),
                        )}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </Card>
            )}
            <Link
              href="/wedding/expenses/new"
              className="mt-2 text-sm font-semibold text-(--wedding-link) underline"
            >
              Add a payment in Expenses
            </Link>
          </section>
        )}

        {vendor && (
          <WeddingRemove
            label="Remove this vendor"
            question={`Remove ${vendor.name}? Their payments stay in Expenses.`}
            isConfirming={isConfirmingRemove}
            onAsk={() => setIsConfirmingRemove(true)}
            onKeep={() => setIsConfirmingRemove(false)}
            onRemove={() => void remove()}
          />
        )}
      </div>
      <WeddingFormFooter
        saveLabel="Save vendor"
        cancelHref={BACK}
        error={error}
        isSaving={isSaving}
        placement={placement}
        onCancel={onDone}
      />
    </form>
  )
}
