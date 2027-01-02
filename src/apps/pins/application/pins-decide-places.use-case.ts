import { z } from 'zod'
import type { Result } from '@/lib/result'
import type { Place } from '../domain/pins-place.entity'
import { STATUSES, type PinsError } from '../domain/pins.constants'
import type { PinsRepositories } from './pins-repositories.repository'
import type { Clock } from './pins.ports'

const decideSchema = z.strictObject({
  /** `waiting` takes a choice back. */
  status: z.enum(STATUSES),
  places: z
    .array(z.strictObject({ id: z.uuid(), version: z.string().min(1) }))
    .min(1)
    .max(200),
})
export type DecideInput = z.infer<typeof decideSchema>

/** What was decided, and what was not because the other person changed it first. */
export type Decided = { places: Place[]; missedIds: string[] }

type DecideDeps = Pick<PinsRepositories, 'places'> & { now: Clock; personId: string }

/**
 * Approves or rejects places, one or many, or sends them back to wait (Undo and Restore). A place
 * changed since it was shown is left alone, so nobody approves something they have not seen.
 */
export const decidePlaces =
  ({ places, now, personId }: DecideDeps) =>
  async (input: DecideInput): Promise<Result<Decided, PinsError>> => {
    const parsed = decideSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { status } = parsed.data
    const isDecided = status !== 'waiting'
    const decided: Decided = { places: [], missedIds: [] }
    for (const { id, version } of parsed.data.places) {
      const place = await places.findById(id)
      const saved =
        place &&
        (await places.saveIfSame({
          ...place,
          version,
          status,
          decidedBy: isDecided ? personId : null,
          decidedAt: isDecided ? now().toISOString() : null,
        }))
      if (saved) decided.places.push(saved)
      else decided.missedIds.push(id)
    }
    return { ok: true, value: decided }
  }
