import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '@/lib/ui/toast'
import { exerciseFromLibrary } from '../../domain/fitness-exercise.entity'
import type { SessionExercise } from '../../domain/fitness-session.entity'
import type { FitnessCoach } from '../../server/fitness.container'
import type { LiftSet } from '../../domain/fitness-workout.entity'
import { useFitnessStore } from '../hooks/use-fitness-store.hook'
import { FitnessStore } from './fitness-store.component'
import { doneSummary, ExerciseCard, suggestionText } from './fitness-exercise-card.component'

// Sets waiting to be saved are kept in the browser; each test starts with none.
beforeEach(() => localStorage.clear())

describe('suggestionText', () => {
  it('explains each kind of suggestion', () => {
    expect(suggestionText({ weightKg: 62.5, reason: 'up' }, 8)).toBe(
      'Try 62.5 kg: every set hit the top.',
    )
    expect(suggestionText({ weightKg: 60, reason: 'same' }, 8)).toBe(
      'Stay at 60 kg until every set hits 8.',
    )
    expect(suggestionText({ weightKg: 55, reason: 'more-reps' }, 10)).toBe(
      'Try 55 kg: more reps than last time.',
    )
    expect(suggestionText({ weightKg: 60, reason: 'same' }, null)).toBe('Stay at 60 kg.')
    expect(suggestionText({ weightKg: 40, reason: 'first' }, 8)).toBe('Start at 40 kg.')
    expect(suggestionText({ weightKg: null, reason: 'first' }, 8)).toBe('First time: start light.')
    expect(suggestionText({ weightKg: 60, reason: 'injury' }, 8)).toBe(
      'Stay at 60 kg or less: it loads an area you marked as injured.',
    )
  })

  it('talks about added weight for a bodyweight exercise', () => {
    expect(suggestionText({ weightKg: 2.5, reason: 'up' }, 8, true)).toBe(
      'Try +2.5 kg: every set hit the top.',
    )
    expect(suggestionText({ weightKg: 0, reason: 'same' }, 8, true)).toBe(
      'No added weight until every set hits 8.',
    )
    expect(suggestionText({ weightKg: null, reason: 'first' }, 8, true)).toBe('')
  })
})

const bench = exerciseFromLibrary('bench_press', 'ex-bench_press')

const entry: SessionExercise = {
  exerciseId: bench.id,
  plan: {
    id: 're1',
    exerciseId: bench.id,
    sets: 3,
    repsLow: 6,
    repsHigh: 8,
    targetKg: 60,
    restSeconds: 120,
    note: '',
  },
  done: [],
  last: [],
}

/** Lists the sets the store holds for the card's workout, to see what a tap changed. */
const Sets = () => {
  const { data } = useFitnessStore()
  return (
    <ul aria-label="Stored sets">
      {data.liftSets
        .filter((set) => set.workoutId === 'today')
        .map((set) => (
          <li key={set.id}>
            {`${set.setNo}: ${set.weightKg} × ${set.reps}`}
            {set.durationSeconds ? ` · ${set.durationSeconds} s` : ''}
            {set.effort ? ` · ${set.effort}` : ''}
          </li>
        ))}
    </ul>
  )
}

const set = (id: string, setNo: number, weightKg: number, reps: number): LiftSet => ({
  id,
  workoutId: 'today',
  exerciseId: bench.id,
  setNo,
  weightKg,
  reps,
  doneAt: new Date(),
})

type CardOptions = {
  onLogged?: () => void
  coach?: FitnessCoach
  done?: LiftSet[]
  isCollapsed?: boolean
  onExpand?: () => void
}

const renderCard = ({
  onLogged = vi.fn(),
  coach,
  done = [],
  isCollapsed,
  onExpand,
}: CardOptions = {}) => {
  render(
    <FitnessStore start="sample" coach={coach}>
      <ExerciseCard
        workoutId="today"
        entry={{ ...entry, done }}
        exercise={bench}
        injuries={[]}
        restSeconds={120}
        isCollapsed={isCollapsed}
        onExpand={onExpand}
        onLogged={onLogged}
      />
      <Sets />
    </FitnessStore>,
  )
  return onLogged
}

