'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useState, type FormEvent } from 'react'
import { Input } from '@/lib/ui/input'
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

const VendorForm = ({ vendor }: { vendor: Vendor | null }) => {
  const id = useId()
  const router = useRouter()
  const { data, today, run } = useWeddingStore()
  const [values, setValues] = useState(() => toValues(vendor))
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
    if (isSaved) router.push(BACK)
  }

  const remove = async () => {
    if (!vendor) return
    if (await run((app) => app.deleteVendor(vendor.id), `${vendor.name} removed`)) {
      router.push(BACK)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <div className="flex flex-col px-6 pt-2 pb-4">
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
              <ul className="flex flex-col rounded-2xl border bg-card px-3.5">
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
              </ul>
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
      />
    </form>
  )
}

/** Add a vendor, or change one and see their payments: `vendorId` null adds. */
export const WeddingVendorFormScreen = ({ vendorId }: { vendorId: string | null }) => {
  const { data } = useWeddingStore()
  const vendor = vendorId ? (data.vendors.find((each) => each.id === vendorId) ?? null) : null
  return (
    <main className="flex flex-1 flex-col">
      <WeddingBackHeader
        kicker="Vendors"
        title={vendorId ? 'Edit vendor' : 'Add vendor'}
        backHref={BACK}
      />
      {vendorId && !vendor ? (
        <WeddingMissing title="That vendor is gone" backHref={BACK} backLabel="Back to vendors" />
      ) : (
        <VendorForm key={vendor?.id ?? 'new'} vendor={vendor} />
      )}
    </main>
  )
}
