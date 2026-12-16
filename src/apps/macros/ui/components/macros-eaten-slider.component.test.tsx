import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MacrosEatenSlider } from './macros-eaten-slider.component'

it('says how much was eaten and reports a new share in steps of 5%', () => {
  const onChange = vi.fn()
  const { rerender } = render(<MacrosEatenSlider value={100} onChange={onChange} />)
  const slider = screen.getByRole('slider', { name: 'How much did you eat?' })
  expect(slider).toHaveAttribute('min', '5')
  expect(slider).toHaveAttribute('max', '100')
  expect(slider).toHaveAttribute('step', '5')
  expect(screen.getByText('All of it')).toBeInTheDocument()
  fireEvent.change(slider, { target: { value: '60' } })
  expect(onChange).toHaveBeenCalledWith(60)
  rerender(<MacrosEatenSlider value={60} onChange={onChange} />)
  expect(screen.getByText('About 60%')).toBeInTheDocument()
  expect(slider).toHaveAttribute('aria-valuetext', 'About 60%')
})
