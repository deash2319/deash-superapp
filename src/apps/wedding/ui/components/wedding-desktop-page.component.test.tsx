import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingDesktopPage, WeddingDesktopTotals } from './wedding-desktop-page.component'

it('marks its main for the full width and puts the title, extra and action in the header', () => {
  render(
    <WeddingDesktopPage title="Expenses" extra={<p>totals</p>} action={<button>+ Add</button>}>
      <p>body</p>
    </WeddingDesktopPage>,
  )
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(screen.getByRole('heading', { level: 1, name: 'Expenses' })).toBeInTheDocument()
  expect(screen.getByRole('banner')).toHaveTextContent('Expensestotals+ Add')
  expect(screen.getByText('body')).toBeInTheDocument()
})

it('lists totals by name', () => {
  render(
    <WeddingDesktopTotals
      label="Money totals"
      items={[
        { value: '$4,080', label: 'paid' },
        { value: '$9,920', label: 'still to pay' },
      ]}
    />,
  )
  expect(screen.getByLabelText('Money totals')).toHaveTextContent('paid$4,080still to pay$9,920')
})
