import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { FeedbackChoice } from './feedback-choice'

it('marks the picked option and reports a new pick', () => {
  const onChange = vi.fn()
  render(
    <FeedbackChoice
      name="view"
      label="Show"
      value="open"
      options={[
        { value: 'open', label: 'Open' },
        { value: 'closed', label: 'Closed' },
      ]}
      onChange={onChange}
    />,
  )
  expect(screen.getByRole('group', { name: 'Show' })).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'Open' })).toBeChecked()
  fireEvent.click(screen.getByRole('radio', { name: 'Closed' }))
  expect(onChange).toHaveBeenCalledWith('closed')
})
