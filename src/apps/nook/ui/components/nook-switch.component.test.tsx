import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NookSwitch } from './nook-switch.component'

it('turns off and on', () => {
  const onChange = vi.fn()
  render(<NookSwitch label="Ash can see this" isOn onChange={onChange} />)
  const control = screen.getByRole('switch', { name: 'Ash can see this' })
  expect(control).toBeChecked()
  fireEvent.click(control)
  expect(onChange).toHaveBeenCalledWith(false)
})
