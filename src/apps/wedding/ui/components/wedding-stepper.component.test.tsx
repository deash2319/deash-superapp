import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WeddingStepper } from './wedding-stepper.component'

it('steps the number within its limits', () => {
  const onChange = vi.fn()
  const { rerender } = render(
    <WeddingStepper label="Seats at this table" value={6} min={1} max={30} onChange={onChange} />,
  )
  const group = screen.getByRole('group', { name: 'Seats at this table' })
  expect(within(group).getByRole('status')).toHaveTextContent('6')
  fireEvent.click(within(group).getByRole('button', { name: 'More seats' }))
  fireEvent.click(within(group).getByRole('button', { name: 'Fewer seats' }))
  expect(onChange.mock.calls).toEqual([[7], [5]])
  rerender(<WeddingStepper label="Seats" value={1} min={1} max={1} onChange={onChange} />)
  expect(screen.getByRole('button', { name: 'Fewer seats' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'More seats' })).toBeDisabled()
})
