import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingChoice, WeddingChoiceGroup } from './wedding-choice.component'

it('is an on/off button inside a labelled group', () => {
  const onClick = vi.fn()
  render(
    <WeddingChoiceGroup label="RSVP" hint="Pick one.">
      <WeddingChoice pressed onClick={onClick}>
        Yes
      </WeddingChoice>
      <WeddingChoice pressed={false} tone="earth">
        No
      </WeddingChoice>
    </WeddingChoiceGroup>,
  )
  expect(screen.getByRole('group', { name: 'RSVP' })).toHaveTextContent('Pick one.')
  expect(screen.getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'No' })).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: 'No' })).toHaveAttribute('type', 'button')
  fireEvent.click(screen.getByRole('button', { name: 'Yes' }))
  expect(onClick).toHaveBeenCalledOnce()
})
