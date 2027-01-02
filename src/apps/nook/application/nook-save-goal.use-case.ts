import type { Result } from '@/lib/result'
import type { NookError } from '../domain/nook.constants'
import { goalSchema, type Goal, type GoalInput } from '../domain/nook-goal.entity'
import type { NookRepositories } from './nook-repositories.repository'
import type { NewId } from './nook.ports'

type SaveGoalDeps = Pick<NookRepositories, 'goals'> & { newId: NewId; personId: string }

/** Sets how many books the signed-in person wants to finish in a year. */
export const saveGoal =
  ({ goals, newId, personId }: SaveGoalDeps) =>
  async (input: GoalInput): Promise<Result<Goal, NookError>> => {
    const parsed = goalSchema.safeParse(input)
    if (!parsed.success) return { ok: false, error: 'invalid-input' }
    const { year, books } = parsed.data
    const earlier = (await goals.list()).find(
      (goal) => goal.ownerId === personId && goal.year === year,
    )
    const goal: Goal = { id: earlier?.id ?? newId(), ownerId: personId, year, books }
    await goals.save(goal)
    return { ok: true, value: goal }
  }
