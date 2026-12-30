import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { DesktopPage, DesktopTotals } from './desktop-page'

it('marks its main for the full width and puts the title, extra and action in the header', () => {
  render(
    <DesktopPage title="Cards" extra={<p>totals</p>} action={<button>+ Add</button>}>
      <p>body</p>
    </DesktopPage>,
  )
  expect(screen.getByRole('main')).toHaveAttribute('data-desktop')
  expect(screen.getByRole('heading', { level: 1, name: 'Cards' })).toBeInTheDocument()
  expect(screen.getByRole('banner')).toHaveTextContent('Cardstotals+ Add')
  expect(screen.getByText('body')).toBeInTheDocument()
})

it('takes the app’s own look for the title and totals', () => {
  render(
    <DesktopPage title="Guests" titleClassName="wedding-display">
      <DesktopTotals
        label="Totals"
        items={[{ value: '180', label: 'invited' }]}
        valueClassName="wedding-display"
      />
    </DesktopPage>,
  )
  expect(screen.getByRole('heading', { name: 'Guests' })).toHaveClass('wedding-display')
  expect(screen.getByLabelText('Totals')).toHaveTextContent('invited180')
  expect(screen.getByText('180')).toHaveClass('wedding-display')
})
