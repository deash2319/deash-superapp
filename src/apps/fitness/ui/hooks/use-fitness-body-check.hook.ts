import { useBodyCheck } from '@/lib/body/use-body-check.hook'
import { toDayKey } from '../../domain/fitness-day.entity'
import { useNow } from './use-fitness-now.hook'
import { useFitnessStore } from './use-fitness-store.hook'

/** The person's check-ins, with the one being filled in. Saving also records new injuries. */
export const useFitnessBodyCheck = () => {
  const { data, run } = useFitnessStore()
  return useBodyCheck({
    saved: data.bodyEntries.map(({ feltOn, marks }) => ({ day: feltOn, marks })),
    today: toDayKey(useNow()),
    save: (feltOn, marks, hurts) =>
      run(
        (app) =>
          app.saveBodyEntry({
            feltOn,
            marks: [...marks],
            injuries: hurts.flatMap(({ part, side, choice }) =>
              choice === 'today' ? [] : [{ part, side, level: choice }],
            ),
          }),
        'Saved how you feel',
      ),
  })
}
