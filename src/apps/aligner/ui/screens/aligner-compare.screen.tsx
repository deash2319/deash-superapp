'use client'

import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { PHOTO_ANGLES } from '../../domain/aligner.constants'
import { formatDay } from '../../domain/aligner-day.entity'
import {
  fromTakenOn,
  photoPathsOf,
  type PhotoCheckin,
} from '../../domain/aligner-photo-checkin.entity'
import { weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { EmptyState } from '@/lib/ui/states'
import { AlignerAiCompare } from '../components/aligner-ai-compare.component'
import { AlignerPhoto } from '../components/aligner-photo.component'
import { angleLabel } from '../components/aligner-photo-strip.component'
import { useAlignerPhotoUrls, useAlignerTreatment } from '../hooks/use-aligner-store.hook'

const selectClass =
  'h-12 w-full rounded-md border border-input bg-background px-3 text-base text-foreground'

/** A photo opened full width: its address and what it shows. */
type Enlarged = { src: string; title: string }

/**
 * Two weeks side by side, earlier on the left and later on the right, with every angle in its
 * own row so each pair lines up, and the AI's reading of how the teeth changed underneath.
 * Starts with the first and the latest week.
 */
export const AlignerCompareScreen = () => {
  const { treatment, checkins } = useAlignerTreatment()
  const [earlierId, setEarlierId] = useState(checkins.at(-1)?.id)
  const [laterId, setLaterId] = useState(checkins[0]?.id)
  const [enlarged, setEnlarged] = useState<Enlarged | null>(null)
  // Only the two weeks on screen are signed, and only once they show.
  const photoUrls = useAlignerPhotoUrls(
    photoPathsOf(checkins.filter((checkin) => checkin.id === earlierId || checkin.id === laterId)),
  )

  const weekLabel = (checkin: PhotoCheckin) =>
    `Week ${weekOfTreatment(treatment, fromTakenOn(checkin.takenOn))}`

  const back = (
    <Button asChild variant="ghost" className="self-start text-(--aligner-link)">
      <Link href="/aligner/photos">
        <ChevronLeftIcon aria-hidden />
        Photos
      </Link>
    </Button>
  )

  if (checkins.length < 2) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <EmptyState title="Two weeks of photos are needed to compare" />
      </div>
    )
  }

  const sides = [
    { name: 'Earlier week', id: earlierId, set: setEarlierId },
    { name: 'Later week', id: laterId, set: setLaterId },
  ].map((side) => ({ ...side, checkin: checkins.find((checkin) => checkin.id === side.id) }))

  return (
    <div className="flex flex-col gap-6">
      {back}
      <h1 className="type-title">Compare</h1>
      <div className="flex gap-3">
        {sides.map((side) => (
          <div key={side.name} className="flex min-w-0 flex-1 flex-col gap-1">
            <select
              aria-label={side.name}
              value={side.id}
              onChange={(event) => side.set(event.target.value)}
              className={selectClass}
            >
              {checkins.map((checkin) => (
                <option key={checkin.id} value={checkin.id}>
                  {weekLabel(checkin)}
                </option>
              ))}
            </select>
            {side.checkin && (
              <span className="type-caption">{formatDay(fromTakenOn(side.checkin.takenOn))}</span>
            )}
          </div>
        ))}
      </div>

      {PHOTO_ANGLES.map((angle) => (
        <section key={angle} aria-label={angleLabel(angle)} className="flex flex-col gap-2">
          <h2 className="type-heading">{angleLabel(angle)}</h2>
          {/* A row, so each photo's width comes from sharing it and its height from the ratio. */}
          <div className="flex gap-3">
            {sides.map((side) => {
              const path = side.checkin?.photos[angle]
              const src = path ? photoUrls[path] : undefined
              const title = side.checkin
                ? `${weekLabel(side.checkin)}, ${angleLabel(angle).toLowerCase()}`
                : angleLabel(angle)
              return src ? (
                <button
                  key={side.name}
                  type="button"
                  aria-label={`Open ${title}`}
                  onClick={() => setEnlarged({ src, title })}
                  className="min-w-0 flex-1 rounded-lg"
                >
                  <AlignerPhoto src={src} label={title} className="aspect-square h-auto w-full" />
                </button>
              ) : (
                <AlignerPhoto
                  key={side.name}
                  src={undefined}
                  label="No photo"
                  className="aspect-square h-auto flex-1"
                />
              )
            })}
          </div>
        </section>
      ))}

      {earlierId && laterId && <AlignerAiCompare earlierId={earlierId} laterId={laterId} />}

      <Sheet
        open={enlarged !== null}
        onOpenChange={(isOpen) => !isOpen && setEnlarged(null)}
        title={enlarged?.title ?? 'Photo'}
      >
        {enlarged && (
          <AlignerPhoto
            src={enlarged.src}
            label={enlarged.title}
            fit="contain"
            className="h-[60dvh] w-full"
          />
        )}
      </Sheet>
    </div>
  )
}
