'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, toCents } from '../../domain/money-amount.entity'
import type { MoneyCategory } from '../../domain/money-category.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'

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

/** Renames a category or sets its monthly budget. Mine's are yours; Us's are shared. */
export const MoneyCategorySheet = ({ target, onClose }: MoneyCategorySheetProps) => {
  const { run } = useMoneyStore()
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
    const result = await once(() =>
      run(
        (app) =>
          app.saveCategory({ id: category?.id ?? null, scope, name, monthlyBudgetCents: budget }),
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
