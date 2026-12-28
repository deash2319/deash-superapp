'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, toCents } from '../../domain/money-amount.entity'
import type { MoneyCategory } from '../../domain/money-category.entity'
import { percentFor, toPercent } from '../../domain/money-split.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'
import { MoneyPercentFields, pairFrom, type PercentPair } from './money-percent-fields.component'

/** A category to edit, or a new one for Mine or Us; null when the sheet is closed. */
type CategoryScope = 'mine' | 'us'
type EditCategory = { category: MoneyCategory }
type NewCategory = { category: null; scope: CategoryScope }
export type CategorySheetTarget = EditCategory | NewCategory | null

type MoneyCategorySheetProps = { target: CategorySheetTarget; onClose: () => void }

/** Shared categories have no owner; a new one takes the scope it was opened for. */
const scopeOf = (target: CategorySheetTarget): CategoryScope => {
  if (target === null) return 'mine'
  if (target.category === null) return target.scope
  return target.category.ownerId === null ? 'us' : 'mine'
}

/** The split new bills in an Us category start from; the form reads your side of it. */
const UsualSplitFields = ({ category }: { category: MoneyCategory | null }) => {
  const { me, partner } = useMoneyNames()
  const [pair, setPair] = useState<PercentPair>(() =>
    pairFrom(percentFor(category?.split ?? null, me.id)),
  )
  if (!partner) return null
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="sr-only">Usual split</legend>
      <MoneyPercentFields partnerName={partner.name} value={pair} onChange={setPair} />
      <input type="hidden" name="minePercent" value={pair.mine} />
      <p className="type-caption">
        New bills here start from this, whoever pays. You can change it on each bill, and bills
        already logged stay as they are.
      </p>
    </fieldset>
  )
}

/**
 * Renames a category, or sets its monthly budget and, in Us, its usual split. Mine's are yours;
 * Us's are shared.
 */
export const MoneyCategorySheet = ({ target, onClose }: MoneyCategorySheetProps) => {
  const { run } = useMoneyStore()
  const { me } = useMoneyNames()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const category = target?.category ?? null
  const scope = scopeOf(target)

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '')
    const budgetText = String(form.get('budget') ?? '').trim()
    const budget = budgetText === '' ? null : toCents(budgetText)
    if (name.trim() === '') return setError('Give the category a name.')
    if (budget !== null && budget <= 0) return setError('Leave the budget empty, or above $0.')
    if (budgetText !== '' && budget === null) return setError('The budget should be an amount.')
    // Left out in Mine, and in Us while there is nobody to split with.
    const mineText = form.get('minePercent')
    const minePercent = mineText === null ? null : toPercent(String(mineText))
    if (mineText !== null && minePercent === null) {
      return setError('Each percentage has to be from 0 to 100.')
    }
    const split =
      minePercent === null ? (category?.split ?? null) : { personId: me.id, percent: minePercent }
    const result = await once(() =>
      run(
        (app) =>
          app.saveCategory({
            id: category?.id ?? null,
            scope,
            name,
            monthlyBudgetCents: budget,
            split,
          }),
        'Saved',
      ),
    )
    if (result?.ok) close()
  }

  const remove = async () => {
    if (!category || !window.confirm(`Delete ${category.name}? Its charges stay, uncategorised.`)) {
      return
    }
    const result = await once(() => run((app) => app.deleteCategory(category.id), 'Deleted'))
    if (result?.ok) close()
  }

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={category ? 'Edit category' : 'New category'}
      description={scope === 'us' ? 'Shared: you both see it in Us.' : 'Only you see it, in Mine.'}
    >
      {target !== null && (
        <form key={category?.id ?? scope} onSubmit={save} className="flex flex-col gap-3">
          <MoneyField label="Name">
            <Input name="name" defaultValue={category?.name ?? ''} autoComplete="off" />
          </MoneyField>
          <MoneyField label="Monthly budget (optional)">
            <Input
              name="budget"
              inputMode="decimal"
              placeholder="No budget"
              defaultValue={
                category?.monthlyBudgetCents ? centsToInput(category.monthlyBudgetCents) : ''
              }
            />
          </MoneyField>
          {scope === 'us' && <UsualSplitFields category={category} />}
          <MoneyFormError message={error} />
          <Button type="submit" size="block" disabled={isBusy}>
            Save category
          </Button>
          {category && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={isBusy}
              onClick={remove}
            >
              Delete category
            </Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
