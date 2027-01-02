'use client'

import { useEffect, useId, useState } from 'react'
import { Button } from '@/lib/ui/button'
import { placeLine, unsureLine } from '../../domain/pins-place-line.entity'
import type { Place } from '../../domain/pins-place.entity'
import { coverOf, type ShownStill } from '../../domain/pins-still.entity'
import type { Link } from '../../domain/pins-link.entity'
import { usePinsDecide } from '../hooks/use-pins-decide.hook'
import { usePinsPlaceForm } from '../hooks/use-pins-place-form.hook'
import { PinsTextButton } from './pins-page.component'
import { PinsPhoto } from './pins-photo.component'
import { PinsPlaceForm } from './pins-place-form.component'
import { PinsStillPicker } from './pins-still-picker.component'

type PinsNewRowProps = {
  place: Place
  stills: readonly ShownStill[]
  links: readonly Link[]
  /** Told when there is something typed and not saved, so nothing approves over it. */
  onDirty: (placeId: string, isDirty: boolean) => void
}

/** A place that waits: approve it as it is, or tap it to check its photos and every field. */
export const PinsNewRow = ({ place, stills, links, onDirty }: PinsNewRowProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const detailsId = useId()
  const state = usePinsPlaceForm(place)
  const decide = usePinsDecide()
  const { isDirty, isBusy, save } = state
  const own = stills.filter((still) => still.placeId === place.id)
  const unsure = unsureLine(place)

  useEffect(() => {
    onDirty(place.id, isDirty)
    return () => onDirty(place.id, false)
  }, [isDirty, onDirty, place.id])

  // What was typed is part of what is approved, so it is saved first.
  const approve = async () => {
    const saved = await save()
    if (saved) await decide([saved], 'approved')
    else setIsOpen(true)
  }

  return (
    <li className="border-b py-4">
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={detailsId}
          onClick={() => setIsOpen((now) => !now)}
          className="flex min-w-0 flex-1 items-center gap-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <PinsPhoto src={coverOf(place, own)?.src} className="h-24 w-[4.5rem] shrink-0" />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="font-(family-name:--pins-serif) text-2xl leading-tight font-light wrap-anywhere">
              {place.name}
            </span>
            <span className="text-sm text-muted-foreground">{placeLine(place)}</span>
            {unsure && <span className="text-sm text-(--pins-unsure)">{unsure}</span>}
            {own.length === 0 && (
              <span className="text-sm text-muted-foreground">No photos yet</span>
            )}
          </span>
        </button>
        <Button
          variant="ghost"
          className="glass-fill border border-foreground"
          disabled={isBusy}
          aria-label={`Approve ${place.name}`}
          onClick={() => void approve()}
        >
          Approve
        </Button>
      </div>
      <div id={detailsId} hidden={!isOpen} className="pt-4">
        <PinsStillPicker place={place} stills={own} />
        <PinsPlaceForm place={place} state={state} />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 pt-4">
          {isDirty && (
            <Button disabled={isBusy} onClick={() => void save()}>
              Save changes
            </Button>
          )}
          <PinsTextButton
            className="my-0 self-center"
            onClick={() => void decide([place], 'rejected')}
          >
            Reject
          </PinsTextButton>
          {links.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center text-[15px] underline decoration-1 underline-offset-4"
            >
              {link.postedBy ? `@${link.postedBy.replace(/^@/, '')}` : 'The post'}
            </a>
          ))}
        </div>
      </div>
    </li>
  )
}
