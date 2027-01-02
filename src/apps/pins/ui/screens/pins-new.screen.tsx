'use client'

import { useCallback, useState } from 'react'
import { PinsNewRow } from '../components/pins-new-row.component'
import { PinsPage, PinsTextButton, PinsTitle } from '../components/pins-page.component'
import { usePinsDecide } from '../hooks/use-pins-decide.hook'
import { usePinsStore } from '../hooks/use-pins-store.hook'

/** Everything Claude saved that nobody has looked at yet, newest first. */
export const PinsNewScreen = () => {
  const { data } = usePinsStore()
  const decide = usePinsDecide()
  const [dirty, setDirty] = useState<ReadonlySet<string>>(new Set())
  const waiting = data.places
    .filter(({ status }) => status === 'waiting')
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt))

  const onDirty = useCallback((placeId: string, isDirty: boolean) => {
    setDirty((now) => {
      if (now.has(placeId) === isDirty) return now
      const next = new Set(now)
      if (isDirty) next.add(placeId)
      else next.delete(placeId)
      return next
    })
  }, [])
  const unsaved = waiting.find(({ id }) => dirty.has(id))

  return (
    <PinsPage>
      <header className="flex items-end justify-between gap-4 border-b pb-3">
        <PinsTitle>New</PinsTitle>
        {waiting.length > 1 && (
          <PinsTextButton
            className="self-end"
            disabled={unsaved !== undefined}
            onClick={() => void decide(waiting, 'approved')}
          >
            {`Approve all ${waiting.length}`}
          </PinsTextButton>
        )}
      </header>
      {unsaved && waiting.length > 1 && (
        <p className="pt-3 text-sm text-muted-foreground">
          {`Save your changes to ${unsaved.name} before approving all.`}
        </p>
      )}
      {waiting.length === 0 ? (
        <div className="flex flex-col gap-2 pt-10">
          <PinsTitle level={2}>Nothing waiting</PinsTitle>
          <p className="text-muted-foreground">
            Send Claude a reel, and the place comes here with a few photos to choose from.
          </p>
        </div>
      ) : (
        <ul>
          {waiting.map((place) => (
            <PinsNewRow
              key={place.id}
              place={place}
              stills={data.stills}
              links={data.links.filter(({ placeId }) => placeId === place.id)}
              onDirty={onDirty}
            />
          ))}
        </ul>
      )}
    </PinsPage>
  )
}
