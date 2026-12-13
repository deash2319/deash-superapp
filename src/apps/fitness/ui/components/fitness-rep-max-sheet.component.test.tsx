import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FitnessStore } from './fitness-store.component'
import { RepMaxSheet, type RepMaxTarget } from './fitness-rep-max-sheet.component'

const renderSheet = (target: RepMaxTarget) => {
  const onClose = vi.fn()
  render(
    <FitnessStore start="sample">
      <RepMaxSheet target={target} onClose={onClose} />
    </FitnessStore>,
  )
  return onClose
}

describe('RepMaxSheet', () => {
  it('saves a new 3-rep max', async () => {
    const onClose = renderSheet({ id: null, draft: { testedOn: '2026-12-12' } })
    const form = await screen.findByRole('form', { name: 'Max' })
    fireEvent.change(within(form).getByLabelText('Exercise'), { target: { value: 'ex-deadlift' } })
    fireEvent.change(within(form).getByLabelText('Weight (kg)'), { target: { value: '140' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('refuses more than 10 reps', async () => {
    const onClose = renderSheet({ id: null, draft: { testedOn: '2026-12-12', weightKg: 100 } })
    const form = await screen.findByRole('form', { name: 'Max' })
    fireEvent.change(within(form).getByLabelText('Reps'), { target: { value: '12' } })
    fireEvent.submit(form)
    expect(await screen.findByRole('alert')).toHaveTextContent('1 to 10')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('deletes an existing max after asking', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onClose = renderSheet({
      id: 'max-squat',
      draft: { exerciseId: 'ex-squat', reps: 3, weightKg: 100, testedOn: '2026-11-01' },
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Delete max' }))
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})
