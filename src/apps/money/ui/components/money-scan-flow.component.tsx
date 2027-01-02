'use client'

import { useState } from 'react'
import { Button } from '@/lib/ui/button'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import type { Scan } from '../../domain/money-scan.entity'
import { isDayKey } from '../../domain/money-month.entity'
import {
  readScan,
  withoutThere,
  withThere,
  type ScanForm,
} from '../../domain/money-scan-form.entity'
import { friendsFromTyped, type TypedFriend } from '../../domain/money-typed-friend.entity'
import type { MoneyError } from '../../domain/money.constants'
import type { ScanBills } from '../../server/money.container'
import { useBillPeople } from '../hooks/use-money-bill-people.hook'
import { useMoneyNames, useMoneyStore } from '../hooks/use-money-store.hook'
import { MoneyFormError } from './money-form.component'
import { MoneyPageHeader } from './money-page-header.component'
import { MoneyScanCheck } from './money-scan-check.component'
import { MoneyScanTags } from './money-scan-tags.component'
import { MoneyStickyAction } from './money-sticky-action.component'
import { MoneyWhoWasThere } from './money-who-was-there.component'

type MoneyScanFlowProps = {
  /** Made before the first save, so sending it again never adds the receipt twice. */
  id: string
  initial: ScanForm
  /** The receipt as it was opened, for an edit; null for a new one. */
  seen: Scan | null
  back: { label: string } & ({ href: string } | { onPress: () => void })
  onSaved: (bills: ScanBills, description: string) => void
  onRefused?: (error: MoneyError) => void
  /** Given for a saved receipt. */
  onDelete?: () => void
}

/** A receipt in two steps: check it and say who was there, then tap who had what. */
export const MoneyScanFlow = ({
  id,
  initial,
  seen,
  back,
  onSaved,
  onRefused,
  onDelete,
}: MoneyScanFlowProps) => {
  const { data, today, run } = useMoneyStore()
  const { me, partner } = useMoneyNames()
  const { isBusy, once } = useOneAtATime()
  const [form, setForm] = useState(initial)
  const [step, setStep] = useState<'start' | 'check' | 'tags'>('start')
  const [typed, setTyped] = useState<readonly TypedFriend[]>([])
  const [typing, setTyping] = useState<string | null>(null)
  const [error, setError] = useState('')

  const saved = data.friends.friends
  const everyone = [...saved, ...(friendsFromTyped(typed, saved, today) ?? [])]
  // Removed friends show only on the receipts they are on already.
  const wasOn = [...initial.present, initial.payer.id]
  const shown = everyone.filter((friend) => !friend.isRemoved || wasOn.includes(friend.id))
  const people = useBillPeople(shown)
  const members = [me.id, ...(partner ? [partner.id] : [])]
  const reading = readScan(form, members)

  const change = (next: ScanForm) => {
    setError('')
    setForm(next)
  }

  const goOn = () => {
    if (typing?.trim()) return setError(`Tap Add to put ${typing.trim()} on the receipt first.`)
    if (!isDayKey(form.spentOn)) return setError('Pick the day it was.')
    // Who had what comes next, so only that may still be missing.
    const everyoneHadAll = {
      ...form,
      lines: form.lines.map((line) => ({ ...line, had: form.present })),
    }
    const ready = readScan(everyoneHadAll, members)
    if (!ready.ok) return setError(ready.message)
    setError('')
    setStep('tags')
    window.scrollTo({ top: 0 })
  }

  const save = async () => {
    if (!reading.ok) return
    const { bill } = reading
    const isOn = (friendId: string) => [...bill.present, bill.payer.id].includes(friendId)
    const result = await once(() =>
      run((app) =>
        app.saveScan({
          ...bill,
          id,
          isNew: seen === null,
          spentOn: form.spentOn,
          description: form.description,
          items: bill.items.map(({ id: itemId, name, amountCents, had }) => ({
            id: itemId,
            name,
            amountCents,
            had,
          })),
          newFriends: typed.filter((friend) => isOn(friend.id)),
          seen,
        }),
      ),
    )
    if (result?.ok) onSaved(result.value, form.description.trim())
    else if (result) onRefused?.(result.error)
  }

  if (step === 'tags') {
    return (
      <div className="flex flex-col gap-4">
        <MoneyPageHeader
          key="tags"
          title="Who had what"
          isNextStep
          back={{ label: 'the items', onPress: () => setStep('check') }}
        />
        <MoneyScanTags form={form} onChange={change} people={people} reading={reading} />
        <MoneyStickyAction>
          <Button size="block" disabled={isBusy || !reading.ok} onClick={save}>
            Save
          </Button>
        </MoneyStickyAction>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <MoneyPageHeader
        key="check"
        title={seen ? 'Receipt' : 'New receipt'}
        back={back}
        isNextStep={step === 'check'}
      />
      <MoneyScanCheck
        form={form}
        onChange={change}
        people={people}
        whoWasThere={
          <MoneyWhoWasThere
            label="Who was there"
            people={people}
            present={form.present}
            onToggle={(personId) =>
              change(
                form.present.includes(personId)
                  ? withoutThere(form, personId)
                  : withThere(form, [personId]),
              )
            }
            groups={data.friends.groups}
            onAddGroup={(friendIds) => change(withThere(form, friendIds))}
            friends={shown}
            newFriendLabel="Friend"
            typing={typing}
            onTyping={setTyping}
            onNewFriend={(friend) => {
              setTyped([...typed, friend])
              change(withThere(form, [friend.id]))
            }}
          />
        }
      />
      {onDelete && (
        <Button variant="ghost" className="text-destructive" disabled={isBusy} onClick={onDelete}>
          Delete receipt
        </Button>
      )}
      <MoneyFormError message={error} />
      <MoneyStickyAction>
        <Button size="block" onClick={goOn}>
          Next: who had what
        </Button>
      </MoneyStickyAction>
    </div>
  )
}
