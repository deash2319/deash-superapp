import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { InjuryDraft } from '../../domain/fitness-injury.entity'
import { FitnessStore } from './fitness-store.component'
import { InjurySheet, type InjuryTarget } from './fitness-injury-sheet.component'

const draft: InjuryDraft = {
  area: 'knee',
  side: 'right',
  level: 'careful',
  note: '',
  startedOn: '2026-12-01',
  healedOn: null,
}

const renderSheet = (target: InjuryTarget) => {
  const onClose = vi.fn()
  render(
    <FitnessStore start="sample">
      <InjurySheet target={target} onClose={onClose} />
    </FitnessStore>,
  )
  return onClose
}

describe('InjurySheet', () => {
  it('saves a new injury to avoid', async () => {
    const onClose = renderSheet({ id: null, draft })
    const form = await screen.findByRole('form', { name: 'Injury' })
    fireEvent.click(within(form).getByRole('radio', { name: /Avoid/ }))
    fireEvent.click(within(form).getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('refuses a healed date before the start', async () => {
    const onClose = renderSheet({ id: null, draft })
    const form = await screen.findByRole('form', { name: 'Injury' })
    fireEvent.change(within(form).getByLabelText('Healed'), { target: { value: '2026-11-01' } })
    fireEvent.submit(form)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Healed needs to be on or after the day it started.',
    )
    expect(onClose).not.toHaveBeenCalled()
  })

  it('deletes an existing injury after asking', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onClose = renderSheet({ id: 'injury-shoulder', draft: { ...draft, area: 'shoulder' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Delete injury' }))
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})
