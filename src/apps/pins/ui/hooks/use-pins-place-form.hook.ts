import { useState } from 'react'
import { useOneAtATime } from '@/lib/ui/use-one-at-a-time.hook'
import {
  formOf,
  isSameForm,
  readForm,
  type FormProblem,
  type PlaceForm,
} from '../../domain/pins-place-form.entity'
import type { Place } from '../../domain/pins-place.entity'
import { usePinsStore } from './use-pins-store.hook'

/**
 * A place being corrected. Until something is typed it follows the place, so what the other person
 * changed shows; after that it keeps what was typed.
 */
export const usePinsPlaceForm = (place: Place) => {
  const { run } = usePinsStore()
  const [typed, setTyped] = useState<PlaceForm | null>(null)
  const [problems, setProblems] = useState<readonly FormProblem[]>([])
  const { isBusy, once } = useOneAtATime()
  const form = typed ?? formOf(place)
  const isDirty = typed !== null && !isSameForm(typed, formOf(place))

  const set = (change: Partial<PlaceForm>) => {
    setTyped({ ...form, ...change })
    setProblems([])
  }
  const reset = () => {
    setTyped(null)
    setProblems([])
  }

  /** Saves what was typed and gives the place as it now is; null when it could not be saved. */
  const save = async (): Promise<Place | null> => {
    if (!isDirty) return place
    const read = readForm(form, place)
    if (!read.ok) {
      setProblems(read.problems)
      return null
    }
    const saved = await once(() =>
      run((app) => app.editPlace({ id: place.id, version: place.version, edit: read.edit })),
    )
    if (!saved) return null
    reset()
    return saved.value
  }
  return { form, set, reset, save, isDirty, isBusy, problems }
}

export type PinsPlaceFormState = ReturnType<typeof usePinsPlaceForm>
