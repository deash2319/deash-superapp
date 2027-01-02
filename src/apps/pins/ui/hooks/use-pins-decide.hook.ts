import { toastWithUndo } from '@/lib/ui/undo-toast'
import { toast } from '@/lib/ui/toast'
import type { Place } from '../../domain/pins-place.entity'
import { SECTION_LABELS, type Status } from '../../domain/pins.constants'
import type { PinsOverview } from '../../server/pins.container'
import { usePinsStore, type PinsRun } from './use-pins-store.hook'

const withStatus = (ids: ReadonlySet<string>, status: Status) => (data: PinsOverview) => ({
  ...data,
  places: data.places.map((place) => (ids.has(place.id) ? { ...place, status } : place)),
})

/** "Ceres added to Eat", "3 places added", "Ceres rejected". */
const said = (places: readonly Place[], status: Status) => {
  const [first] = places
  if (!first) return ''
  const isOne = places.length === 1
  const what = isOne ? first.name : `${places.length} places`
  if (status === 'approved') {
    return isOne ? `${what} added to ${SECTION_LABELS[first.section]}` : `${what} added`
  }
  return status === 'rejected' ? `${what} rejected` : `${what} back in New`
}

const decideWith = async (run: PinsRun, places: readonly Place[], status: Status) => {
  const ids = new Set(places.map(({ id }) => id))
  return run(
    (app) =>
      app.decidePlaces({ status, places: places.map(({ id, version }) => ({ id, version })) }),
    { show: withStatus(ids, status) },
  )
}

/** Approves, rejects or restores places: it shows at once, with Undo after it. */
export const usePinsDecide = () => {
  const { run } = usePinsStore()
  return async (places: readonly Place[], status: Status) => {
    if (places.length === 0) return
    const before = new Map(places.map((place) => [place.id, place.status]))
    const result = await decideWith(run, places, status)
    if (!result) return
    const { places: done, missedIds } = result.value
    if (missedIds.length > 0) {
      const missed = places.filter(({ id }) => missedIds.includes(id)).map(({ name }) => name)
      toast.error(`${missed.join(', ')} changed on another phone. Have another look.`)
    }
    if (done.length === 0) return
    const back = before.get(done[0]?.id ?? '') ?? 'waiting'
    toastWithUndo(said(done, status), () => void decideWith(run, done, back))
  }
}
