'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, toCents } from '../../domain/money-amount.entity'
import type { Pot } from '../../domain/money-pot.entity'
import { useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'

/** The pot being edited, `'new'` for a new one, or null when the sheet is closed. */
export type PotSheetTarget = Pot | 'new' | null

type MoneyPotSheetProps = { target: PotSheetTarget; onClose: () => void }

/** Sets up something the two of you are saving towards, with a target and an optional date. */
export const MoneyPotSheet = ({ target, onClose }: MoneyPotSheetProps) => {
  const { run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const editing = target === 'new' ? null : target

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const read = (name: string) => String(form.get(name) ?? '')
    const targetCents = toCents(read('target'))
    if (read('name').trim() === '') return setError('Give the pot a name.')
    if (targetCents === null || targetCents <= 0) return setError('Enter a target above $0.')
    const result = await once(() =>
      run(
        (app) =>
          app.savePot({
            id: editing?.id ?? null,
            name: read('name'),
            targetCents,
            targetOn: read('targetOn') || null,
          }),
        'Pot saved',
      ),
    )
    if (result?.ok) close()
  }

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={editing ? 'Edit pot' : 'New pot'}
      description="Something you are both saving for. It tracks money; it does not hold it."
    >
      {target !== null && (
        <form key={editing?.id ?? 'new'} onSubmit={save} className="flex flex-col gap-3">
          <MoneyField label="Saving for">
            <Input name="name" defaultValue={editing?.name ?? ''} autoComplete="off" />
          </MoneyField>
          <div className="flex gap-3">
            <MoneyField label="Target">
              <Input
                name="target"
                inputMode="decimal"
                placeholder="0.00"
                defaultValue={editing ? centsToInput(editing.targetCents) : ''}
              />
            </MoneyField>
            <MoneyField label="By (optional)">
              <Input name="targetOn" type="date" defaultValue={editing?.targetOn ?? ''} />
            </MoneyField>
          </div>
          <MoneyFormError message={error} />
          <Button type="submit" size="block" disabled={isBusy}>
            Save pot
          </Button>
        </form>
      )}
    </Sheet>
  )
}
