'use client'

import { useState } from 'react'
import { BodyMap, FEELING_PAINT } from '@/lib/body/body-map'
import { feelingOf, type BodyPart, type BodySide } from '@/lib/body/body-marks'
import { Button } from '@/lib/ui/button'
import { Card } from '@/lib/ui/card'
import { dayLabel } from '../../domain/fitness-day.entity'
import { isActiveInjury } from '../../domain/fitness-injury.entity'
import { bodyPartOf } from '../../domain/fitness-muscle.entity'
import { useFitnessBodyCheck } from '../hooks/use-fitness-body-check.hook'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { BodyCheckSheet } from './fitness-body-check-sheet.component'

/**
 * Asks how the body feels, once a day and never by notification. Folds to one line once today is
 * saved, so it can still be changed.
 */
export const BodyCheckCard = () => {
  const { data } = useFitnessStore()
  const now = useNow()
  const check = useFitnessBodyCheck()
  const [isOpen, setIsOpen] = useState(false)
  const last = data.bodyEntries[0]
  const hasDraft = check.isToday && check.marks.length > 0
  const open = () => {
    check.goToToday()
    setIsOpen(true)
  }
  // The small figures show what carries over by itself: injuries, and marks not saved yet.
  const paint = (part: BodyPart, side: BodySide) => {
    const isInjured = data.injuries.some(
      (injury) =>
        isActiveInjury(injury) &&
        bodyPartOf(injury.area) === part &&
        (injury.side === 'both' || injury.side === side),
    )
    const felt = (check.isToday && feelingOf(check.marks, part, side)) || (isInjured && 'hurts')
    return felt ? FEELING_PAINT[felt] : null
  }
  const isDone = check.isToday && !check.isNew

  return (
    <>
      {isDone ? (
        <Button variant="secondary" size="block" onClick={open}>
          How your body feels: saved today
        </Button>
      ) : (
        <Card
          as="section"
          aria-label="How does your body feel?"
          className="flex flex-col gap-3 rounded-xl p-4"
        >
          <div className="flex items-center gap-4">
            <div className="flex shrink-0">
              <BodyMap view="front" label="Your body, front" paint={paint} className="h-28" />
              <BodyMap view="back" label="Your body, back" paint={paint} className="h-28" />
            </div>
            <div>
              <h2 className="type-heading">How does your body feel?</h2>
              <p className="type-caption">
                {hasDraft
                  ? 'Marked, not saved yet.'
                  : last
                    ? `Last entry: ${dayLabel(new Date(`${last.feltOn}T12:00`), now)}`
                    : 'No entries yet.'}
              </p>
            </div>
          </div>
          <div className="grid auto-cols-fr grid-flow-col gap-2">
            {!hasDraft && (
              <Button
                variant="secondary"
                size="block"
                disabled={check.isSaving || !check.isToday}
                onClick={() => void check.save()}
              >
                All normal
              </Button>
            )}
            <Button size="block" onClick={open}>
              {hasDraft ? 'Carry on' : 'Mark it'}
            </Button>
          </div>
        </Card>
      )}
      <BodyCheckSheet check={check} open={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}
