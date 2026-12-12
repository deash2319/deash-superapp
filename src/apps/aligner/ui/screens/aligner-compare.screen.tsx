'use client'

import { ChevronLeftIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { PHOTO_ANGLES } from '../../domain/aligner.constants'
import { fromTakenOn, type PhotoAngle } from '../../domain/aligner-photo-checkin.entity'
import { weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { Button } from '@/lib/ui/button'
import { EmptyState } from '@/lib/ui/states'
import { AlignerPhoto } from '../components/aligner-photo.component'
import { angleLabel } from '../components/aligner-photo-strip.component'
import { useAlignerTreatment } from '../hooks/use-aligner-store.hook'

const selectClass =
  'h-12 w-full rounded-md border border-input bg-background px-3 text-base text-foreground'

/** Two weeks side by side for one angle; starts with the first and the latest week. */
export const AlignerCompareScreen = () => {
  const { treatment, checkins, photoUrls } = useAlignerTreatment()
  const [angle, setAngle] = useState<PhotoAngle>('front')
  const [earlierId, setEarlierId] = useState(checkins.at(-1)?.id)
  const [laterId, setLaterId] = useState(checkins[0]?.id)

  const label = (takenOn: string) => `Week ${weekOfTreatment(treatment, fromTakenOn(takenOn))}`
  const photoFor = (id: string | undefined) => {
    const path = checkins.find((checkin) => checkin.id === id)?.photos[angle]
    return path ? photoUrls[path] : undefined
  }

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
  ]

  return (
    <div className="flex flex-col gap-6">
      {back}
      <h1 className="type-title">Compare</h1>
      <div role="group" aria-label="Angle" className="flex gap-2">
        {PHOTO_ANGLES.map((item) => (
          <Button
            key={item}
            variant={item === angle ? 'primary' : 'secondary'}
            aria-pressed={item === angle}
            className="flex-1"
            onClick={() => setAngle(item)}
          >
            {angleLabel(item)}
          </Button>
        ))}
      </div>
      <div className="flex gap-3">
        {sides.map((side) => (
          <div key={side.name} className="flex min-w-0 flex-1 flex-col gap-2">
            <select
              aria-label={side.name}
              value={side.id}
              onChange={(event) => side.set(event.target.value)}
              className={selectClass}
            >
              {checkins.map((checkin) => (
                <option key={checkin.id} value={checkin.id}>
                  {label(checkin.takenOn)}
                </option>
              ))}
            </select>
            <AlignerPhoto src={photoFor(side.id)} label="No photo" className="h-64" />
          </div>
        ))}
      </div>
    </div>
  )
}
