import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CoachPrivacy } from './fitness-coach-privacy.component'

it('says what the coach is sent and that Google may keep it', () => {
  render(<CoachPrivacy />)
  expect(screen.getByText(/Google may keep what is sent/)).toBeInTheDocument()
  expect(screen.getByText(/what you type here/)).toBeInTheDocument()
  expect(screen.getByText(/Never your notes about an injury/)).toBeInTheDocument()
})
