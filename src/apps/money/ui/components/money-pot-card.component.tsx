'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { formatMoney, toCents } from '../../domain/money-amount.entity'
import { dayLabel, toDayKey } from '../../domain/money-month.entity'
import type { Pot, PotProgress } from '../../domain/money-pot.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'

type MoneyPotCardProps = { pot: Pot; progress: PotProgress; onEdit: (pot: Pot) => void }

const yearOf = (dayKey: string) => dayKey.slice(0, 4)

/** One savings pot: how far along it is, who put what in, and what each month needs. */
export const MoneyPotCard = ({ pot, progress, onEdit }: MoneyPotCardProps) => {
  const { today, run } = useMoneyStore()
  const { isBusy, once } = useOneAtATime()
  const { me, partner, nameOf } = useMoneyNames()
  const [isAdding, setIsAdding] = useState(false)
  const [error, setError] = useState('')

  const closeAdding = () => {
    setError('')
    setIsAdding(false)
  }

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const amount = toCents(String(form.get('amount') ?? ''))
    if (amount === null || amount <= 0) return setError('Enter an amount above $0.')
    const isTakingOut = form.get('direction') === 'out'
    const result = await once(() =>
      run(
        (app) =>
          app.addToPot({
            potId: pot.id,
            amountCents: isTakingOut ? -amount : amount,
            addedOn: toDayKey(today),
            note: null,
          }),
        isTakingOut ? `Took ${formatMoney(amount)} out` : `Added ${formatMoney(amount)}`,
      ),
    )
    if (result?.ok) closeAdding()
  }

  const by = pot.targetOn ? ` · ${dayLabel(pot.targetOn)} ${yearOf(pot.targetOn)}` : ''
  const people = [me, ...(partner ? [partner] : [])]
  const savedBy = (personId: string) => formatMoney(progress.savedBy.get(personId) ?? 0)
  const shares = people.map(({ id }) => `${nameOf(id)} ${savedBy(id)}`)
  let perMonth = ''
  if (progress.monthlyNeededCents !== null && progress.remainingCents > 0) {
    perMonth = ` · ${formatMoney(progress.monthlyNeededCents)} a month to get there`
  }

  return (
    <section
      aria-label={`${pot.name} pot`}
      className="flex flex-col gap-3 rounded-lg bg-(--money-feature) p-4 text-(--money-feature-foreground)"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">
          {pot.name} pot
          <span className="font-normal text-(--money-feature-muted)">{by}</span>
        </h3>
        <button
          type="button"
          className="text-sm text-(--money-feature-muted) underline"
          onClick={() => onEdit(pot)}
        >
          Edit
        </button>
      </div>
      <p className="text-2xl font-semibold">
        {formatMoney(progress.savedCents)}
        <span className="text-base font-normal text-(--money-feature-muted)">
          {' '}
          of {formatMoney(pot.targetCents)}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label={`${pot.name} saved`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        className="h-2 overflow-hidden rounded-full bg-(--money-feature-track)"
      >
        <div
          className="h-full rounded-full bg-(--money-feature-bar)"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <p className="text-sm text-(--money-feature-muted)">
        {shares.join(' · ')}
        {perMonth}
      </p>
      <Button variant="secondary" onClick={() => setIsAdding(true)}>
        Add money
      </Button>
      <Sheet
        open={isAdding}
        onOpenChange={(isOpen) => !isOpen && closeAdding()}
        title={`${pot.name} pot`}
        description="Record money you moved into your savings, or took out."
      >
        {isAdding && (
          <form onSubmit={add} className="flex flex-col gap-3">
            <MoneyField label="Amount">
              <Input name="amount" inputMode="decimal" placeholder="0.00" />
            </MoneyField>
            <fieldset className="flex gap-4 text-sm">
              <legend className="sr-only">In or out</legend>
              <label className="flex items-center gap-2">
                <input type="radio" name="direction" value="in" defaultChecked /> Put in
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="direction" value="out" /> Take out
              </label>
            </fieldset>
            <MoneyFormError message={error} />
            <Button type="submit" size="block" disabled={isBusy}>
              Save
            </Button>
          </form>
        )}
      </Sheet>
    </section>
  )
}
