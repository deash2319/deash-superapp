'use client'

import { ArrowLeftRightIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { formatDay } from '../../domain/aligner-day.entity'
import {
  fromTakenOn,
  photoPathsOf,
  toTakenOn,
  type PhotoCheckin,
} from '../../domain/aligner-photo-checkin.entity'
import { weekOfTreatment } from '../../domain/aligner-treatment.entity'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { EmptyState } from '@/lib/ui/states'
import {
  AlignerCheckinSheet,
  type CheckinSheetTarget,
} from '../components/aligner-checkin-sheet.component'
import { AlignerPhotoStrip } from '../components/aligner-photo-strip.component'
import { AlignerTitle } from '../components/aligner-title.component'
import { useAlignerNow } from '../hooks/use-aligner-now.hook'
import { useAlignerPhotoUrls, useAlignerTreatment } from '../hooks/use-aligner-store.hook'

/** This week's check-in at the top, then every earlier week, newest first. */
export const AlignerPhotosScreen = () => {
  const { treatment, checkins, isReadOnly } = useAlignerTreatment()
  // Photos are signed when this screen shows them, never when the app opens.
  const photoUrls = useAlignerPhotoUrls(photoPathsOf(checkins))
  const now = useAlignerNow()
  const [sheet, setSheet] = useState<CheckinSheetTarget | null>(null)

  const weekOf = (checkin: PhotoCheckin) => weekOfTreatment(treatment, fromTakenOn(checkin.takenOn))
  const thisWeek = weekOfTreatment(treatment, now)
  const current = checkins.find((checkin) => weekOf(checkin) === thisWeek)
  const past = checkins.filter((checkin) => checkin !== current)

  const open = (checkin: PhotoCheckin | null, week: number) =>
    setSheet({ checkin, takenOn: checkin?.takenOn ?? toTakenOn(now), title: `Week ${week}` })

  return (
    <div className="flex flex-col gap-6">
      <AlignerTitle
        title="Photos"
        subtitle="One set a week to see the change"
        canOpenSettings={!isReadOnly}
      />

      <Card as="section" className="border p-4" aria-label="This week">
        <div className="flex items-center justify-between gap-2">
          <h2 className="type-heading">Week {thisWeek}</h2>
          {current && !isReadOnly && (
            <Button variant="ghost" onClick={() => open(current, thisWeek)}>
              Edit
            </Button>
          )}
        </div>
        {current && <AlignerPhotoStrip checkin={current} photoUrls={photoUrls} />}
        {!current && isReadOnly && <p className="mt-2 type-caption">No photos yet this week.</p>}
        {!current && !isReadOnly && (
          <Button size="block" className="mt-2" onClick={() => open(null, thisWeek)}>
            Take this week&apos;s photos
          </Button>
        )}
      </Card>

      <section aria-label="Past weeks" className="flex flex-col gap-3">
        {/* Compare sits in this heading so it stays in one place however many weeks there are. */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="type-heading">Past weeks</h2>
          {checkins.length >= 2 && (
            <Button asChild variant="ghost" className="glass-fill text-(--aligner-link)">
              <Link href="/aligner/photos/compare">
                <ArrowLeftRightIcon aria-hidden />
                Compare
              </Link>
            </Button>
          )}
        </div>
        {past.length === 0 && <EmptyState title="No earlier photos yet" />}
        {past.map((checkin) => {
          const details = (
            <>
              <span className="font-bold">Week {weekOf(checkin)}</span>{' '}
              <span className="type-caption">{formatDay(fromTakenOn(checkin.takenOn))}</span>
              {checkin.note && <span className="mt-1 block type-caption">{checkin.note}</span>}
              <AlignerPhotoStrip checkin={checkin} photoUrls={photoUrls} />
            </>
          )
          return isReadOnly ? (
            <Card as="article" key={checkin.id} className="border p-4">
              {details}
            </Card>
          ) : (
            <Card
              as="button"
              key={checkin.id}
              type="button"
              onClick={() => open(checkin, weekOf(checkin))}
              className="border p-4 text-left"
            >
              {details}
            </Card>
          )
        })}
      </section>

      {!isReadOnly && <AlignerCheckinSheet target={sheet} onClose={() => setSheet(null)} />}
    </div>
  )
}
