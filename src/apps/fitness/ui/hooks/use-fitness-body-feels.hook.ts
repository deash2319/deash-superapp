import { feelingOf, type BodyPart, type BodySide, type MarkSide } from '@/lib/body/body-marks'
import type { BodyCheck } from '@/lib/body/use-body-check.hook'
import { toastWithUndo } from '@/lib/ui/undo-toast'
import { toDayKey } from '../../domain/fitness-day.entity'
import { injuryName, isOpenOn, type Injury } from '../../domain/fitness-injury.entity'
import { bodyPartOf } from '../../domain/fitness-muscle.entity'
import { useNow } from './use-fitness-now.hook'
import { useFitnessStore } from './use-fitness-store.hook'

/** The check-in shown, together with the injuries open that day: they hurt without being marked. */
export const useBodyFeels = (check: BodyCheck) => {
  const { data, run } = useFitnessStore()
  const now = useNow()
  const injuries = data.injuries.filter((injury) => isOpenOn(injury, check.day))
  const injuryAt = (part: BodyPart, side: MarkSide) =>
    injuries.find(
      (injury) =>
        bodyPartOf(injury.area) === part &&
        (injury.side === 'both' || side === 'both' || injury.side === side),
    )
  return {
    injuries,
    injuryAt,
    feels: (part: BodyPart, side: BodySide) =>
      feelingOf(check.marks, part, side) ?? (injuryAt(part, side) ? 'hurts' : null),
    heal: async (injury: Injury) => {
      const save = (healedOn: string | null) =>
        run((app) => app.saveInjury({ id: injury.id, draft: { ...injury, healedOn } }))
      if (await save(toDayKey(now))) {
        toastWithUndo(`${injuryName(injury)} has healed`, () => void save(null))
      }
    },
  }
}

export type BodyFeels = ReturnType<typeof useBodyFeels>
