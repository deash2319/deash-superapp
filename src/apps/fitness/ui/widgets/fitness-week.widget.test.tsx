import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Workout } from '../../domain/fitness-workout.entity'
import { fitnessWeekWidget } from './fitness-week.widget'

const db = vi.hoisted(() => ({
  getViewer: vi.fn(),
  getHubContext: vi.fn(),
  workouts: [] as Workout[],
}))
vi.mock('@/lib/auth/viewer', () => ({ getViewer: db.getViewer }))
vi.mock('@/lib/hub-context/hub-context.queries', () => ({ getHubContext: db.getHubContext }))
vi.mock('@/lib/hub-widgets/hub-widget-day', () => ({
  getWidgetDay: async () => ({
    now: new Date('2026-12-28T09:00:00Z'),
    timeZone: 'Asia/Singapore',
    today: '2026-12-28',
  }),
}))
vi.mock('../../infrastructure/fitness-rows.supabase-repository', () => ({
  createSupabaseFitnessRepositories: (_: unknown, { userId }: { userId: string }) => ({
    workouts: { list: async () => db.workouts.filter((workout) => workout.personId === userId) },
  }),
}))

const workout = (personId: string, startedAt: string, kcal: number): Workout => ({
  id: `${personId}${startedAt}`,
  personId,
  kind: 'cardio',
  name: 'Run',
  routineDayId: null,
  startedAt: new Date(startedAt),
  endedAt: null,
  note: '',
  calories: { kcal, source: 'manual' },
})

beforeEach(() => {
  db.getViewer.mockResolvedValue({
    ok: true,
    value: { client: {}, householdId: 'h1', userId: 'me' },
  })
  db.getHubContext.mockResolvedValue({ members: [{ id: 'me' }, { id: 'them', name: 'Alex' }] })
})

it('shows your own workouts on your own days, and offers the other person’s', async () => {
  // 5pm UTC on the 27th is already the 28th in Singapore.
  db.workouts = [
    workout('me', '2026-12-27T17:00:00Z', 320),
    workout('them', '2026-12-28T01:00:00Z', 999),
  ]
  render(await fitnessWeekWidget.Body())
  expect(screen.getByRole('button', { name: 'Today: you, 320 kcal' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Sun 27 Dec: you, no workout' })).toBeInTheDocument()
  expect(screen.getByRole('switch', { name: 'Show Alex' })).not.toBeChecked()
})

it('fails as a whole when nobody is signed in, for the page to say so', async () => {
  db.getViewer.mockResolvedValue({ ok: false, error: 'signed-out' })
  await expect(fitnessWeekWidget.Body()).rejects.toThrow('fitness: read failed: signed-out')
})
