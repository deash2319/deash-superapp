import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { PinsFact, PinsPage, PinsTextButton, PinsTitle } from './pins-page.component'

it('puts a page together: titles, facts and a small action', async () => {
  const onClick = vi.fn()
  render(
    <PinsPage>
      <PinsTitle>New</PinsTitle>
      <PinsTitle level={2}>Ceres</PinsTitle>
      <dl>
        <PinsFact label="Price">$10</PinsFact>
      </dl>
      <PinsTextButton onClick={onClick}>Reject</PinsTextButton>
    </PinsPage>,
  )
  expect(screen.getByRole('heading', { level: 1, name: 'New' })).toBeVisible()
  expect(screen.getByRole('heading', { level: 2, name: 'Ceres' })).toBeVisible()
  expect(screen.getByRole('definition')).toHaveTextContent('$10')
  await userEvent.setup().click(screen.getByRole('button', { name: 'Reject' }))
  expect(onClick).toHaveBeenCalledOnce()
})
