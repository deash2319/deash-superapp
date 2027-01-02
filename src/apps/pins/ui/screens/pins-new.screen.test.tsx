import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { renderPins } from '../pins-test-kit'
import { PinsNewScreen } from './pins-new.screen'

vi.mock('@/lib/ui/undo-toast', () => ({ toastWithUndo: vi.fn() }))

it('lists what waits, newest first, and approves all', async () => {
  const user = userEvent.setup()
  await renderPins(<PinsNewScreen />)
  const names = screen.getAllByRole('button', { name: /^Approve (Halcyon|Ninefold)$/ })
  expect(names.map((button) => button.getAttribute('aria-label'))).toEqual([
    'Approve Ninefold',
    'Approve Halcyon',
  ])
  await user.click(screen.getByRole('button', { name: 'Approve all 2' }))
  expect(await screen.findByText('Nothing waiting')).toBeVisible()
})

it('does not approve all over something typed', async () => {
  const user = userEvent.setup()
  await renderPins(<PinsNewScreen />)
  await user.click(screen.getAllByRole('button', { expanded: false })[0]!)
  await user.type(screen.getAllByLabelText('Name')[0]!, '!')
  expect(screen.getByRole('button', { name: 'Approve all 2' })).toBeDisabled()
  expect(screen.getByText('Save your changes to Ninefold before approving all.')).toBeVisible()
})

it('says how places come in when nothing waits', async () => {
  await renderPins(<PinsNewScreen />, { start: 'empty' })
  expect(screen.getByText(/Send Claude a reel/)).toBeVisible()
  expect(screen.queryByRole('button', { name: /Approve all/ })).toBeNull()
})
