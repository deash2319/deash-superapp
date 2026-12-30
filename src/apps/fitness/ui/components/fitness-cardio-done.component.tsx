import { Button } from '@/lib/ui/button'
import { useCoachEstimate } from '../hooks/use-fitness-coach-estimate.hook'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { CoachPrivacy } from './fitness-coach-privacy.component'

type CardioDoneProps = { workoutId: string; onDone: () => void }

/** What a session just logged burnt, with the coach one tap away while it is fresh. */
export const CardioDone = ({ workoutId, onDone }: CardioDoneProps) => {
  const { data } = useFitnessStore()
  const coach = useCoachEstimate()
  const workout = data.workouts.find((w) => w.id === workoutId)
  const calories = workout?.calories

  return (
    <div className="flex flex-col gap-4">
      {calories ? (
        <div>
          <p className="text-xl font-bold tabular-nums">
            About {calories.kcal.toLocaleString('en-SG')} active kcal
          </p>
          <p className="type-caption">
            On top of what you burn at rest. You can change it in History.
          </p>
        </div>
      ) : (
        workout && <p>Add your body weight on Me and the app can work out calories.</p>
      )}
      {coach.note && <p className="type-caption">Coach: {coach.note}</p>}
      <Button size="block" onClick={onDone}>
        Done
      </Button>
      <Button
        variant="secondary"
        size="block"
        disabled={coach.isEstimating}
        onClick={() => void coach.estimate(workoutId)}
      >
        {coach.isEstimating ? 'Asking the coach…' : 'Estimate with the coach'}
      </Button>
      <CoachPrivacy />
    </div>
  )
}
