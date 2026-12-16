import { describe, expect, it } from 'vitest'
import { createMemoryRestAlerts } from './fitness-rest-alert.memory-repository'

const alert = (id: string, dueAt: Date, personId = 'p1') => ({
  id,
  personId,
  workoutId: 'w1',
  exerciseName: 'Bench press',
  dueAt,
})

describe('createMemoryRestAlerts', () => {
  const now = new Date('2026-12-15T12:00:00Z')
  const since = new Date('2026-12-15T11:58:00Z')

  it("keeps one pending alert per person, the latest, and skips other people's", async () => {
    const alerts = createMemoryRestAlerts()
    await alerts.replace(alert('a', now))
    await alerts.replace(alert('b', now))
    await alerts.replace(alert('c', now, 'p2'))
    expect((await alerts.listDue(since, now)).map((due) => due.id)).toEqual(['b', 'c'])
  })

  it('lists only alerts due in the window, and cancels softly', async () => {
    const alerts = createMemoryRestAlerts()
    await alerts.replace(alert('late', new Date('2026-12-15T11:57:00Z')))
    expect(await alerts.listDue(since, now)).toEqual([])
    await alerts.replace(alert('soon', new Date('2026-12-15T12:00:30Z')))
    expect(await alerts.listDue(since, now)).toEqual([])
    await alerts.cancel('p1')
    expect(alerts.rows().every((row) => row.isDeleted)).toBe(true)
  })

  it('claims an alert once', async () => {
    const alerts = createMemoryRestAlerts()
    await alerts.replace(alert('a', now))
    expect(await alerts.claim('a', now)).toBe(true)
    expect(await alerts.claim('a', now)).toBe(false)
    expect(await alerts.listDue(since, now)).toEqual([])
  })
})
