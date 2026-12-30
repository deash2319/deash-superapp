'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { partName, type BodyPart } from '@/lib/body/body-marks'
import type { BodyCheck, HurtChoice } from '@/lib/body/use-body-check.hook'
import { Button } from '@/lib/ui/button'
import type { BodyFinding, LiftsDone } from '../../domain/fitness-body-findings.entity'
import type { BodyMark } from '../../domain/fitness-body-entry.entity'
import { shortDay } from '../../domain/fitness-day.entity'
import { injuryName } from '../../domain/fitness-injury.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FormTipsSheet, type TipsState } from './fitness-form-tips-sheet.component'
import { Segments } from './fitness-segments.component'

const LIST = new Intl.ListFormat('en-GB', { type: 'conjunction' })
const ONE_THING: ReadonlySet<BodyPart> = new Set([
  'chest',
  'upper_back',
  'lower_back',
  'neck',
  'elbow',
  'wrist',
  'hip',
  'knee',
  'ankle',
])
const CHOICES = [
  ['careful', 'Careful'],
  ['avoid', 'Avoid'],
  ['today', 'Only today'],
] as const satisfies readonly (readonly [HurtChoice, string])[]

const feel = ({ part }: BodyMark) => (ONE_THING.has(part) ? 'feels' : 'feel')
const nameOf = ({ part, side }: BodyMark) => partName(part, side)
/** "Bench press and dip": the names as a sentence says them, the first one leading it or not. */
const liftsText = ({ names }: LiftsDone, isFirst = false) => {
  const text = LIST.format(names.map((name) => name.charAt(0).toLowerCase() + name.slice(1)))
  return isFirst ? text.charAt(0).toUpperCase() + text.slice(1) : text
}
const setsText = (done: LiftsDone) =>
  `${done.sets} ${done.sets === 1 ? 'set' : 'sets'} of ${liftsText(done)}`

const Finding = ({
  title,
  children,
  actions,
}: {
  title: string
  children: ReactNode
  actions?: ReactNode
}) => (
  <li className="flex flex-col gap-1.5">
    <h3 className="font-semibold">{title}</h3>
    <p>{children}</p>
    {actions && <div className="flex flex-wrap gap-1.5">{actions}</div>}
  </li>
)

const SMALL = 'h-8.5 px-3 text-sm'

type BodyFindingsProps = {
  findings: readonly BodyFinding[]
  check: BodyCheck
  /** Where next week is planned. */
  planHref: string
}

/** What stands out, in words. The rules are the app's own; only form tips ask the coach. */
export const BodyFindings = ({ findings, check, planHref }: BodyFindingsProps) => {
  const { ask } = useFitnessStore()
  const [tipsFor, setTipsFor] = useState('')
  const [tips, setTips] = useState<TipsState>(null)

  const showTips = async (done: LiftsDone) => {
    const id = done.exerciseIds.at(-1)
    if (!id) return
    setTipsFor(done.names.at(-1) ?? '')
    setTips('loading')
    const answer = await ask((app) => app.getFormTips(id))
    setTips((current) => (current === null ? null : (answer ?? 'failed')))
  }
  const tipsButton = (done: LiftsDone) => (
    <Button variant="secondary" className={SMALL} onClick={() => void showTips(done)}>
      Form tips
    </Button>
  )
  const planLink = (label: string) => (
    <Button asChild variant="secondary" className={SMALL}>
      <Link href={planHref}>{label}</Link>
    </Button>
  )

  const show = (finding: BodyFinding) => {
    if (finding.kind === 'avoid_loaded') {
      const { injury, done } = finding
      return (
        <Finding
          key={injury.id}
          title={`${injuryName(injury)} is on avoid, but was loaded`}
          actions={planLink('See the plan')}
        >
          {liftsText(done, true)}, last on {shortDay(done.lastDay)}. The coach leaves lifts like
          these out of a new plan.
        </Finding>
      )
    }
    const { mark } = finding
    const key = `${finding.kind}-${mark.part}-${mark.side}`
    const name = nameOf(mark)
    switch (finding.kind) {
      case 'hurts': {
        const isOpen = check.isNew || check.isChanged
        return (
          <Finding
            key={key}
            title={`${name} ${ONE_THING.has(mark.part) ? 'hurts' : 'hurt'}`}
            actions={
              isOpen && (
                <Segments
                  label={`Training with ${name.toLowerCase()}`}
                  value={check.choiceFor(mark.part, mark.side)}
                  options={CHOICES}
                  onChange={(choice) => check.choose(mark.part, mark.side, choice)}
                />
              )
            }
          >
            {isOpen
              ? 'Should training work around it? Careful keeps lifts that load it, but lighter. Avoid leaves them out.'
              : 'Noted for this day only. It isn’t recorded as an injury.'}
          </Finding>
        )
      }
      case 'too_sore':
        return (
          <Finding key={key} title={`${name} ${feel(mark)} too sore`}>
            {setsText(finding.done)}, last on {shortDay(finding.done.lastDay)}. This usually eases
            within a few days. Keep the weight the same until it does.
          </Finding>
        )
      case 'sore_unaimed':
        return (
          <Finding
            key={key}
            title={`${name} ${feel(mark)} ${mark.feeling === 'too_sore' ? 'too' : 'good'} sore`}
            actions={
              <>
                {finding.helped && tipsButton(finding.helped)}
                <Button
                  variant="secondary"
                  className={SMALL}
                  onClick={() => check.mark(mark.part, mark.side, 'hurts')}
                >
                  It hurts
                </Button>
              </>
            }
          >
            {finding.helped
              ? `No exercise aimed at it. It only helped with ${liftsText(finding.helped)}, so it may be doing too much of the work.`
              : 'Nothing you logged in the last 7 days explains it.'}
          </Finding>
        )
      case 'unworked_trained':
        return (
          <Finding
            key={key}
            title={`${name} ${feel(mark)} unworked`}
            actions={tipsButton(finding.done)}
          >
            You did {setsText(finding.done)}, last on {shortDay(finding.done.lastDay)}.{' '}
            {finding.wentUp
              ? 'Your weight went up, which says more than soreness does. Not feeling sore is common.'
              : 'Not feeling sore is common. The weight hasn’t gone up this week either, so check your form or try another exercise.'}
          </Finding>
        )
      case 'unworked_idle':
        return (
          <Finding
            key={key}
            title={`${name} ${feel(mark)} unworked`}
            actions={planLink('Add it in Plan')}
          >
            {finding.helped
              ? `It only helped with ${liftsText(finding.helped)} this week.`
              : 'You haven’t trained this in the last 7 days.'}
          </Finding>
        )
    }
  }

  return (
    <>
      {findings.length > 0 ? (
        <ul className="flex flex-col gap-4">{findings.map(show)}</ul>
      ) : (
        <p className="text-muted-foreground">
          {check.marks.length > 0 || !check.isNew
            ? 'Nothing. How it feels matches what you trained.'
            : 'Say how you feel, and anything that doesn’t match what you trained shows here.'}
        </p>
      )}
      <FormTipsSheet exerciseName={tipsFor} tips={tips} onClose={() => setTips(null)} />
    </>
  )
}
