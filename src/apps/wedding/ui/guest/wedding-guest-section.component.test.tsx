import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { Section } from '../../domain/wedding-guest-page.entity'
import { WeddingGuestSection } from './wedding-guest-section.component'

const section = (overrides: Partial<Section>): Section => ({
  key: 'location',
  status: 'live',
  title: null,
  body: null,
  liveFrom: '2027-02-01T00:00:00Z',
  ...overrides,
})

it('coming_soon section shows Check back later; hidden section is absent; New badge after a later liveFrom', () => {
  const { rerender } = render(
    <WeddingGuestSection
      section={section({ status: 'coming_soon' })}
      title="Getting there"
      lastVisitAt={null}
    >
      <p>Map</p>
    </WeddingGuestSection>,
  )
  expect(screen.getByRole('region', { name: 'Getting there' })).toHaveTextContent(
    'Check back later!',
  )
  expect(screen.queryByText('Map')).not.toBeInTheDocument()

  rerender(
    <WeddingGuestSection
      section={section({ status: 'hidden' })}
      title="Getting there"
      lastVisitAt={null}
    />,
  )
  expect(screen.queryByRole('region')).not.toBeInTheDocument()
  rerender(<WeddingGuestSection section={null} title="Getting there" lastVisitAt={null} />)
  expect(screen.queryByRole('region')).not.toBeInTheDocument()

  rerender(
    <WeddingGuestSection
      section={section({ body: 'Take the MRT.' })}
      title="Getting there"
      lastVisitAt={new Date('2027-01-10')}
    >
      <p>Map</p>
    </WeddingGuestSection>,
  )
  expect(screen.getByText('New')).toBeInTheDocument()
  expect(screen.getByText('Take the MRT.')).toBeInTheDocument()
  expect(screen.getByText('Map')).toBeInTheDocument()
})
