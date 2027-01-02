import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { FeedbackTabs } from './feedback-tabs'

const show = (onChange = vi.fn()) => {
  render(
    <FeedbackTabs value="open" counts={{ open: 4, backlog: 0, closed: 1 }} onChange={onChange}>
      {(view) => <p>The {view} notes</p>}
    </FeedbackTabs>,
  )
  return onChange
}

it('shows a count only where there are notes', () => {
  show()
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
    'Open 4',
    'Backlog',
    'Closed 1',
  ])
})

it('marks the open tab and shows its notes only', () => {
  show()
  expect(screen.getByRole('tab', { name: 'Open 4' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('tabpanel', { name: 'Open 4' })).toHaveTextContent('The open notes')
  expect(screen.queryByText('The closed notes')).not.toBeInTheDocument()
})

it('reports a tapped tab, and one reached with the arrow keys', async () => {
  const user = userEvent.setup()
  const onChange = show()
  await user.click(screen.getByRole('tab', { name: 'Closed 1' }))
  expect(onChange).toHaveBeenLastCalledWith('closed')
  await user.click(screen.getByRole('tab', { name: 'Open 4' }))
  await user.keyboard('{ArrowRight}')
  expect(onChange).toHaveBeenLastCalledWith('backlog')
})
