'use client'

import type { ReactNode } from 'react'
import { Card } from '@/lib/ui/card'
import { SHARED_ITEM_LABELS, SHARED_ITEMS } from '../../domain/fitness-friend-sharing.entity'
import type { Sharing } from '../hooks/use-fitness-sharing.hook'

type SwitchRowProps = {
  title: string
  about: ReactNode
  isOn: boolean
  isDisabled: boolean
  onChange: (isOn: boolean) => void
}

const SwitchRow = ({ title, about, isOn, isDisabled, onChange }: SwitchRowProps) => (
  <label className="flex min-h-14 items-center justify-between gap-4 py-2.5">
    <span className="flex flex-col">
      <span className="font-medium">{title}</span>
      <span className="type-caption">{about}</span>
    </span>
    <input
      type="checkbox"
      role="switch"
      aria-label={title}
      checked={isOn}
      disabled={isDisabled}
      onChange={(event) => onChange(event.target.checked)}
      // The dark lime: with the light one, browsers draw a switch that is off as a black box.
      className="size-5 shrink-0 accent-(--fitness-accent-text)"
    />
  </label>
)

/** A switch for each thing friends can see, and one that pauses all of it. */
export const FriendSharingCard = ({ sharing: app }: { sharing: Sharing }) => {
  const { sharing, isBusy, setItem, setPaused } = app
  return (
    <section aria-label="What friends see of me" className="flex flex-col gap-2">
      <h2 className="type-heading">What friends see of me</h2>
      <p className="type-caption">
        Your first name and what is on below, for today only. Never your weight, injuries, soreness,
        notes or meals.
      </p>
      <Card isDense className="flex flex-col divide-y px-4">
        {SHARED_ITEMS.map((item) => (
          <SwitchRow
            key={item}
            {...SHARED_ITEM_LABELS[item]}
            isOn={sharing.items.includes(item)}
            isDisabled={isBusy}
            onChange={(isOn) => void setItem(item, isOn)}
          />
        ))}
        <SwitchRow
          title="Pause sharing"
          about="Friends see “not sharing right now” until you turn this off"
          isOn={sharing.isPaused}
          isDisabled={isBusy}
          onChange={(isPaused) => void setPaused(isPaused)}
        />
      </Card>
    </section>
  )
}
