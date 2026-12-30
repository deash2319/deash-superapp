import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { LiftSet, Workout } from '../../domain/fitness-workout.entity'
import { useLiftDraft } from './use-fitness-lift-draft.hook'

const workout: Workout = {
  id: 'w1',
  personId: 'p1',
  kind: 'lift',
  name: 'Push day',
  routineDayId: null,
  startedAt: new Date(2026, 11, 12, 18),
  endedAt: new Date(2026, 11, 12, 19),
  note: '',
  calories: null,
}
const set = (id: string, setNo: number, exerciseId = 'bench'): LiftSet => ({
  id,
  workoutId: 'w1',
  exerciseId,
  setNo,
  reps: 8,
  weightKg: 60,
  doneAt: new Date(2026, 11, 12, 18, setNo),
})
const dip = { id: 'dip', name: 'Dip', equipment: 'bodyweight' as const }
const bench = { id: 'bench', name: 'Bench press', equipment: 'barbell' as const }

const open = () =>
  renderHook(() => useLiftDraft(workout, [set('b', 2), set('c', 3, 'dip'), set('a', 1)])).result

describe('useLiftDraft', () => {
  it('groups the sets by exercise in the order they were done, with nothing to save yet', () => {
    const draft = open()
    expect(draft.current.groups.map((g) => [g.exerciseId, g.sets.map((s) => s.id)])).toEqual([
      ['bench', ['a', 'b']],
      ['dip', ['c']],
    ])
    expect(draft.current.revision).toBeNull()
  })

  it('adds a set like the one before it and opens it', () => {
    const draft = open()
    act(() => draft.current.addSet(bench, null))
    const added = draft.current.groups[0]?.sets.at(-1)
    expect(added).toMatchObject({ weightKg: 60, reps: 8, setNo: 3 })
    expect(draft.current.openSetId).toBe(added?.id)
    expect(draft.current.revision?.sets).toHaveLength(1)
  })

  it('adds an exercise after the others', () => {
    const draft = open()
    act(() => draft.current.addSet({ ...dip, id: 'pushup' }, null))
    expect(draft.current.groups.map((g) => g.exerciseId)).toEqual(['bench', 'dip', 'pushup'])
  })

  it('takes out a set or a whole exercise, and puts it back where it was', () => {
    const draft = open()
    act(() => draft.current.removeSets(['a']))
    expect(draft.current.revision?.removedSetIds).toEqual(['a'])
    expect(draft.current.removedCount).toBe(1)
    act(() => draft.current.undoRemove())
    expect(draft.current.groups[0]?.sets.map((s) => s.id)).toEqual(['a', 'b'])
    expect(draft.current.revision).toBeNull()
    act(() => draft.current.removeSets(['a', 'b']))
    expect(draft.current.groups.map((g) => g.exerciseId)).toEqual(['dip'])
    act(() => draft.current.undoRemove())
    expect(draft.current.groups.map((g) => g.exerciseId)).toEqual(['bench', 'dip'])
  })

  it('changes a set, the name and the day', () => {
    const draft = open()
    act(() => draft.current.changeSet('a', { weightKg: 65, reps: 5, durationSeconds: null }))
    act(() => draft.current.setName('Chest'))
    act(() => draft.current.setTimes({ ...draft.current.times, day: '2026-12-10' }))
    expect(draft.current.revision).toMatchObject({
      name: 'Chest',
      startedAt: new Date(2026, 11, 10, 18),
      sets: [{ id: 'a', weightKg: 65, reps: 5 }],
    })
  })

  it('knows changes that cannot be saved yet are still changes', () => {
    const draft = open()
    act(() => draft.current.setTimes({ ...draft.current.times, end: '' }))
    expect(draft.current.revision).toBeNull()
    expect(draft.current.isChanged).toBe(true)
  })
})