describe('doneSummary', () => {
  it('sums up the sets done, or what is planned', () => {
    expect(doneSummary([set('a', 1, 60, 8), set('b', 2, 62.5, 6)])).toBe('2 sets · best 62.5 × 6')
    expect(doneSummary([set('a', 1, 60, 8)])).toBe('1 set · best 60 × 8')
    expect(doneSummary([], entry.plan)).toBe('3 × 6–8 planned')
    expect(doneSummary([], entry.plan, true, true)).toBe('3 holds planned')
    expect(doneSummary([])).toBe('No sets yet')
  })
})

describe('ExerciseCard', () => {
  it('shows the plan, the starting weight and planned sets', async () => {
    renderCard()
    const card = await screen.findByRole('region', { name: 'Bench press' })
    expect(within(card).getByText('3 × 6–8')).toBeInTheDocument()
    expect(within(card).getByText('Start at 60 kg.')).toBeInTheDocument()
    expect(within(card).getByLabelText('Weight')).toHaveValue('60')
    expect(within(card).getByLabelText('Reps')).toHaveValue('8')
    expect(within(card).getAllByRole('listitem')).toHaveLength(3)
  })

  it('shows a logged set at once and starts the rest timer', async () => {
    const onLogged = renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Log set 1 · 2:00 rest' }))
    expect(onLogged).toHaveBeenCalledWith(120)
    expect(screen.getByRole('list', { name: 'Stored sets' })).toHaveTextContent('3: 60 × 8')
  })

  it('takes how hard a set was when it is said, and starts the next one blank', async () => {
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Hard' }))
    fireEvent.click(screen.getByRole('button', { name: /^Log set 1/ }))
    expect(screen.getByRole('list', { name: 'Stored sets' })).toHaveTextContent('60 × 8 · hard')
    expect(screen.getByRole('button', { name: 'Hard' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('says when a set beats a best', async () => {
    const message = vi.spyOn(toast, 'message').mockReturnValue('id')
    renderCard()
    const card = await screen.findByRole('region', { name: 'Bench press' })
    fireEvent.change(within(card).getByLabelText('Weight'), { target: { value: '20' } })
    fireEvent.click(within(card).getByRole('button', { name: /^Log set 1/ }))
    expect(message).not.toHaveBeenCalled()
    fireEvent.change(within(card).getByLabelText('Weight'), { target: { value: '200' } })
    fireEvent.click(within(card).getByRole('button', { name: /^Log set 1/ }))
    expect(message).toHaveBeenCalledWith('Bench press · New 3-rep best: 200 kg')
  })

  it('starts the next set from the last one done', async () => {
    renderCard({ done: [set('a', 1, 62.5, 6)] })
    const card = await screen.findByRole('region', { name: 'Bench press' })
    expect(within(card).getByLabelText('Weight')).toHaveValue('62.5')
    expect(within(card).getByLabelText('Reps')).toHaveValue('6')
  })

  it('changes a set when it is tapped', async () => {
    renderCard({ done: [set('a', 1, 60, 8)] })
    fireEvent.click(await screen.findByRole('button', { name: 'Set 1: 60 kg × 8. Change' }))
    const editor = screen.getByRole('group', { name: 'Change set 1' })
    fireEvent.click(within(editor).getByRole('button', { name: 'More reps' }))
    fireEvent.click(within(editor).getByRole('button', { name: 'Save set 1' }))
    expect(screen.queryByRole('group', { name: 'Change set 1' })).not.toBeInTheDocument()
  })

  it('deletes a set from its editor, or leaves it with Cancel', async () => {
    renderCard({ done: [set('a', 1, 60, 8)] })
    fireEvent.click(await screen.findByRole('button', { name: 'Set 1: 60 kg × 8. Change' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Log set 2 · 2:00 rest' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Set 1: 60 kg × 8. Change' }))
    expect(screen.getByRole('button', { name: 'Delete set 1' })).toBeInTheDocument()
  })

  it('folds to one line when moved on from, and unfolds when tapped', async () => {
    const onExpand = vi.fn()
    renderCard({ done: [set('a', 1, 60, 8)], isCollapsed: true, onExpand })
    const fold = await screen.findByRole('button', { name: /Bench press/ })
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    expect(fold).toHaveTextContent('1 set · best 60 × 8')
    expect(screen.queryByRole('button', { name: /Log set/ })).not.toBeInTheDocument()
    fireEvent.click(fold)
    expect(onExpand).toHaveBeenCalled()
  })

  it('opens the coach’s form tips for this lift', async () => {
    const coach: FitnessCoach = {
      draftRoutine: vi.fn(),
      planToday: vi.fn(),
      formTips: vi.fn(async () => ({
        ok: true as const,
        value: { cues: ['Feet flat on the floor'], mistakes: [], injuryNotes: [] },
      })),
      estimateCalories: vi.fn(),
    }
    renderCard({ coach })
    fireEvent.click(await screen.findByRole('button', { name: 'Form tips' }))
    expect(await screen.findByText('Feet flat on the floor')).toBeInTheDocument()
    expect(vi.mocked(coach.formTips).mock.calls[0]?.[0].exerciseName).toBe('Bench press')
  })

  it('says when the coach has no tips', async () => {
    renderCard()
    fireEvent.click(await screen.findByRole('button', { name: 'Form tips' }))
    expect(
      await screen.findByText('No tips this time. Close this and try again.'),
    ).toBeInTheDocument()
  })
})

describe('a bodyweight exercise', () => {
  it('starts with no added weight and reads as reps', async () => {
    const pullUp = exerciseFromLibrary('pull_up', 'ex-pull_up')
    const done = [{ ...set('p', 1, 0, 9), exerciseId: pullUp.id }]
    render(
      <FitnessStore start="sample">
        <ExerciseCard
          workoutId="today"
          entry={{ exerciseId: pullUp.id, plan: null, done, last: [] }}
          exercise={pullUp}
          injuries={[]}
          restSeconds={60}
          onLogged={vi.fn()}
        />
      </FitnessStore>,
    )
    const card = await screen.findByRole('region', { name: 'Pull-up' })
    expect(within(card).getByLabelText('Added weight')).toHaveValue('0')
    expect(within(card).getByRole('button', { name: 'Set 1: 9 reps. Change' })).toBeInTheDocument()
  })
})

describe('a timed exercise', () => {
  const plank = exerciseFromLibrary('plank', 'ex-plank')
  const hold = (id: string, setNo: number, durationSeconds: number): LiftSet => ({
    ...set(id, setNo, 0, 0),
    exerciseId: plank.id,
    durationSeconds,
  })
  const renderPlank = (done: LiftSet[] = []) =>
    render(
      <FitnessStore start="sample">
        <ExerciseCard
          workoutId="today"
          entry={{ exerciseId: plank.id, plan: null, done, last: [] }}
          exercise={plank}
          injuries={[]}
          restSeconds={60}
          onLogged={vi.fn()}
        />
        <Sets />
      </FitnessStore>,
    )

  it('logs seconds held, with any added weight and no reps', async () => {
    renderPlank()
    const card = await screen.findByRole('region', { name: 'Plank' })
    expect(within(card).queryByLabelText('Weight')).not.toBeInTheDocument()
    expect(within(card).queryByLabelText('Reps')).not.toBeInTheDocument()
    expect(within(card).getByLabelText('Time')).toHaveValue('30')
    fireEvent.change(within(card).getByLabelText('Added weight'), { target: { value: '5' } })
    fireEvent.click(within(card).getByRole('button', { name: /^Log set 1/ }))
    expect(screen.getByRole('list', { name: 'Stored sets' })).toHaveTextContent('5 × 0 · 30 s')
  })

  it('shows holds as seconds, and changes a hold when tapped', async () => {
    renderPlank([hold('h1', 1, 45)])
    const card = await screen.findByRole('region', { name: 'Plank' })
    expect(within(card).getByLabelText('Time')).toHaveValue('45')
    fireEvent.click(within(card).getByRole('button', { name: 'Set 1: 45 s. Change' }))
    const editor = screen.getByRole('group', { name: 'Change set 1' })
    expect(within(editor).getByLabelText('Time')).toHaveValue('45')
    expect(within(editor).queryByLabelText('Weight')).not.toBeInTheDocument()
  })

  it('sums up holds by the longest', () => {
    expect(doneSummary([hold('a', 1, 40), hold('b', 2, 75)])).toBe('2 sets · best 1:15')
  })
})
