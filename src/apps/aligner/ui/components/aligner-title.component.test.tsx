import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { AlignerTitle } from './aligner-title.component'

it('shows the title and subtitle', () => {
  render(<AlignerTitle title="Progress" subtitle="Week 9" />)
  expect(screen.getByRole('heading', { name: 'Progress' })).toBeInTheDocument()
  expect(screen.getByText('Week 9')).toBeInTheDocument()
})

it('leaves the subtitle out when there is none', () => {
  const { container } = render(<AlignerTitle title="Photos" />)
  expect(container.querySelector('p')).toBeNull()
})

it('links to Settings', () => {
  render(<AlignerTitle title="Today" />)
  expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute(
    'href',
    '/aligner/settings',
  )
})

it("hides Settings while viewing someone else's treatment", () => {
  render(<AlignerTitle title="Today" canOpenSettings={false} />)
  expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
})
