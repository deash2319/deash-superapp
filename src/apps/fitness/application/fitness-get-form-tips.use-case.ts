import type { Result } from '@/lib/result'
import type { FitnessError } from '../domain/fitness.constants'
import { formTipsAsk, formTipsSchema, type FormTips } from '../domain/fitness-coach.entity'
import type { CoachDeps } from './fitness.ports'

/** Asks the coach how to do a lift well, and how to adapt it around the person's injuries. */
export const getFormTips =
  ({ coach, exercises, injuries, personId }: CoachDeps) =>
  async (exerciseId: string): Promise<Result<FormTips, FitnessError>> => {
    const exercise = await exercises.findById(exerciseId)
    if (!exercise) return { ok: false, error: 'not-found' }
    const mine = (await injuries.list()).filter((injury) => injury.personId === personId)
    const reply = await coach.formTips(formTipsAsk(exercise, mine))
    if (!reply.ok) return reply
    const tips = formTipsSchema.safeParse(reply.value)
    return tips.success ? { ok: true, value: tips.data } : { ok: false, error: 'coach-failed' }
  }
