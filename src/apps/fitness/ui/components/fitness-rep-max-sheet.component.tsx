'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/lib/ui/button'
import { Input } from '@/lib/ui/input'
import { Select } from '@/lib/ui/select'
import { Sheet } from '@/lib/ui/sheet'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import { repMaxDraftSchema, type RepMaxDraft } from '../../domain/fitness-rep-max.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FIELD, readNumber, readText } from './fitness-form'

/** The max being edited, or a new one with suggested values. */
export type RepMaxTarget = { id: string | null; draft: Partial<RepMaxDraft> & { testedOn: string } }

type RepMaxSheetProps = { target: RepMaxTarget | null; onClose: () => void }

/** Record the heaviest weight lifted for a few reps; routines and suggestions work from it. */
export const RepMaxSheet = ({ target, onClose }: RepMaxSheetProps) => {
  const { data, run } = useFitnessStore()
  const { isBusy, once } = useOneAtATime()
  const [error, setError] = useState('')
  const exercises = [...data.exercises].sort((a, b) => a.name.localeCompare(b.name))

  const close = () => {
    setError('')
    onClose()
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!target) return
    const form = new FormData(event.currentTarget)
    const parsed = repMaxDraftSchema.safeParse({
      exerciseId: readText(form, 'exerciseId'),
      reps: readNumber(form, 'reps'),
      weightKg: readNumber(form, 'weightKg'),
      testedOn: readText(form, 'testedOn'),
    })
    if (!parsed.success) return setError('Check the weight, the reps (1 to 10) and the date.')
    const id = target.id
    if (await once(() => run((app) => app.saveRepMax({ id, draft: parsed.data }), 'Max saved')))
      close()
  }

  const remove = async () => {
    if (!target?.id || !window.confirm('Delete this max?')) return
    const id = target.id
    if (await once(() => run((app) => app.deleteRepMax(id), 'Max deleted'))) close()
  }

  return (
    <Sheet
      open={target !== null}
      onOpenChange={(isOpen) => !isOpen && close()}
      title={target?.id ? 'Edit max' : 'Add a max'}
      description="Your heaviest weight for a few clean reps. Three is the usual test."
    >
      {target && (
        <form
          key={target.id ?? 'new'}
          aria-label="Max"
          onSubmit={save}
          className="flex flex-col gap-3"
        >
          <label className={FIELD}>
            Exercise
            <Select
              name="exerciseId"
              defaultValue={target.draft.exerciseId ?? exercises[0]?.id}
              className="h-11"
            >
              {exercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.name}
                </option>
              ))}
            </Select>
          </label>
          <div className="flex gap-3">
            <label className={FIELD}>
              Weight (kg)
              <Input
                name="weightKg"
                inputMode="decimal"
                defaultValue={
                  target.draft.weightKg === undefined ? '' : String(target.draft.weightKg)
                }
              />
            </label>
            <label className={FIELD}>
              Reps
              <Input
                name="reps"
                inputMode="numeric"
                defaultValue={String(target.draft.reps ?? 3)}
              />
            </label>
          </div>
          <label className={FIELD}>
            Tested on
            <Input name="testedOn" type="date" defaultValue={target.draft.testedOn} />
          </label>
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
              Delete max
            </Button>
          )}
        </form>
      )}
    </Sheet>
  )
}
