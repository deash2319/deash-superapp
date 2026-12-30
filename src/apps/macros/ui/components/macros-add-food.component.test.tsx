import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MacrosAddFood } from './macros-add-food.component'

vi.mock('@/lib/supabase/env', () => ({ supabaseEnv: () => null }))
vi.mock('../../server/macros.actions', () => ({ estimateMealAction: vi.fn() }))

it('opens the log form by itself, and says when it is closed', async () => {
  const onClose = vi.fn()
  render(<MacrosAddFood day="2026-12-28" onClose={onClose} />)
  expect(await screen.findByLabelText('What did you eat?')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalled()
})
