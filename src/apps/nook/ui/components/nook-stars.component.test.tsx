import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NookStars, NookStarsInput } from './nook-stars.component'

it('says a rating in words', () => {
  render(<NookStars halfStars={7} />)
  expect(screen.getByRole('img', { name: '3.5 stars' })).toBeInTheDocument()
})

it('gives half stars, and none all the way left', () => {
  const onChange = vi.fn()
  render(<NookStarsInput value={4} onChange={onChange} />)
  const stars = screen.getByRole('slider', { name: 'Stars' })
  expect(stars).toHaveAttribute('aria-valuetext', '2 stars')
  fireEvent.change(stars, { target: { value: '9' } })
  fireEvent.change(stars, { target: { value: '0' } })
  expect(onChange.mock.calls).toEqual([[9], [null]])
})
