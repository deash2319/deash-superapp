'use client'

import { Trash2Icon } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { MoneyCard } from '../../domain/money-card.entity'
import {
  formatMccRange,
  MCC_LIST_LABELS,
  MCC_LISTS,
  MCC_NOTE_MAX,
  MCC_RANGES_MAX,
  mccName,
  parseMccRanges,
  type MccList,
  type MccRule,
} from '../../domain/money-mcc.entity'
import { useMoneyCards } from '../hooks/use-money-cards.hook'
import { MoneyField, MoneyFormError } from './money-form.component'

type MoneyMccListsProps = {
  card: MoneyCard
  rules: readonly MccRule[]
  /** Only the card's holder adds or removes codes. */
  canEdit: boolean
}

const ruleWords = (rule: MccRule) => {
  const name = rule.from === rule.to ? mccName(rule.from) : null
  const label = rule.note ?? name
  return label ? `${formatMccRange(rule)} · ${label}` : formatMccRange(rule)
}

/** A card's whitelist and blacklist of MCCs, with a way for its holder to add and remove codes. */
export const MoneyMccLists = ({ card, rules, canEdit }: MoneyMccListsProps) => {
  const { run } = useMoneyCards()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const formId = useId()

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const list = String(form.get('list') ?? 'earns') as MccList
    const note = String(form.get('note') ?? '').trim()
    const ranges = parseMccRanges(String(form.get('codes') ?? ''))
    if (!ranges) {
      return setError(
        'Type four-digit codes, such as 5812, or a run such as 5811-5814, separated by commas.',
      )
    }
    if (ranges.length > MCC_RANGES_MAX) return setError(`Add at most ${MCC_RANGES_MAX} at a time.`)
    if (note.length > MCC_NOTE_MAX) return setError(`Keep the note under ${MCC_NOTE_MAX} letters.`)
    setError('')
    const result = await once(() =>
      run(
        (app) => app.addMccRules({ cardId: card.id, list, ranges, note: note || null }),
        (added) =>
          added === 0 ? 'Those codes were already on the list' : `Added ${added} to the list`,
      ),
    )
    if (result?.ok) formElement.reset()
  }

  const remove = async (rule: MccRule) => {
    if (!window.confirm(`Take ${formatMccRange(rule)} off this card's list?`)) return
    await once(() => run((app) => app.deleteMccRule(rule.id), 'Taken off the list'))
  }

  return (
    <section aria-labelledby={`${formId}-heading`} className="flex flex-col gap-3">
      <h3 id={`${formId}-heading`} className="font-medium">
        MCC lists
      </h3>
      {MCC_LISTS.map((list) => {
        const onList = rules.filter((rule) => rule.list === list)
        return (
          <div key={list} className="flex flex-col gap-1">
            <h4 className="type-caption">{MCC_LIST_LABELS[list]}</h4>
            {onList.length === 0 ? (
              <p className="text-sm">None yet.</p>
            ) : (
              <ul className="flex flex-col text-sm">
                {onList.map((rule) => (
                  <li key={rule.id} className="flex min-h-11 items-center justify-between gap-2">
                    <span>{ruleWords(rule)}</span>
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Take ${formatMccRange(rule)} off ${MCC_LIST_LABELS[list]}`}
                        disabled={isBusy}
                        onClick={() => remove(rule)}
                      >
                        <Trash2Icon aria-hidden />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
      {canEdit && (
        <form onSubmit={add} className="flex flex-col gap-3" aria-label="Add codes">
          <MoneyField label="List">
            <Select name="list" defaultValue="earns" className="h-11">
              {MCC_LISTS.map((list) => (
                <option key={list} value={list}>
                  {MCC_LIST_LABELS[list]}
                </option>
              ))}
            </Select>
          </MoneyField>
          <MoneyField label="Codes">
            <Input
              name="codes"
              inputMode="numeric"
              autoComplete="off"
              placeholder="5811-5814, 5499"
            />
          </MoneyField>
          <MoneyField label="Note (optional)">
            <Input name="note" autoComplete="off" placeholder="Dining, 4 miles a dollar" />
          </MoneyField>
          <MoneyFormError message={error} />
          <Button type="submit" variant="secondary" disabled={isBusy}>
            Add codes
          </Button>
        </form>
      )}
    </section>
  )
}
