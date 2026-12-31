'use client'

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import { BodyMap, FEELING_PAINT, FeelingSwatch } from '@/lib/body/body-map'
import {
  BODY_FEELING_LABELS,
  BODY_FEELINGS,
  feelingOf,
  isJoint,
  partName,
  type BodyFeeling,
  type BodyPart,
  type BodySide,
  type MarkSide,
} from '@/lib/body/body-marks'
import type { BodyView } from '@/lib/body/body-shapes'
import type { BodyCheck, HurtChoice } from '@/lib/body/use-body-check.hook'
import { Button } from '@/lib/ui/button'
import { Sheet } from '@/lib/ui/sheet'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { dayLabel, toDayKey } from '../../domain/fitness-day.entity'
import { injuryName, isOpenOn, type Injury } from '../../domain/fitness-injury.entity'
import { bodyPartOf } from '../../domain/fitness-muscle.entity'
import { useNow } from '../hooks/use-fitness-now.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { NotMedicalAdvice } from './fitness-not-medical.component'
import { Segments } from './fitness-segments.component'

const VIEWS = [
  ['front', 'Front'],
  ['back', 'Back'],
] as const
const SIDES = [
  ['right', 'Right'],
  ['both', 'Both'],
  ['left', 'Left'],
] as const
const CHOICES = [
  ['careful', 'Careful'],
  ['avoid', 'Avoid'],
  ['today', 'Only today'],
] as const satisfies readonly (readonly [HurtChoice, string])[]

const dayOf = (key: string) => new Date(`${key}T12:00`)

type BodyCheckSheetProps = { check: BodyCheck; open: boolean; onClose: () => void }

/**
 * How the body feels, on the phone: pick a feeling, then tap the muscles. Nothing is saved until
 * Save. What it means for training is worked out on the laptop, in Health.
 */
