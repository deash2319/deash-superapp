import { describe, expect, it, vi } from 'vitest'
import { createMemoryRestAlerts } from './fitness-rest-alert.memory-repository'
import { sendRestAlerts } from './fitness-send-rest-alerts.use-case'

const now = new Date('2026-12-15T12:00:00Z')

describe('sendRestAlerts', () => {
  it('sends each due alert once, to the person it is for', async () => {
    const alerts = createMemoryRestAlerts()
    await alerts.replace({
      id: 'a',
      personId: 'p1',
      workoutId: 'w',
      exerciseName: 'Squat',
      dueAt: now,
    })
    await alerts.replace({
      id: 'b',
      personId: 'p2',
      workoutId: 'w',
      exerciseName: 'Row',
      dueAt: new Date('2026-12-15T12:00:30Z'),
    })
    const notify = vi.fn(async () => ({ sent: 2, gone: 0, failed: 0 }))
    const send = sendRestAlerts({ alerts, notify })
    expect(await send(now)).toEqual({ due: 1, sent: 1, phones: 2 })
    expect(notify).toHaveBeenCalledWith('p1', expect.objectContaining({ title: 'Rest over' }))
    expect(await send(now)).toEqual({ due: 0, sent: 0, phones: 0 })
  })

  it('skips an alert another run already claimed', async () => {
    const alerts = createMemoryRestAlerts()
    await alerts.replace({
      id: 'a',
      personId: 'p1',
      workoutId: 'w',
      exerciseName: 'Squat',
      dueAt: now,
    })
    vi.spyOn(alerts, 'claim').mockResolvedValue(false)
    const notify = vi.fn()
    expect(await sendRestAlerts({ alerts, notify })(now)).toEqual({ due: 1, sent: 0, phones: 0 })
    expect(notify).not.toHaveBeenCalled()
  })
})
