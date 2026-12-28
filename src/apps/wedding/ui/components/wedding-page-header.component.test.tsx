import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingPageHeader } from './wedding-page-header.component'

it('shows the small label, the title and the action', () => {
  render(
    <WeddingPageHeader kicker="Dinner" title="Seating" action={<button>+ Add table</button>} />,
  )
  expect(screen.getByText('Dinner')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'Seating' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '+ Add table' })).toBeInTheDocument()
})

it('leaves the action out when there is none', () => {
  render(<WeddingPageHeader kicker="Our wedding" title="To-do" />)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
