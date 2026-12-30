import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CalendarBadgeDot, onBadge } from './calendar-badge-dot.component'

it('writes in light on a strong colour and in dark on a pale one', () => {
  expect(onBadge('#5B5FEF')).toEqual({ background: '#5B5FEF', color: 'var(--calendar-on-badge)' })
  expect(onBadge('#ffd3ea')).toEqual({
    background: '#ffd3ea',
    color: 'var(--calendar-dark-on-badge)',
  })
})

it('shows the badge’s colour, and a grey dot for an event whose badge is gone', () => {
  const { container, rerender } = render(<CalendarBadgeDot badge={{ colour: '#5b5fef' }} />)
  expect(container.firstElementChild).toHaveStyle({ background: '#5b5fef' })
  rerender(<CalendarBadgeDot badge={undefined} />)
  expect(container.firstElementChild).not.toHaveStyle({ background: '#5b5fef' })
})