export const BodyCheckSheet = ({ check, open, onClose }: BodyCheckSheetProps) => {
  const { data, run } = useFitnessStore()
  const now = useNow()
  const [view, setView] = useState<BodyView>('front')
  const [sides, setSides] = useState<MarkSide>('both')
  const [feeling, setFeeling] = useState<BodyFeeling>('good_sore')
  const [said, setSaid] = useState('')

  const injuries = data.injuries.filter((injury) => isOpenOn(injury, check.day))
  const injuryAt = (part: BodyPart, side: MarkSide) =>
    injuries.find(
      (injury) =>
        bodyPartOf(injury.area) === part &&
        (injury.side === 'both' || side === 'both' || injury.side === side),
    )
  const feels = (part: BodyPart, side: BodySide) =>
    feelingOf(check.marks, part, side) ?? (injuryAt(part, side) ? 'hurts' : null)

  const pick = (part: BodyPart, tapped: BodySide) => {
    // A joint hurts on one side; both only when that is asked for.
    const side = isJoint(part) && sides === 'both' ? tapped : sides
    if (isJoint(part) && feeling !== 'hurts') {
      return setSaid(`${partName(part, side)}: a joint can only be marked with Hurts.`)
    }
    const isSame =
      side === 'both'
        ? (['left', 'right'] as const).every((one) => feelingOf(check.marks, part, one) === feeling)
        : feelingOf(check.marks, part, side) === feeling
    check.mark(part, side, isSame ? null : feeling)
    setSaid(
      `${partName(part, side)}: ${isSame ? 'normal' : BODY_FEELING_LABELS[feeling].toLowerCase()}`,
    )
  }

  const heal = async (injury: Injury) => {
    const save = (healedOn: string | null) =>
      run((app) => app.saveInjury({ id: injury.id, draft: { ...injury, healedOn } }))
    if (await save(toDayKey(now))) {
      toastWithUndo(`${injuryName(injury)} has healed`, () => void save(null))
    }
  }

  const newHurts = check.marks.filter(
    (mark) => mark.feeling === 'hurts' && !injuryAt(mark.part, mark.side),
  )
  const hasSomethingToSave = check.isNew || check.isChanged
  const saveLabel = !check.isNew
    ? 'Save changes'
    : check.marks.length > 0
      ? 'Save entry'
      : 'Save as all normal'

  const saveAndClose = async () => {
    if (await check.save()) onClose()
  }

  return (
    <Sheet open={open} onOpenChange={(isOpen) => !isOpen && onClose()} title="How it feels">
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous entry"
          disabled={!check.goBack}
          onClick={() => check.goBack?.()}
        >
          <ChevronLeftIcon />
        </Button>
        <p className="font-semibold" aria-live="polite">
          {dayLabel(dayOf(check.day), now)}
        </p>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next entry"
          disabled={!check.goForward}
          onClick={() => check.goForward?.()}
        >
          <ChevronRightIcon />
        </Button>
      </div>
      <div role="radiogroup" aria-label="Feeling" className="grid grid-cols-2 gap-2">
        {BODY_FEELINGS.map((one) => (
          <button
            key={one}
            type="button"
            role="radio"
            aria-checked={feeling === one}
            onClick={() => setFeeling(one)}
            className="flex h-11 items-center gap-2.5 rounded-md border bg-card px-3 text-left text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-checked:border-primary aria-checked:ring-1 aria-checked:ring-primary"
          >
            <FeelingSwatch feeling={one} />
            {BODY_FEELING_LABELS[one]}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Segments label="View" value={view} options={VIEWS} onChange={setView} />
        <Segments label="Side" value={sides} options={SIDES} onChange={setSides} />
      </div>
      <BodyMap
        view={view}
        label={`Your body from the ${view}. Tap a part to say it: ${BODY_FEELING_LABELS[feeling].toLowerCase()}`}
        paint={(part, side) => {
          const felt = feels(part, side)
          return felt && FEELING_PAINT[felt]
        }}
        describe={(part, side) => {
          const felt = feels(part, side)
          return felt ? BODY_FEELING_LABELS[felt].toLowerCase() : ''
        }}
        onPick={pick}
        className="mx-auto h-[38dvh] min-h-64 shrink-0 touch-manipulation select-none"
      />
      <p role="status" className="type-caption min-h-5 text-center">
        {said || 'Pick a feeling, then tap the muscles. Not marked means normal.'}
      </p>
      {newHurts.map(({ part, side }) => (
        <section
          key={`${part}-${side}`}
          aria-label={`${partName(part, side)} hurts`}
          className="flex flex-col gap-2 rounded-md border p-3"
        >
          <p className="font-medium">{partName(part, side)}: should training work around it?</p>
          <div className="flex">
            <Segments
              label={`Training with ${partName(part, side).toLowerCase()}`}
              value={check.choiceFor(part, side)}
              options={CHOICES}
              onChange={(choice) => check.choose(part, side, choice)}
            />
          </div>
          <p className="type-caption">
            Careful keeps lifts that load it, but lighter. Avoid leaves them out of plans.
          </p>
        </section>
      ))}
      {check.isToday && injuries.length > 0 && (
        <ul aria-label="Injuries" className="flex flex-col divide-y rounded-md border px-3">
          {injuries.map((injury) => (
            <li key={injury.id} className="flex min-h-12 items-center gap-2.5">
              <FeelingSwatch feeling="hurts" />
              <span className="flex-1 text-sm">
                {injuryName(injury)}, {injury.level}
              </span>
              <Button variant="ghost" onClick={() => void heal(injury)}>
                It has healed
              </Button>
            </li>
          ))}
        </ul>
      )}
      <NotMedicalAdvice />
      <div className="sticky -bottom-4 -mx-4 -mb-4 grid auto-cols-fr grid-flow-col gap-2 bg-popover px-4 pt-2 pb-4">
        {check.copy && (
          <Button variant="secondary" size="block" onClick={check.copy.run}>
            Copy {dayLabel(dayOf(check.copy.from), now)}
          </Button>
        )}
        {check.undo && (
          <Button variant="secondary" size="block" onClick={check.undo}>
            {check.isNew ? 'Start over' : 'Undo changes'}
          </Button>
        )}
        {hasSomethingToSave && (
          <Button size="block" disabled={check.isSaving} onClick={() => void saveAndClose()}>
            {saveLabel}
          </Button>
        )}
      </div>
    </Sheet>
  )
}
