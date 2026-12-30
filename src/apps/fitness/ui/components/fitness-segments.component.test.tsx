import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { Segments } from './fitness-segments.component'

it('shows which choice is on, and gives the one tapped', async () => {
  const onChange = vi.fn()
  render(
    <Segments
      label="View"
      value="front"
      options={[
        ['front', 'Front'],
        ['back', 'Back'],
      ]}
      onChange={onChange}
    />,
  )
  expect(screen.getByRole('radio', { name: 'Front' })).toBeChecked()
  await userEvent.click(screen.getByRole('radio', { name: 'Back' }))
  expect(onChange).toHaveBeenCalledWith('back')
})
