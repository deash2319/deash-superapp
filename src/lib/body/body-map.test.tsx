import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { BodyMap, FEELING_PAINT } from './body-map'

it('is one picture when it cannot be tapped', () => {
  render(<BodyMap view="front" label="Your body" paint={() => null} />)
  expect(screen.getByRole('img', { name: 'Your body' })).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('picks a part and its side, by tap or keyboard, once for each', async () => {
  const onPick = vi.fn()
  render(
    <BodyMap
      view="front"
      label="How it feels"
      paint={(part) => (part === 'quads' ? FEELING_PAINT.good_sore : null)}
      describe={(part) => (part === 'quads' ? 'good sore' : '')}
      onPick={onPick}
    />,
  )
  const quad = screen.getByRole('button', { name: 'Left quads, good sore' })
  expect(quad).toHaveAttribute('fill', 'var(--body-good)')
  await userEvent.click(quad)
  expect(onPick).toHaveBeenLastCalledWith('quads', 'left')
  // Drawn as an ankle and a foot, but one button.
  screen.getByRole('button', { name: 'Right ankle and foot' }).focus()
  await userEvent.keyboard('{Enter}')
  expect(onPick).toHaveBeenLastCalledWith('ankle', 'right')
  expect(screen.getByRole('button', { name: 'Right elbow' })).toBeInTheDocument()
})
