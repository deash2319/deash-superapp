import type { Result } from '@/lib/result'
import type { AlignerError } from '../domain/aligner.constants'
import { endBreak, findOpenBreak, type OutBreak } from '../domain/aligner-out-break.entity'
import type { NewId } from './aligner.ports'
import type { OutBreakRepository } from './aligner-out-break.repository'
import type { TreatmentRepository } from './aligner-treatment.repository'

type ToggleAlignersDeps = {
  treatments: TreatmentRepository
  outBreaks: OutBreakRepository
  newId: NewId
}

/** Takes the aligners out (starts a break) or puts them back in (ends the open break). */
export const toggleAligners =
  ({ treatments, outBreaks, newId }: ToggleAlignersDeps) =>
  async (now: Date): Promise<Result<OutBreak, AlignerError>> => {
    const treatment = await treatments.findCurrent()
    if (!treatment) return { ok: false, error: 'no-treatment' }

    const open = findOpenBreak(await outBreaks.listForTreatment(treatment.id))
    const outBreak: OutBreak = open
      ? endBreak(open, now)
      : { id: newId(), treatmentId: treatment.id, startedAt: now, endedAt: null }
    await outBreaks.save(outBreak)
    return { ok: true, value: outBreak }
  }
