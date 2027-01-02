'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, toCents } from '../../domain/money-amount.entity'
import { bigOf, groupCategories, type MoneyCategory } from '../../domain/money-category.entity'
import { percentFor, toPercent } from '../../domain/money-split.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyEmojiField } from './money-emoji-field.component'
import { MoneyField, MoneyFormError } from './money-form.component'
import { MoneyPercentFields, pairFrom, type PercentPair } from './money-percent-fields.component'

/** A category to edit, or a new one for Mine or Us; null when the sheet is closed. */
type CategoryScope = 'mine' | 'us'
type EditCategory = { category: MoneyCategory }
/** `parentId` starts a small one in that big category. */
type NewCategory = { category: null; scope: CategoryScope; parentId?: string }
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

type CategoryFormProps = { target: NonNullable<CategorySheetTarget>; onDone: () => void }

const CategoryForm = ({ target, onDone }: CategoryFormProps) => {
  const { data, run } = useMoneyStore()
  const { me } = useMoneyNames()
  const { isBusy, once } = useOneAtATime()
  const { category } = target
  const scope = scopeOf(target)
  const isShared = scope === 'us'
  const [icon, setIcon] = useState(category?.icon ?? '')
  const [parentId, setParentId] = useState(
    category ? category.parentId : ((target as NewCategory).parentId ?? null),
  )
  const [error, setError] = useState('')
  const groups = groupCategories(data.usCategories)
  const big = groups.find((group) => group.big.id === parentId)?.big ?? null
  const hasSmall = groups.some((group) => group.big.id === category?.id && group.small.length > 0)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '')
    const budgetText = String(form.get('budget') ?? '').trim()
    const budget = budgetText === '' ? null : toCents(budgetText)
    if (name.trim() === '') return setError('Give the category a name.')
    if (big && icon === '') return setError('Pick an icon for it.')
    if (budget !== null && budget <= 0) return setError('Leave the budget empty, or above $0.')
    if (budgetText !== '' && budget === null) return setError('The budget should be an amount.')
    // Left out in Mine, in a small category, and in Us while there is nobody to split with.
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
            icon: icon || null,
            parentId: big?.id ?? null,
            monthlyBudgetCents: budget,
            split: big ? null : split,
          }),
        'Saved',
      ),
    )
    if (result?.ok) onDone()
  }

  const remove = async () => {
    if (!category) return
    const left = bigOf(data.usCategories, category.id)
    const goesTo =
      left && left.id !== category.id
        ? `Its bills move to ${left.name}.`
        : `Its ${isShared ? 'bills' : 'charges'} stay, uncategorised.`
    if (!window.confirm(`Delete ${category.name}? ${goesTo}`)) return
    const result = await once(() => run((app) => app.deleteCategory(category.id), 'Deleted'))
    if (result?.ok) onDone()
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        {isShared && <MoneyEmojiField value={icon} onChange={setIcon} />}
        <MoneyField label="Name">
          <Input name="name" defaultValue={category?.name ?? ''} autoComplete="off" />
        </MoneyField>
      </div>
      {isShared && !hasSmall && (
        <MoneyField label="Inside">
          <Select
            value={big?.id ?? ''}
            onChange={({ target: { value } }) => setParentId(value || null)}
            className="h-11"
          >
            <option value="">Nothing, it is a big category</option>
            {groups
              .filter((group) => group.big.id !== category?.id)
              .map((group) => (
                <option key={group.big.id} value={group.big.id}>
                  {group.big.name}
                </option>
              ))}
          </Select>
        </MoneyField>
      )}
      {big ? (
        <p className="type-caption">
          It counts toward {big.name}, with its budget and usual split.
        </p>
      ) : (
        <>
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
          {isShared && <UsualSplitFields category={category} />}
        </>
      )}
      <MoneyFormError message={error} />
      <Button type="submit" size="block" disabled={isBusy}>
        Save category
      </Button>
      {hasSmall && (
        <p className="type-caption">
          To delete it, first delete the small categories in it or move them.
        </p>
      )}
      {category && !hasSmall && (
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
  )
}

/**
 * Renames a category, or sets its monthly budget and, in Us, its icon, its usual split and which
 * big category it is in. Mine's are yours; Us's are shared.
 */
export const MoneyCategorySheet = ({ target, onClose }: MoneyCategorySheetProps) => (
  <Sheet
    open={target !== null}
    onOpenChange={(isOpen) => !isOpen && onClose()}
    title={target?.category ? 'Edit category' : 'New category'}
    description={
      scopeOf(target) === 'us' ? 'Shared: you both see it in Us.' : 'Only you see it, in Mine.'
    }
  >
    {target !== null && (
      <CategoryForm key={target.category?.id ?? 'new'} target={target} onDone={onClose} />
    )}
  </Sheet>
)
