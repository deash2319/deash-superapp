'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { injuryDraftSchema, type InjuryDraft } from '../../domain/fitness-injury.entity'
import {
  INJURY_AREAS,
  INJURY_AREA_LABELS,
  CAREFUL_MAX_PERCENT,
  INJURY_SIDES,
  type InjuryLevel,
  type InjurySide,
} from '../../domain/fitness.constants'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FIELD, readText } from './fitness-form'

export const SIDE_LABELS: Record<InjurySide, string> = {
  left: 'Left',
  right: 'Right',
  both: 'Both sides',
}

export const LEVEL_LABELS: Record<InjuryLevel, { title: string; help: string }> = {
  careful: {
    title: 'Go easy',
    help: `Keep exercises that load it, at no more than ${CAREFUL_MAX_PERCENT}% of your max.`,
  },
  avoid: { title: 'Avoid', help: 'Leave out exercises that load it.' },
}

/** The injury being edited, or a new one. */
export type InjuryTarget = { id: string | null; draft: InjuryDraft }

type InjurySheetProps = { target: InjuryTarget | null; onClose: () => void }

/** Record an injury so routines and suggestions work around it. */
export const InjurySheet = ({ target, onClose }: InjurySheetProps) => {
  const { run } = useFitnessStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!target) return
    const form = new FormData(event.currentTarget)
    const healedOn = readText(form, 'healedOn')
    const parsed = injuryDraftSchema.safeParse({
      area: readText(form, 'area'),
      side: readText(form, 'side'),
      level: readText(form, 'level'),
      note: readText(form, 'note'),
      startedOn: readText(form, 'startedOn'),
      healedOn: healedOn === '' ? null : healedOn,
    })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check the dates.')
    const id = target.id
    if (await once(() => run((app) => app.saveInjury({ id, draft: parsed.data }), 'Injury saved')))
      close()
  }

  const remove = async () => {
    if (!target?.id || !window.confirm('Delete this injury?')) return
    const id = target.id
    if (await once(() => run((app) => app.deleteInjury(id), 'Injury deleted'))) close()
  }

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={target?.id ? 'Edit injury' : 'Add an injury'}
      description="Only you write this. The coach works around it but is not medical advice."
    >
      {target && (
        <form
          key={target.id ?? 'new'}
          aria-label="Injury"
          onSubmit={save}
          className="flex flex-col gap-3"
        >
          <div className="flex gap-3">
            <label className={FIELD}>
              Where
              <Select name="area" defaultValue={target.draft.area} className="h-11">
                {INJURY_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {INJURY_AREA_LABELS[area]}
                  </option>
                ))}
              </Select>
            </label>
            <label className={FIELD}>
              Side
              <Select name="side" defaultValue={target.draft.side} className="h-11">
                {INJURY_SIDES.map((side) => (
                  <option key={side} value={side}>
                    {SIDE_LABELS[side]}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="type-caption">In training</legend>
            {(['careful', 'avoid'] as const).map((level) => (
              <label key={level} className="flex items-start gap-3 rounded-md border p-3">
                <input
                  type="radio"
                  name="level"
                  value={level}
                  defaultChecked={target.draft.level === level}
                  className="mt-1 size-4 accent-primary"
                />
                <span className="flex flex-col">
                  <span className="font-medium">{LEVEL_LABELS[level].title}</span>
                  <span className="type-caption">{LEVEL_LABELS[level].help}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <label className={FIELD}>
            Note for yourself
            <Input name="note" maxLength={200} defaultValue={target.draft.note} />
          </label>
          <div className="flex gap-3">
            <label className={FIELD}>
              Started
              <Input name="startedOn" type="date" defaultValue={target.draft.startedOn} />
            </label>
            <label className={FIELD}>
              Healed
              <Input name="healedOn" type="date" defaultValue={target.draft.healedOn ?? ''} />
            </label>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="block" disabled={isBusy}>
            Save
          </Button>
          {target.id && (
            <Button type="button" variant="ghost" disabled={isBusy} onClick={remove}>
              Delete injury
            </Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
