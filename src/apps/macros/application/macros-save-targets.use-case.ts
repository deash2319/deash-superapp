import type { Result } from '@/lib/result'
import type { MacrosError } from '../domain/macros.constants'
import { targetsSchema, type Targets, type TargetsInput } from '../domain/macros-target.entity'
import type { TargetRepository } from './macros-target.repository'

type SaveTargetsDeps = { targets: TargetRepository; personId: string }

/** Sets the person's daily calories and macros. */
export const saveTargets =
  ({ targets, personId }: SaveTargetsDeps) =>
  async (input: TargetsInput): Promise<Result<Targets, MacrosError>> => {
    const parsed = targetsSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const saved: Targets = { ...parsed.data, personId }
    await targets.save(saved)
    return { ok: true, value: saved }
  }
