import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { BodyCheck } from '@/lib/body/use-body-check.hook'
import { BodyCheckSheet } from './fitness-body-check-sheet.component'
import { FitnessStore } from './fitness-store.component'

const checkWith = (change: Partial<BodyCheck>): BodyCheck => ({
  day: '2026-12-20',
  isToday: false,
  isNew: false,
  isChanged: true,
  isSaving: false,
  marks: [{ part: 'chest', side: 'both', feeling: 'too_sore' }],
  mark: vi.fn(),
  choiceFor: () => 'today',
  choose: vi.fn(),
  goBack: null,
  goForward: vi.fn(),
  goToToday: vi.fn(),
  copy: null,
  undo: vi.fn(),
  save: vi.fn(async () => true),
  ...change,
})

const renderSheet = async (change: Partial<BodyCheck> = {}) => {
  const check = checkWith(change)
  const onClose = vi.fn()
  render(
    <FitnessStore start="empty">
      <BodyCheckSheet check={check} open onClose={onClose} />
    </FitnessStore>,
  )
  await screen.findByRole('dialog', { name: 'How it feels' })
  return { check, onClose }
}

it('offers Save changes and Undo changes on an older entry, and stops at the first', async () => {
  const { check, onClose } = await renderSheet()
  expect(screen.getByRole('button', { name: 'Previous entry' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Undo changes' }))
  expect(check.undo).toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(onClose).toHaveBeenCalled()
})

it('stays open with the marks when saving fails', async () => {
  const { onClose } = await renderSheet({ save: vi.fn(async () => false) })
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(onClose).not.toHaveBeenCalled()
})

it('marks only the side picked', async () => {
  const { check } = await renderSheet()
  await userEvent.click(screen.getByRole('radio', { name: 'Right' }))
  await userEvent.click(screen.getByRole('button', { name: /^Left biceps/ }))
  expect(check.mark).toHaveBeenCalledWith('biceps', 'right', 'good_sore')
})
