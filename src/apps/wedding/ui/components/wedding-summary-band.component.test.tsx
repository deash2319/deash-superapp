import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeddingSummaryBand } from './wedding-summary-band.component'

it('lists each total under its label', () => {
  render(
    <WeddingSummaryBand
      label="Guest totals"
      items={[
        { value: 16, label: 'At church' },
        { value: 4, label: 'Not inviting' },
      ]}
    >
      <p>More</p>
    </WeddingSummaryBand>,
  )
  const band = screen.getByRole('region', { name: 'Guest totals' })
  expect(screen.getByText('At church').nextElementSibling).toHaveTextContent('16')
  expect(band).toHaveTextContent('More')
})
