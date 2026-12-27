'use client'

import { Trash2Icon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { centsToInput, formatMoney, toCents } from '../../domain/money-amount.entity'
import { dayLabel } from '../../domain/money-month.entity'
import type { Pot, PotContribution } from '../../domain/money-pot.entity'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyField, MoneyFormError } from './money-form.component'

/** The pot being edited, `'new'` for a new one, or null when the sheet is closed. */
export type PotSheetTarget = Pot | 'new' | null

type MoneyPotSheetProps = { target: PotSheetTarget; onClose: () => void }

/** How many of the newest moves the sheet lists; a mistake is nearly always a recent one. */
const MOVES_SHOWN = 10

/**
 * Sets up something the two of you are saving towards, with a target and an optional date. Open on a pot, it also
 * lists what went in and out, so a mistake can be removed, and can delete the pot.
 */
export const MoneyPotSheet = ({ target, onClose }: MoneyPotSheetProps) => {
  const { data, run } = useMoneyStore()
  const { nameOf } = useMoneyNames()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const editing = target === 'new' ? null : target
  const moves = data.pots.find(({ pot }) => pot.id === editing?.id)?.contributions ?? []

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

  const moveLine = ({ addedOn, memberId, amountCents }: PotContribution) => {
    const direction = amountCents < 0 ? 'took out' : 'put in'
    return `${dayLabel(addedOn)}: ${nameOf(memberId)} ${direction} ${formatMoney(Math.abs(amountCents), { exact: true })}`
  }

  const removeMove = async (move: PotContribution) => {
    if (!window.confirm(`Remove "${moveLine(move)}" from this pot?`)) return
    await once(() => run((app) => app.deletePotContribution(move.id), 'Removed'))
  }

  const removePot = async () => {
    if (!editing) return
    const question = `Delete the ${editing.name} pot, and the record of what went into it, for both of you?`
    if (!window.confirm(question)) return
    const result = await once(() => run((app) => app.deletePot(editing.id), 'Pot deleted'))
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
          {moves.length > 0 && (
            <section aria-labelledby="money-pot-moves" className="flex flex-col gap-1">
              <h3 id="money-pot-moves" className="font-medium">
                In and out
              </h3>
              <ul className="flex flex-col text-sm">
                {moves.slice(0, MOVES_SHOWN).map((move) => (
                  <li key={move.id} className="flex items-center justify-between gap-2">
                    <span>{moveLine(move)}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${moveLine(move)}`}
                      disabled={isBusy}
                      onClick={() => removeMove(move)}
                    >
                      <Trash2Icon aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
              {moves.length > MOVES_SHOWN && (
                <p className="type-caption">The newest {MOVES_SHOWN} are listed.</p>
              )}
            </section>
          )}
          {editing && (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={isBusy}
              onClick={removePot}
            >
              Delete pot
            </Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
